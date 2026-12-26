import { Buffer } from "node:buffer";

const sizes={mobile:[390,844],tablet:[768,1024],desktop:[1440,900]};
const policy="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src 'self'; connect-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'";

// No fallback to live traffic. The browser only sees approved resource bytes,
// never the queue ticket, origin response headers, cookies or credentials.
export async function render(browser,{profile,files},axe){
  const [width,height]=sizes[profile];
  const context=await browser.newContext({viewport:{width,height},offline:true,serviceWorkers:"block",acceptDownloads:false});
  const page=await context.newPage();
  const url=files[0].url;
  const assets=new Map(files.slice(1).map(file=>[file.url,file]));
  let loaded=false,failed=false;
  const pending=new Set();
  page.setDefaultTimeout(9000);
  page.on("pageerror",()=>{failed=true});
  page.on("requestfailed",()=>{failed=true});
  page.on("request",r=>pending.add(r));
  page.on("requestfinished",r=>pending.delete(r));
  page.on("dialog",d=>d.dismiss());
  context.on("page",p=>{failed=true;void p.close().catch(()=>{})});
  await context.routeWebSocket("**/*",s=>{failed=true;void s.close()});
  await context.route("**/*",async route=>{
    const req=route.request();
    const nav=req.isNavigationRequest();
    const file=nav ? (!loaded && req.url()===url && req.frame()===page.mainFrame()?files[0]:null) : assets.get(req.url());
    if(!file || req.method()!=="GET") {failed=true;return route.abort()}
    if(nav)loaded=true;
    return route.fulfill({body:Buffer.from(file.body,"base64"),contentType:file.mime,headers:{
      "X-Content-Type-Options":"nosniff","Content-Security-Policy":policy,"Cache-Control":"no-store"
    }});
  });
  await page.addInitScript(()=>{
    window.incompleteSnapshot=false;
    addEventListener("securitypolicyviolation",()=>{window.incompleteSnapshot=true});
    addEventListener("error",event=>{
      if(event.target?.matches?.("script,link[rel=stylesheet],img,video,audio,source")) window.incompleteSnapshot=true;
    },true);
  });
  await page.goto(url,{waitUntil:"load"});
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(500);
  await page.evaluate(axe);
  const rows=await page.evaluate(audit);
  if(!loaded || failed || pending.size || page.url()!==url || await page.evaluate(()=>window.incompleteSnapshot))
    throw Error("Incomplete snapshot");
  return rows;
}

// Only bounded counts leave the remote page. Never return axe's DOM excerpts.
async function audit(){
  const rules={
    50:["button-name","link-name","input-button-name","select-name","aria-command-name","summary-name"],
    51:["label","label-title-only","form-field-multiple-labels"],
    52:["color-contrast"],
    53:["heading-order","page-has-heading-one","empty-heading"],
    54:["landmark-one-main","landmark-no-duplicate-main","region"],
    55:["aria-valid-attr","aria-valid-attr-value","aria-required-attr","aria-allowed-attr","aria-roles"]
  };
  const report=await window.axe.run(document,{iframes:false,runOnly:{type:"rule",values:Object.values(rules).flat()}});
  const rows=Object.entries(rules).map(([id,keys])=>{
    const count=k=>report[k].reduce((n,r)=>n+(keys.includes(r.id)?r.nodes.length:0),0);
    const issues=count("violations"),unknown=count("incomplete");
    return {id:Number(id),issues,unknown,samples:issues+unknown+count("passes")};
  });
  function check(id,selector,inspect,include=()=>true){
    const results=Array.from(document.querySelectorAll(selector)).filter(include).map(inspect);
    rows.push({id,samples:results.length,issues:results.filter(x=>x===false).length,unknown:results.filter(x=>x==null).length});
  }
  check(23,'a[href],area[href]',a=>{
    try {
      const id=decodeURIComponent(a.hash.slice(1));
      if(id.includes(":~:"))return null;
      return !id || /^top$/i.test(id) || !!document.getElementById(id) || [...document.getElementsByName(id)].some(n=>n.localName==="a");
    } catch {return null}
  },a=>typeof a.href==="string" && a.href.includes("#") &&
    a.href.split("#")[0]===location.href.split("#")[0]);
  check(44,"html",el=>el.scrollWidth<=innerWidth+1);
  check(59,"img",img=>img.hasAttribute("alt") && !/\.(avif|gif|jpe?g|png|svg|webp)$/i.test(img.alt.trim()));
  check(60,'table:not([role=presentation]):not([role=none])',t=>
    [...t.querySelectorAll("th")].some(h=>h.closest("table")===t) &&
    [...t.querySelectorAll("td[headers]")].filter(c=>c.closest("table")===t).every(c=>c.headers.trim().split(/\s+/).every(id=>{
      const h=document.getElementById(id);return h?.localName==="th" && h.closest("table")===t;
    })));
  check(61,"video",v=>[...v.querySelectorAll('track[kind="captions" i]')].some(t=>t.getAttribute("src")?.trim())?true:null);
  check(73,"img",img=>{
    if(!img.getClientRects().length)return null;
    return ["width","height"].every(k=>/^\d+$/.test(img.getAttribute(k)) && Number(img.getAttribute(k))>0) ||
      getComputedStyle(img).aspectRatio.replace(/^auto\s+/,"").split("/").every(n=>Number(n)>0) || null;
  });
  return rows;
}
