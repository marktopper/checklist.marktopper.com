// An inert template is never inserted into the page. Return only comparison
// results. Metadata preview strings are transient and rendered with textContent.
const originalSource = (() => {
  function analyze(input,target,intent) {
    if(typeof input!=="string" || input.length>524288 || /\uFFFD/.test(input)) throw Error("Incomplete UTF-8 input");
    const page=new URL(target);
    if(page.protocol!=="https:" || page.username || page.password || /[?#]/.test(target)) throw Error("Choose a public HTTPS release address first.");
    const template=document.createElement("template");
    template.innerHTML=input;
    const doc=template.content;
    const select=q=>Array.from(doc.querySelectorAll(q));
    const tags=select("meta");
    const value=k=>tags.find(t=>(t.getAttribute("property") || t.getAttribute("name") || "").toLowerCase()===k)?.content.trim() || "";
    const records=[];
    const info=(key,status,details)=>records.push({key,status,details,source:"Supplied source",scope:"Original HTML · no scripts or linked resources"});
    const resolve=v=>{
      if(!v) return null;
      try {
        const base=doc.querySelector("base[href]")?.getAttribute("href");
        const url=new URL(v,base?new URL(base,page):page);
        return url.protocol==="https:" && !url.username && !url.password ? url : null;
      } catch {return null;}
    };
    const links=select("link[rel]").filter(n=>n.getAttribute("rel").toLowerCase().split(/\s+/).includes("canonical"));
    const preferred=links.length===1 && resolve(links[0].getAttribute("href"));
    info("c001",preferred?.href===page.href?"pass":"warning","Found "+links.length+" canonical links. Check the intended address if it differs from the submitted page.");
    const robots=tags.filter(n=>n.name.toLowerCase()==="robots");
    const hidden=robots.some(n=>/(?:^|[,\s])(noindex|none)(?:[,\s]|$)/i.test(n.content));
    info("c002",(intent==="public")===hidden?"warning":"manual",(hidden?"Exclusion declared.":"No generic exclusion found.")+" Review response headers and audience. Indexing rules do not provide access control.");
    const charset=select("meta[charset]");
    info("c003",charset.length===1 && /^utf-8$/i.test(charset[0].getAttribute("charset"))?"manual":"warning","Review the original charset against the actual Content-Type response.");
    const viewport=tags.filter(n=>n.name.toLowerCase()==="viewport");
    const zoom=viewport.some(n=>/user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*(?:0|1)(?:\D|$)/i.test(n.content));
    info("c005",zoom?"warning":"manual",zoom?"Check magnification restrictions and allow at least 200% zoom.":"Confirm zoom on supported devices.");
    const preview={};
    for (const key of ["title","description","image","url"]) preview[key]=value("og:"+key);
    const complete=preview.title && preview.description && resolve(preview.image) && resolve(preview.url);
    info("c006",complete?"pass":"warning","Check the local social preview. Linked images and the wording still require review.");
    const share=resolve(preview.url);
    info("c008",share && preferred && share.href===preferred.href?"pass":"warning","Compare the social URL and preferred canonical address.");
    const types=tags.filter(n=>[n.name,n.getAttribute("property")].some(a=>a?.trim().toLowerCase()==="twitter:card"));
    preview.card=types.length===1?types[0].content.trim():"";
    for(const k of ["title","description","image"]) preview["card "+k]=value("twitter:"+k) || preview[k];
    const valid=["summary","summary_large_image","app","player"].includes(preview.card);
    info("c009",valid && preview["card title"] && preview["card description"] && resolve(preview["card image"])?"manual":"warning","Check the declared card type and preview fallback values. Platform-specific fields still need review.");
    const json=select("script[type='application/ld+json' i]");
    let invalid=0;
    for(const el of json) {try {JSON.parse(el.textContent);} catch {invalid++;}}
    info("c011",invalid?"warning":json.length?"manual":"not_detected",invalid+" malformed JSON-LD blocks out of "+json.length+". Validate selected types and required fields with your schema.");
    for(const el of select("script,style,template")) el.remove();
    const unfinished=/lorem ipsum|your company name|\[insert |coming soon/i.test(doc.textContent) ||
      select("a[href]").some(n=>resolve(n.getAttribute("href"))?.hostname==="example.com");
    info("c012",unfinished?"warning":"manual",unfinished?"Sample copy or links found. Proofread before launch.":"No common sample marker. Proofread the final text manually.");
    const anchors=select('a[href*="#"],area[href*="#"]').map(a=>a.getAttribute("href")).filter(href=>href.split("#").slice(1).join("#"));
    let unknown=0,missing=0;
    const namedAnchors=new Set(select("a[name]").map(el=>el.getAttribute("name")));
    for(const href of anchors) {
      const resolved=resolve(href);
      if(!resolved || resolved.href.split("#")[0]!==page.href || !resolved.hash) {unknown++;continue;}
      try {
        const id=decodeURIComponent(resolved.hash.slice(1));
        if(id.includes(":~:")) unknown++;
        else if(id.toLowerCase()!=="top" && !doc.getElementById(id) && !namedAnchors.has(id)) missing++;
      }
      catch {unknown++;}
    }
    info("c023",missing?"warning":unknown?"manual":anchors.length?"pass":"not_applicable",missing+" unresolved fragments among "+(anchors.length-unknown)+" same-document links. "+unknown+" destinations need separate review.");
    const headings=select("h1,h2,h3,h4,h5,h6").map(n=>Number(n.nodeName[1]));
    info("c053",headings.filter(x=>x===1).length===1 && !headings.some((v,i)=>i && v>headings[i-1]+1)?"manual":"warning","Review heading levels and ensure the main heading names the page.");
    // These are markup hints. CSS, JS, response status and assistive
    // technology can change the outcome. Never issue a pass from them.
    const hint=(id,n,label,review)=>info(id,n?"warning":"manual",n+" "+label+". "+review);
    const count=(query,predicate)=>select(query).filter(predicate).length;
    const names=el=>(el.getAttribute("aria-label")||el.getAttribute("title")||"").trim() ||
      (el.getAttribute("aria-labelledby")||"").split(/\s+/).some(id=>doc.getElementById(id)?.textContent.trim());
    const missingRef=(el,attr)=>(el.getAttribute(attr)||"").trim().split(/\s+/).some(id=>!id || !doc.getElementById(id));
    const labels=new Set();
    for(const label of select("label")){
      if(label.hasAttribute("for") && !label.htmlFor.trim())continue;
      const field=label.hasAttribute("for")?doc.getElementById(label.htmlFor):
        label.querySelector('input:not([type="hidden" i]),textarea,select,button,output,meter,progress');
      if(!field)continue;
      const copy=label.cloneNode(true);
      for(const control of copy.querySelectorAll("input,textarea,select,button,output,meter,progress"))control.remove();
      if(copy.textContent.trim())labels.add(field);
    }
    hint("c030",count("h1,title",el=>/\b(?:404|page (?:not found|does not exist)|nothing found)\b/i.test(el.textContent)),
      "possible error headings or titles","Verify the page content and response status together.");
    const prose=doc.cloneNode(true);
    for(const example of prose.querySelectorAll("code,pre"))example.remove();
    hint("c034",(prose.textContent.match(/\{\{\s*[\w.-]+\s*\}\}|\b(?:translation missing|missing translation)\b/gi)||[]).length,
      "possible translation placeholders","Check rendered copy in each supported language.");
    hint("c050",count("button,a[href],[role=button],[role=link]",el=>!names(el) && !el.textContent.trim() && !el.querySelector('img[alt]:not([alt=""])')),
      "links or buttons without an obvious name","Inspect their computed accessible names.");
    hint("c051",count('textarea,select,input',el=>!["hidden","button","image","submit","reset"].includes(el.type) &&
      !names(el) && !labels.has(el)),
      "fields without an obvious label","Verify labels and instructions with a screen reader.");
    const refs=["aria-labelledby","aria-describedby","aria-controls","aria-errormessage"];
    hint("c055",count(refs.map(attr=>"["+attr+"]").join(","),el=>refs.some(a=>el.hasAttribute(a)&&missingRef(el,a))),
      "elements with unresolved ARIA references","Check dynamic targets and roles in the rendered page.");
    hint("c059",count("img",el=>!el.hasAttribute("alt") || /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(el.alt.trim())),
      "missing or filename-like image alternatives","Review meaning and decorative intent.");
    hint("c060",count('table:not([role=presentation]):not([role=none])',el=>!el.querySelector("th") ||
      [...el.querySelectorAll("td[headers]")].some(cell=>missingRef(cell,"headers"))),
      "tables with missing headers or references","Verify associations for each data cell.");
    hint("c061",count("video",el=>![...el.querySelectorAll('track[kind="captions" i]')].some(t=>t.getAttribute("src")?.trim())),
      "videos without a declared caption source","Confirm whether speech needs captions and check playback.");
    return {records,preview};
  }
  return {analyze};
})();
