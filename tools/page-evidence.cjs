// Read the page already loaded by an authorized owner test. No navigation,
// resource requests, link following, form actions or user script evaluation.
async function inspectPage(page,config) {
  const {url,build,target,scopeConfirmed,status}=config;
  const expected=new URL(url), approved=new URL(target);
  if(scopeConfirmed!==true || !build?.trim() || expected.protocol!=="https:" ||
     expected.origin!==approved.origin || approved.username || approved.password || /[?#]/.test(target) ||
     approved.protocol!=="https:" || expected.href!==url || page.url()!==url ||
     /[?#]/.test(url) || expected.username || expected.password || status!==200)
    throw Error("Match the approved, successful, clean page URL and build before capturing evidence.");
  const roles=config.linkRoles??{};
  if(typeof roles!=="object" || Array.isArray(roles) || Object.entries(roles).some(([address,role])=>{
    const u=new URL(address);
    return !["support","privacy"].includes(role) || u.protocol!=="https:" || u.origin+u.pathname!==address;
  }))throw Error("Supply clean absolute HTTPS destinations for owner-selected link roles.");
  const previous=config.previousOrigin?new URL(config.previousOrigin):null;
  if(previous && (!["https:","http:"].includes(previous.protocol) || previous.username || previous.password ||
    previous.pathname!=="/" || /[?#]/.test(config.previousOrigin)))throw Error("Supply only the former public origin.");
  const snapshot=await page.evaluate(({address,roles,previousOrigin})=>{
    if(location.href!==address) throw Error("Unexpected navigation");
    if(document.getElementsByTagName("*").length>25000) throw Error("Review large pages separately.");
    const all=q=>Array.from(document.querySelectorAll(q));
    const links=[];
    let skipped=0;
    let priorMatches=0;
    const skippedByKind={};
    const skip=(kind,fragment)=>{
      skipped++;
      if(kind)skippedByKind[kind]=(skippedByKind[kind]||0)+1;
      if(fragment)skippedByKind.fragment=(skippedByKind.fragment||0)+1;
    };
    for(const node of all("a[href],a[download],area[href],area[download],link[rel~=canonical i]")) {
      const raw=node.getAttribute("href");
      const declared=node.matches("link")?"canonical":node.hasAttribute("download")?"download":null;
      if(!raw?.trim()){skip(declared||"internal",false);continue;}
      let dest;
      try {dest=new URL(raw,document.baseURI);} catch {skip(declared||"internal",raw.includes("#"));continue;}
      const key=dest.origin+dest.pathname;
      const prior=dest.origin===previousOrigin;
      const role=key!==address && Object.hasOwn(roles,key)?roles[key]:"internal";
      const kind=declared||role;
      if(dest.origin!==location.origin || dest.protocol!=="https:") {
        if(prior)priorMatches++;
        const external={support:"externalSupport",privacy:"externalPrivacy",canonical:"canonical",download:"externalDownload"};
        skip(external[kind]||"external",!!dest.hash);
        continue;
      }
      if(dest.username || dest.password || dest.href.split("#")[0].includes("?")) {
        if(prior)priorMatches++;
        skip(kind,!!dest.hash);
        continue;
      }
      let fragment;
      try {
        fragment=decodeURIComponent(dest.hash.slice(1));
        if(/[?=&%]/.test(fragment) || fragment.includes(":~:"))throw Error("Private fragment");
      } catch {
        if(prior)priorMatches++;
        skip(kind,true);continue;
      }
      links.push({kind,to:dest.href,fragment});
    }
    const images=all("img");
    const fileNames=images.filter(i=>/\.(?:png|webp|svg|jpe?g|gif|avif)$/i.test(i.alt.trim())).length;
    const metaTags=all("head meta");
    const matching=name=>metaTags.filter(n=>[n.name,n.getAttribute("property")].some(a=>a?.trim().toLowerCase()===name));
    const meta=name=>matching(name)[0]?.content;
    const types=matching("twitter:card");
    const card={type:types.length===1?types[0].content.trim():"",openGraph:{}};
    // The converter checks only presence and fallback. Never copy a signed
    // image address or social preview text into the owner's trace.
    const presence=name=>meta(name)?.trim()?"present":"";
    for(const key of ["title","description","image"]) {
      card[key]=presence("twitter:"+key);
      card.openGraph[key]=presence("og:"+key);
    }
    return {
      skipped,priorMatches,
      // Only a separate assistive-technology observation can provide this count.
      imageSemantics:{filenameAlternatives:images.length?fileNames:null,announcedDecorations:null},
      page:{path:location.pathname,finalPath:location.pathname,status:200,skippedLinks:skipped,skippedByKind,
        title:document.title,description:meta("description"),ids:all("[id]").map(n=>n.id).filter(id=>!/[?=&%]/.test(id)),
        namedAnchors:all("a[name]").map(n=>n.getAttribute("name")).filter(id=>!/[?=&%]/.test(id)),card,links}
    };
  },{address:url,roles,previousOrigin:previous?.origin});
  if(previous)snapshot.page.previousMatch={
    fingerprint:require("node:crypto").createHash("sha256").update(previous.origin).digest("hex"),
    count:snapshot.priorMatches
  };
  delete snapshot.priorMatches;
  return snapshot;
}
module.exports={inspectPage};
