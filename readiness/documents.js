// Files are supplied by the user. No fetch, URL navigation, evaluation or raw values in results.
const publicDocuments = (() => {
  const paths = {securitytxt: "/.well-known/security.txt", hackertxt: "/hacker.txt"};
  function result(id,status,details) {
    return {key:id,status,details,source:"Supplied public file", scope:paths[id] || "Supplied sitemap"};
  }
  function link(value, base) {
    try {
      if(typeof value!=="string" || /[\s\\\u0000-\u001f]|%(?![0-9a-f]{2})/i.test(value) ||
          (!base && !/^https:\/\/[^/]/i.test(value))) return null;
      const url = new URL(value, base);
      return url.protocol === "https:" && !url.username && !url.password ? url : null;
    } catch { return null; }
  }
  function dateValue(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[Tt](?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
    if (!m || +m[2]<1 || +m[2]>12 || +m[3]<1 || +m[3]>new Date(Date.UTC(+m[1],+m[2],0)).getUTCDate()) return NaN;
    return Date.parse(value);
  }
  function review(id,text,page,observed="supplied",now=Date.now()) {
    if (!Object.hasOwn(paths,id)) throw Error("Unknown document type");
    const states = {
      missing:["not_detected","Reported missing. Optional publication only. This has no effect on readiness."],
      blocked:["unavailable","Access was declined. Respect the restriction and use an owner-supplied copy."],
      unreachable:["unavailable","No reliable response. Check the publication from your own environment."],
      unknown:["manual","No confirmed publication evidence. Supply a local copy or record the observed status."],
    };
    if (observed !== "supplied") return result(id,...(Object.hasOwn(states,observed)?states[observed]:states.unknown));
    if (typeof text!=="string" || text.length>65536 || /[\u0000\uFFFD]/.test(text))
      return result(id,"unavailable","Use a complete UTF-8 file up to 64 KiB.");
    if (text.startsWith("-----BEGIN PGP SIGNED MESSAGE-----"))
      return result(id,"manual","Clear-signed message. Verify the signature separately and review the extracted text locally.");
    const fields = new Map(), problems = new Set();
    for (const raw of text.replace(/^\uFEFF/,"").split(/\r?\n/)) {
      if (!raw.trim() || raw.trimStart().startsWith("#")) continue;
      const m = /^([a-z0-9-]+):[ \t]*(.+)$/i.exec(raw);
      if (!m || !m[2].trim() || raw.length>4096) { problems.add("malformed line"); continue; }
      const key=m[1].toLowerCase();
      if (!fields.has(key)) fields.set(key,[]);
      fields.get(key).push(m[2].trim());
    }
    const get = name => fields.get(name) || [];
    if (!fields.size) problems.add("no fields");
    if (id==="hackertxt") {
      const known=["allow-pentesting","testing-scope","testing-window","testing-types","security-contact","bug-bounty"];
      const recognized = known.filter(k=>fields.has(k));
      if (!recognized.length) problems.add("no recognized directions");
      if (get(known[0]).some(v=>!/^(yes|no)$/i.test(v))) problems.add("unrecognized yes/no value");
      if (get(known[0]).length>1) problems.add("multiple policy declarations");
      const plain = problems.size ? [...problems].join(", ") : recognized.length+" recognized fields";
      return result(id,problems.size?"warning":"manual",plain+". Check the intended wording manually. No instruction is acted on and this file grants no testing authority.");
    }
    const contacts=get("contact");
    function contact(value) {
      if(link(value)) return true;
      if(/^tel:\+[1-9]\d{3,14}$/i.test(value)) return true;
      const mailbox=/^mailto:([a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*)@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})$/i.exec(value);
      return !!mailbox && mailbox[1].length<=64 && mailbox[2].length<=253;
    }
    if (!contacts.length || contacts.some(v=>!contact(v))) problems.add("missing or unsupported Contact URI");
    const expires=get("expires");
    const time=dateValue(expires[0]);
    if (expires.length!==1 || !Number.isFinite(time)) problems.add("provide one RFC 3339 Expires date");
    else if (time<=now) problems.add("document expired");
    else if (time-now>366*86400000) problems.add("review expiry more than one year ahead");
    const declared=get("canonical"), target=link(page);
    if (declared.length && (!target || declared.some(v=>!link(v)) ||
        !declared.some(v=>link(v)?.href===link(paths[id],target)?.href)))
      problems.add("Canonical does not confirm the expected HTTPS file location");
    if (get("preferred-languages").length>1) problems.add("duplicate Preferred-Languages");
    if (problems.size) return result(id,"warning",[...problems].join(" · ")+". Correct the file and select it again. Publication is unverified.");
    return {expiresAt:time,...result(id,"pass","Contact syntax and expiry checked. Expires "+new Date(time).toISOString().slice(0,10)+
      (declared.length?". Canonical includes the expected address.":". No Canonical declared.")+" Verify publication, signature and contact ownership separately.")};
  }
  function sitemap(text, page, preferred) {
    const ids=["c016","c017","c018"];
    const all=(status,message)=>ids.map(id=>result(id,status,message));
    const site=link(page), canonical=link(preferred || page);
    if (!site || !canonical || canonical.origin!==site.origin) return all("manual","Specify the intended same-origin canonical URL first.");
    if (typeof text!=="string" || text.length>524288 || /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|\uFFFD/i.test(text))
      return all("unavailable","Use complete plain XML up to 512 KiB without DTDs or stylesheets.");
    const xml=new DOMParser().parseFromString(text,"application/xml");
    const root=xml.documentElement;
    if (xml.querySelector("parsererror") || !["sitemapindex","urlset"].includes(root.localName) ||
      root.namespaceURI!=="http://www.sitemaps.org/schemas/sitemap/0.9")
      return all("warning","Check the XML syntax, sitemap root and namespace. Coverage is unknown.");
    const index=root.localName==="sitemapindex";
    const seen=new Set();
    let wrong=0, duplicate=0, malformed=0;
    for (const entry of root.children) {
      const locs=Array.from(entry.children).filter(el=>el.localName==="loc" && el.namespaceURI===root.namespaceURI);
      if (entry.localName!==(index?"sitemap":"url") || entry.namespaceURI!==root.namespaceURI || locs.length!==1) { malformed++; continue; }
      const u=link(locs[0].textContent.trim());
      if (!u || u.hash) { malformed++; continue; }
      if (u.origin!==site.origin) wrong++;
      if (seen.has(u.href)) duplicate++;
      seen.add(u.href);
    }
    const valid=seen.size>0 && !malformed;
    return [
      result("c016", valid?"manual":"warning", (index?"Index":"Sitemap")+" parsed locally. "+seen.size+" unique locations. Confirm published availability separately."),
      result("c017", index || !valid?"manual":seen.has(canonical.href)?"pass":"warning",index?"Supply a member sitemap. Index links are never followed.":!valid?"Validate the document first.":seen.has(canonical.href)?"Intended URL listed.":"Check the selected canonical and include it if indexable."),
      result("c018",(!valid || wrong || duplicate)?"warning":"manual",duplicate+" duplicates, "+wrong+" other origins, "+malformed+" invalid entries. Confirm production scope and remove unintended entries."),
    ];
  }
  return {review,sitemap};
})();
if (typeof module !== "undefined") module.exports = publicDocuments;
