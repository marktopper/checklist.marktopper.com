// Compare existing owner-run test observations. No requests are issued here.
// Only counts are transferred to the checklist. The detailed trace is for local review.
function inspectTrace(trace,config) {
  if(!config.scopeConfirmed || trace.build!==config.build || trace.target!==config.target ||
    !["mobile","tablet","desktop"].includes(trace.profile) ||
    !Number.isSafeInteger(trace.time) || trace.time<=0 || trace.time>Date.now() ||
    !Array.isArray(trace.pages) || !trace.pages.length || trace.pages.length>100)
    throw Error("Use an authorized report for the same build and address.");
  const byId=new Map(), types=new Map(), providers=new Map(), services=new Map();
  const valid=n=>Number.isSafeInteger(n) && n>=0 && n<=1e12;
  const number=(n,limit)=>valid(n)&&valid(limit)?n<=limit:null;
  const list=a=>Array.isArray(a)?a:[];
  function add(id,measured,context) {
    if(!byId.has(id)) byId.set(id,[]);
    const rows=byId.get(id);
    rows.push({context,outcome:measured===true?"pass":measured===false?"fail":"unknown"});
  }
  const exact=(e,a)=>typeof a==="string" && a.length>0 && typeof e==="string" && e.length>0 ? a===e : null;
  const origin=new URL(config.target).origin;
  function route(value) {
    if(typeof value!=="string" || !value.trim()) throw Error("A route is missing.");
    const u=new URL(value,config.target);
    if(u.origin!==origin || u.username || u.password || u.search || u.hash || !value) throw Error("Unexpected route in trace.");
    return u.pathname;
  }
  function status(code,api=false) {
    if(!valid(code) || [401,403,407,429,451].includes(code) || code<100 || code>599) return null;
    if (!api && code>=200 && code<300 && code!==200) return null;
    return code>=200 && code<300;
  }
  const byPath=new Map(trace.pages.map(p=>[route(p.path),p]));
  if(byPath.size!==trace.pages.length || !byPath.has(route(config.target))) throw Error("Use one record per route including the submitted page.");
  for(const required of list(trace.required)) {
    const path=route(required);
    add(29,byPath.has(path)?status(byPath.get(path).status):false,path);
  }
  if([...byPath.values()].some(p=>status(p.status)!==true))
    throw Error("Inspect complete successful pages only. Use the required route list for absent pages.");
  for(const field of ["title","description"]) {
    const groups=new Map();
    for(const [path,p] of byPath) {
      if(!p[field]?.trim()) {add(26,null,path);continue;}
      const key=p[field].trim();
      if(!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(path);
    }
    for(const paths of groups.values()) add(26,byPath.size<2?null:paths.length===1,{field,paths});
  }
  const targets={privacy:13,support:14,canonical:19,internal:22,download:25};
  const record=add;
  const submitted=route(config.target);
  for(const [path,p] of byPath) {
    // c001–c014 apply only to the submitted URL. Navigation and fragment
    // observations still cover every owner-selected page.
    const add=(id,outcome,context)=>{
      if(id>14 || path===submitted)record(id,outcome,context);
    };
    if(p.expectedPath) add(27,p.finalPath?route(p.finalPath)===route(p.expectedPath):null,path);
    if("skippedLinks" in p && (!valid(p.skippedLinks)||p.skippedLinks>25000)) throw Error("Invalid skipped link count.");
    if(config.previousOrigin && p.skippedLinks) {
      const prior=p.previousMatch;
      if(prior && (!valid(prior.count) || prior.count>p.skippedLinks))throw Error("Invalid previous origin count.");
      const fingerprint=require("node:crypto").createHash("sha256").update(new URL(config.previousOrigin).origin).digest("hex");
      const known=prior?.fingerprint===fingerprint?prior.count:0;
      if(known)add(28,false,{path,matched:known});
      if(p.skippedLinks>known)add(28,null,{path,skipped:p.skippedLinks-known});
    }
    const kinds={...targets,fragment:23,externalSupport:14,externalPrivacy:13,externalDownload:25,external:null};
    if("skippedByKind" in p) {
      if(!p.skippedByKind || typeof p.skippedByKind!=="object" || Array.isArray(p.skippedByKind) ||
        !valid(p.skippedLinks))throw Error("Invalid skipped link breakdown.");
      let total=0;
      for(const [kind,count] of Object.entries(p.skippedByKind)) {
        if(kind!=="fragment" && valid(count))total+=count;
        if(!Object.hasOwn(kinds,kind) || !valid(count) || count>p.skippedLinks || total>p.skippedLinks)
          throw Error("Invalid skipped link group.");
        if(count && kinds[kind])add(kinds[kind],null,{path,skipped:count});
        if(count && ["support","privacy","download"].includes(kind))add(22,null,{path,skipped:count});
      }
      if(total!==p.skippedLinks)throw Error("Every skipped destination must have a link group.");
    } else if(p.skippedLinks) {
      for(const id of new Set(Object.values(kinds))) if(id)add(id,null,{path,skipped:p.skippedLinks});
    }
    for(const link of list(p.links)) {
      if(typeof link.to!=="string" || !link.to.trim()) throw Error("A link destination is missing.");
      const destination=new URL(link.to,new URL(path,origin));
      if(!["https:","http:"].includes(destination.protocol) || destination.username || destination.password ||
         link.kind==="internal" && destination.origin!==origin) throw Error("Invalid link destination.");
      const context={path,destination:destination.origin+destination.pathname};
      if(config.previousOrigin) add(28,destination.origin!==new URL(config.previousOrigin).origin,context);
      if(!Object.hasOwn(targets,link.kind)) continue;
      const code=status(link.status);
      if(destination.origin===origin && ["privacy","support","download"].includes(link.kind))
        add(22,code,context);
      let result=code;
      if(code===true) {
        if(link.kind==="privacy") result=typeof link.requiresLogin==="boolean"?!link.requiresLogin:null;
        if(link.kind==="canonical") result=number(link.redirects,0);
        if(link.kind==="download") result=!valid(link.bytes)?null:link.bytes>0?exact(link.expectedType,link.mediaType):false;
      }
      add(targets[link.kind],result,context);
      if(link.fragment) {
        const page=destination.origin===origin?byPath.get(destination.pathname):null;
        const id=link.fragment;
        const known=code===true && Array.isArray(page?.ids) && typeof id==="string" && !id.includes(":~:");
        add(23,known?id.toLowerCase()==="top" || page.ids.includes(id) || list(page.namedAnchors).includes(id):null,context);
      }
    }
    for(const alt of list(p.alternates)) {
      const other=byPath.get(route(alt.to));
      let language=false;
      try {language=alt.lang==="x-default" || Intl.getCanonicalLocales(alt.lang).length===1;}catch{}
      add(20,!language?false:!other?null:list(other.alternates).some(a=>route(a.to)===path),{path,to:alt.to});
    }
    if(p.manifest) {
      const m=p.manifest;
      add(21,m.parsed===false?false:m.parsed===true?status(m.startStatus):null,path);
      if(!list(m.icons).length) add(21,null,path);
      for(const icon of list(m.icons)) add(21,status(icon.status),{path,icon:icon.id});
    }
    for(const [key,id] of [["socialImage",7],["icon",10]]) {
      const image=p[key]; if(!image) continue;
      const ok=status(image.status);
      add(id,ok===true?image.decoded===false?false:image.decoded===true && valid(image.width) && valid(image.height) &&
        valid(image.minWidth) && valid(image.minHeight) && image.minWidth>0 && image.minHeight>0 ?
        image.width>=image.minWidth && image.height>=image.minHeight:null:ok,path);
    }
    if(p.card && path===submitted) {
      const card=p.card;
      const type=["summary","summary_large_image","app","player"].includes(card.type);
      for(const field of ["title","description","image"]) {
        const value=card[field] || card.openGraph?.[field];
        add(9,type && typeof value==="string" && !!value.trim(),{path,field,fallback:!card[field]});
      }
    }
    for(const schema of list(p.structured)) {
      const name=s=>typeof s==="string" && s.trim().length>0 && s.trim()===s;
      const fields=a=>Array.isArray(a) && a.every(name);
      const comparable=schema.validJson===true && name(schema.expectedType) && name(schema.actualType)
        && fields(schema.required) && schema.required.length>0 && fields(schema.present);
      add(11,schema.validJson===false?false:comparable?
        schema.expectedType===schema.actualType && schema.required.every(k=>schema.present.includes(k)):null,path);
    }
    if(p.runtime) {
      const r=p.runtime;
      add(37,number(r.exceptions,r.baseline),{path,exceptions:r.exceptions,baseline:r.baseline});
      add(40,number(r.hydrationWarnings,0),path);
      const expected=list(r.requiredElements);
      const visible=elements=>!expected.length || !expected.every(id=>typeof id==="string" && id.trim()) || !Array.isArray(elements) ?
        null:expected.every(id=>elements.includes(id));
      const rendered=visible(r.visibleElements);
      add(41,rendered===true?number(r.renderMs,r.timeoutMs):rendered,path);
      const refreshed=status(r.refreshedStatus);
      const correct=r.refreshPath?route(r.refreshPath)===(p.expectedPath?route(p.expectedPath):path):null;
      add(42,refreshed!==true?refreshed:correct===true?visible(r.refreshVisibleElements):correct,path);
      if("consentReachable" in r) add(43,r.consentReachable,path);
      if(r.dialog) add(57,r.dialog.entered===false || r.dialog.returned===false?false:
        r.dialog.entered===true && r.dialog.returned===true?true:null,path);
    }
    for(const asset of list(p.resources)) {
      if(typeof asset.url!=="string" || !asset.url.trim()) throw Error("A resource address is missing.");
      const u=new URL(asset.url,new URL(path,origin));
      if(!["https:","http:"].includes(u.protocol) || u.username || u.password) throw Error("Invalid resource address.");
      const context={path,type:asset.type,destination:u.origin+u.pathname,status:asset.status};
      const code=status(asset.status,asset.type==="api");
      const name=u.origin+" "+asset.type;
      const group=types.get(name)||{bytes:0,requests:0,unknownBytes:0};
      group.requests++;
      if(valid(asset.bytes)) group.bytes+=asset.bytes;else group.unknownBytes++;
      types.set(name,group);
      if(["script","style","font"].includes(asset.type)) add(38,code,context);
      if(asset.type==="api") {
        add(39,code,context);
        const key=u.origin+" "+String(asset.status);
        services.set(key,(services.get(key)||0)+1);
      }
      if(u.origin!==origin) {
        const totals=providers.get(u.origin)||{bytes:0,executionMs:0,unknown:0};
        if(valid(asset.bytes)) totals.bytes+=asset.bytes;
        if(valid(asset.executionMs)) totals.executionMs+=asset.executionMs;
        if(!valid(asset.bytes) || !valid(asset.executionMs)) totals.unknown++;
        providers.set(u.origin,totals);
      }
      if(asset.type!=="api" && code!==true) {
        if(asset.type==="image") { add(24,code,{...context,element:asset.element});add(72,null,context);add(73,null,context); }
        if(asset.type==="font") add(76,null,context);
        if(["style","script","text","html"].includes(asset.type)) add(74,null,context);
        if(asset.type==="html" || asset.versioned===true) add(75,null,context);
        continue;
      }
      if(asset.type==="image") {
        add(24,code===true?asset.decoded:code,{...context,element:asset.element});
        add(72,valid(asset.renderedWidth) && asset.renderedWidth>0?number(asset.width,asset.renderedWidth*2):null,context);
        add(73,asset.reserved,context);
      }
      if(["style","script","text","html"].includes(asset.type) && asset.uncompressedBytes>=10240)
        add(74,asset.encoding==null?null:["gzip","br","deflate","zstd"].includes(asset.encoding),context);
      if(asset.type==="html" || asset.versioned===true)
        add(75,exact(asset.expectedCache,asset.actualCache),context);
      if(asset.type==="font") {
        add(76,number(asset.bytes,asset.limit),{...context,bytes:asset.bytes});
        add(76,asset.fallbackVisible,context);
      }
    }
  }
  for(const [provider,group] of providers) {
    const limit=trace.thirdPartyBudget;
    const bytes=valid(limit?.bytes)?group.bytes<=limit.bytes:null;
    const execution=valid(limit?.executionMs)?group.executionMs<=limit.executionMs:null;
    add(77,bytes===false || execution===false?false:
      group.unknown || bytes===null || execution===null?null:true,provider);
  }
  const observations=Array.from(byId,([id,entries])=>({id,source:"browser",profile:trace.profile,
    time:trace.time,results:entries.map(e=>e.outcome),
    extraUnknown:entries.reduce((sum,e)=>sum+(e.outcome==="unknown" && e.context?.skipped?e.context.skipped-1:0),0),
    extraIssues:entries.reduce((sum,e)=>sum+(e.outcome==="fail" && e.context?.matched?e.context.matched-1:0),0)}));
  const privateDetails={byRoute:Object.fromEntries(byId),resources:Object.fromEntries(types),
    thirdParties:Object.fromEntries(providers),services:Object.fromEntries(services)};
  return {observations,privateDetails};
}
module.exports={inspectTrace};
