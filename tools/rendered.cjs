// Run only against trusted, owner-controlled static output. No live URL fetch.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");
const { source } = require("axe-core");
const { aggregate } = require("./browser-report.cjs");

const profiles = {mobile:[390,844],tablet:[768,1024],desktop:[1440,900]};
async function measure(page) {
  await page.evaluate(source);
  const axe = await page.evaluate(async () => {
    const {violations,passes,incomplete,timestamp,url} = await window.axe.run(document,{iframes:false});
    return {violations,passes,incomplete,timestamp,url};
  });
  const observations = await page.evaluate(() => {
    const rows = [];
    function inspect(id, selector, matches) {
      const results = [...document.querySelectorAll(selector)].map(n=>{
        const result=matches(n);
        return result==null?"unknown":result?"pass":"fail";
      });
      rows.push({id,source:"browser",results});
    }
    inspect(23,'a[href^="#"],area[href^="#"]',a=>{
      if (a.origin+a.pathname+a.search!==location.href || a.hash.includes(":~:")) return null;
      try {
        const id=decodeURIComponent(a.hash.slice(1));
        return !id || /^top$/i.test(id) || !!document.getElementById(id) ||
          [...document.getElementsByName(id)].some(n=>n.localName==="a");
      } catch {return null}
    });
    inspect(44,"html",el=>el.scrollWidth<=innerWidth+1);
    inspect(59,"img",img=>img.hasAttribute("alt") && !/\.(avif|gif|jpe?g|png|svg|webp)$/i.test(img.alt.trim()));
    inspect(60,'table:not([role=presentation]):not([role=none])',t=>
      [...t.querySelectorAll("th")].some(h=>h.closest("table")===t) &&
      [...t.querySelectorAll("td[headers]")].filter(cell=>cell.closest("table")===t).every(cell=>cell.headers.trim().split(/\s+/).every(id=>{
        const header=document.getElementById(id);
        return header?.localName==="th" && header.closest("table")===t;
      })));
    inspect(61,"video",v=>[...v.querySelectorAll('track[kind="captions" i][src]')].some(t=>t.getAttribute("src").trim())?true:null);
    inspect(73,"img",img=>{
      if(!img.getClientRects().length) return null;
      const style=getComputedStyle(img);
      if(["width","height"].every(key=>Number(img.getAttribute(key))>0) || style.aspectRatio.replace(/^auto\s+/,"").split("/").every(n=>Number.isFinite(Number(n)) && Number(n)>0)) return true;
      return null;
    });
    return rows;
  });
  return {axe,observations};
}

async function run({directory,target,build,profile="desktop",scopeConfirmed,deadlineMs=30000}) {
  const url=new URL(target);
  if(scopeConfirmed!==true || !build?.trim() || build.length>100 || !Object.hasOwn(profiles,profile) ||
    url.protocol!=="https:" || url.username || url.password || /[?#]/.test(target) || url.href!==target)
    throw Error("Confirm owner scope, a clean absolute HTTPS URL, build and profile.");
  const root=fs.realpathSync(directory);
  const [width,height]=profiles[profile];
  const browser=await chromium.launch({channel:"chrome",chromiumSandbox:true});
  let timer;
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error("Local browser deadline exceeded")),Math.min(30000,deadlineMs));
  });
  try {
    return await Promise.race([capture(),deadline]);
  } finally {
    clearTimeout(timer);
    await browser.close();
  }
  async function capture() {
    const context=await browser.newContext({viewport:{width,height},offline:true,serviceWorkers:"block",acceptDownloads:false});
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    page.on("dialog", d=>d.dismiss());
    let navigated=false, failed=false, bytes=0;
    page.on("pageerror",()=>{failed=true});
    page.on("requestfailed",()=>{failed=true});
    page.on("popup",popup=>{failed=true; void popup.close()});
    const pending=new Set();
    page.on("request",request=>pending.add(request));
    page.on("requestfinished",request=>pending.delete(request));
    await context.routeWebSocket("**/*", socket=>socket.close());
    await context.route("**/*",async route=>{
      const req=route.request(), address=new URL(req.url());
      const nav=req.isNavigationRequest();
      if(address.origin!==url.origin || req.method()!=="GET" ||
         (nav ? navigated || address.href!==target || req.frame()!==page.mainFrame() :
          req.resourceType()==="texttrack" ? !/\.vtt$/i.test(address.pathname) : !["stylesheet","script","image","font","media"].includes(req.resourceType()))) {failed=true; return route.abort()}
      try {
        const name=nav?"index.html":decodeURIComponent(address.pathname).slice(1);
        if (!nav && !/\.(css|m?js|jpe?g|gif|avif|png|webp|svg|woff2?|ttf|ico|mp4|webm|vtt)$/i.test(name)) throw Error();
        const file=fs.realpathSync(path.resolve(root,name));
        if(!file.startsWith(root+path.sep) || !fs.statSync(file).isFile() ||
            (bytes+=fs.statSync(file).size)>32*1024*1024) throw Error();
        if(nav) navigated=true;
        return route.fulfill({path:file,headers:nav?{"Content-Security-Policy":
          "default-src 'self' data:; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-src 'none'; object-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'self'"}:{}});
      } catch {
        failed=true;
        return route.abort();
      }
    });
    await page.addInitScript(()=>{
      window.observedShifts=[];
      window.incompleteRender=false;
      addEventListener("securitypolicyviolation",()=>{window.incompleteRender=true});
      addEventListener("error",event=>{
        if(event.target?.matches?.("script,link[rel=stylesheet],img,video,audio,source")) window.incompleteRender=true;
      },true);
      if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
        new PerformanceObserver(list=>{
          for(const entry of list.getEntries()) if(!entry.hadRecentInput)
            window.observedShifts.push(entry.value);
        }).observe({type:"layout-shift",buffered:true});
      }
    });
    await page.goto(target,{waitUntil:"load"});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(500);
    const {axe,observations}=await measure(page);
    if(await page.evaluate(()=>window.incompleteRender) || failed || pending.size || !navigated || page.url()!==target) throw Error("Incomplete local build, page error or unexpected navigation.");
    const shifts=await page.evaluate(()=>window.observedShifts);
    if(require.main===module) console.error("Observed layout shifts during startup:",shifts.length,"· cumulative movement",shifts.reduce((a,b)=>a+b,0).toFixed(4));
    const report=aggregate({version:1,scopeConfirmed,build,target,profile,time:Date.now(),axe:"local",observations},()=>axe);
    for(const row of report.rows) {
      if(row.source==="browser" && row.samples===0) row.absent=true;
    }
    return report;
  }
}
module.exports={run,measure};
if(require.main===module){
  const [flag,directory,target,build,profile]=process.argv.slice(2);
  run({directory,target,build,profile,scopeConfirmed:flag==="--owner-approved"})
    .then(report=>console.log(JSON.stringify(report,null,2)))
    .catch(()=>{console.error("Review owner approval, URL, build, local assets, Chrome installation and page errors.");process.exitCode=1});
}
