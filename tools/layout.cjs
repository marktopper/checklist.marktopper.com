// Run only on an owner's own static, UTF-8 test fixture. No live target access.
// Source scripts, workers, forms and external images are disabled.
const {chromium}=require("playwright-core");
const {aggregate}=require("./browser-report.cjs");
const fs=require("node:fs/promises");
const path=require("node:path");

async function layout(config,html,options={}) {
  if(config.scopeConfirmed!==true || !config.build || !config.target ||
    !["https:"].includes(new URL(config.target).protocol) || Buffer.byteLength(html)>524288)
    throw Error("Confirm the owner-controlled static test and use an HTML fixture up to 512 KiB.");
  const browser=await chromium.launch({channel:"chrome",headless:true});
  const groups=new Map();
  const add=(id,outcome)=> {
    if(!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(outcome===null?"unknown":outcome?"pass":"fail");
  };
  const expected = config.visible || [];
  const keyboard = config.keyboard || [];
  if (![expected,keyboard].every(list=>Array.isArray(list) && list.length<=50 &&
      list.every(id=>typeof id==="string" && /^[A-Za-z][A-Za-z0-9._-]{0,80}$/.test(id)))) {
    await browser.close();
    throw Error("Specify at most fifty simple element IDs per list.");
  }
  let intercepted=0;
  const comparison={};
  try {
    const context=await browser.newContext({offline:true,serviceWorkers:"block",acceptDownloads:false});
    await context.route("**/*",route=>{intercepted++;return route.abort();});
    const page=await context.newPage();
    page.setDefaultTimeout(5000);
    page.on("dialog",d=>d.dismiss());
    // Use a response header on a synthetic origin. Meta tags in the fixture
    // cannot relax this CSP. CSS is allowed inline to retain local layout.
    const fixture="https://fixture.invalid/review";
    await page.route(fixture,route=>route.fulfill({
      status:200,contentType:"text/html; charset=utf-8",
      headers:{"Content-Security-Policy":"default-src 'none'; script-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'"},
      body:html
    }),{times:2});
    await page.goto(fixture);
    if(page.url()!==fixture) throw Error("Only a static fixture is supported.");
    const profiles=[
      ["phone",390,844,"light"],["tablet",768,1024,"light"],["desktop",1440,900,"light"],
      ["landscape",844,390,"light"],["dark",390,844,"dark"],["text",390,844,"light"],
    ];
    const samples={};
    const runKeyboard=async()=>{
      const reached=new Set();
      for(let i=0;keyboard.length && reached.size<keyboard.length && i<100;i++) {
        await page.keyboard.press("Tab");
        const id=await page.evaluate(()=>document.activeElement?.id);
        if(keyboard.includes(id)) reached.add(id);
      }
      for(const id of keyboard) add(56,reached.has(id));
    };
    for (const [label,width,height,colorScheme] of profiles) {
      await page.setViewportSize({width,height});
      await page.emulateMedia({colorScheme,reducedMotion:"reduce"});
      if(label==="text") await page.evaluate(()=>{
        const nodes=[...document.querySelectorAll("body,body *")];
        if(nodes.length>8000) throw Error("Reduce fixture size.");
        const sizes=nodes.map(el=>parseFloat(getComputedStyle(el).fontSize));
        nodes.forEach((el,i)=>el.style.setProperty("font-size",2*sizes[i]+"px","important"));
      });
      const facts=await page.evaluate(ids=>{
        const within=el=>{
          if(!el || !el.checkVisibility({opacityProperty:true,visibilityProperty:true})) return false;
          const rect=el.getBoundingClientRect();
          return rect.width>0 && rect.height>0 && rect.left>=0 && rect.right<=innerWidth &&
            rect.top>=0 && rect.bottom<=innerHeight;
        };
        const items=ids.map(id=>{
          const el=document.getElementById(id);
          if(!within(el)) return {visible:false,accessible:false};
          const rect=el.getBoundingClientRect();
          return {visible:true,accessible:el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))};
        });
        return {fits:document.documentElement.scrollWidth<=innerWidth,items};
      },expected);
      samples[label]=facts;
      if(["phone","tablet","desktop"].includes(label)) {
        add(44,facts.fits);
        for(const row of facts.items) {add(45,row.visible);add(46,row.visible?row.accessible:null);}
      }
      if(options.screenshots || options.baseline) {
        const image=await page.screenshot({fullPage:false,animations:"disabled",timeout:5000});
        if(options.screenshots) await fs.writeFile(path.join(options.screenshots,label+".png"),image,{flag:"wx",mode:0o600});
        if(options.baseline) {
          const prior=path.join(options.baseline,label+".png");
          const stat=await fs.lstat(prior);
          if(!stat.isFile() || stat.size>16777216) throw Error("Use regular baseline images of up to 16 MiB each.");
          comparison[label]=image.equals(await fs.readFile(prior))?"identical":"review";
        }
      }
      if(label!=="phone") continue;
      const source=await page.evaluate(()=>{
        const lang=document.documentElement.lang;
        let recognized=false;
        try {recognized=!!lang && Intl.getCanonicalLocales(lang).length===1 && Intl.DisplayNames.supportedLocalesOf([lang]).length===1;}catch{}
        const headings=Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6"),n=>Number(n.nodeName.slice(1)));
        const main=document.querySelectorAll('main,[role="main"]').length;
        const sections=["nav","aside","header","footer"].map(name=>document.querySelectorAll(name+":not([aria-label]):not([aria-labelledby])").length);
        const targets=Array.from(document.querySelectorAll("a[href],button,input,textarea,select")).filter(n=>n.getClientRects().length)
          .map(el=>el.getBoundingClientRect());
        if(targets.length>500) throw Error("Split the fixture.");
        const small=targets.map((r,i)=>{
          if (r.width>=24 && r.height>=24) return true;
          const x=r.left+r.width/2,y=r.top+r.height/2;
          const overlaps=targets.some((s,j)=>i!==j && Math.hypot(
            Math.max(s.left-x,0,x-s.right),Math.max(s.top-y,0,y-s.bottom))<12);
          return overlaps?false:null;
        });
        const fragments=[];
        const names=new Set(Array.from(document.querySelectorAll("a[name]"),a=>a.getAttribute("name")));
        for (const a of document.querySelectorAll('a[href*="#"],area[href*="#"]')) {
          const href=a.getAttribute("href");
          if(!href.startsWith("#")){
            if(href.split("#").slice(1).join("#"))fragments.push(null);
            continue;
          }
          try {
            const id=decodeURIComponent(href.slice(1));
            if(id)fragments.push(id.includes(":~:") || document.querySelector("base[href]")?null:
              id.toLowerCase()==="top" || names.has(id) || !!document.getElementById(id));
          }
          catch {fragments.push(null);}
        }
        const images=Array.from(document.images,img=>({
          reserved:(img.hasAttribute("width")&&img.hasAttribute("height")) || getComputedStyle(img).aspectRatio!=="auto",
          inline:img.currentSrc.startsWith("data:"),loaded:img.naturalWidth>0,
          sized:img.width>0 && img.naturalWidth<=2*img.width,
        }));
        return {lang:recognized,headings:headings.filter(x=>x===1).length===1 &&
          !headings.some((v,i)=>i>0&&v>headings[i-1]+1),landmarks:main===1&&sections.every(n=>n<=1),
          small,fragments,images,copy:!/lorem ipsum|your company name|\[insert /i.test(document.body.innerText)};
      });
      add(4,source.lang);add(12,source.copy);add(53,source.headings);add(54,source.landmarks);
      for(const value of source.small) add(58,value);
      for(const value of source.fragments) add(23,value);
      for(const image of source.images) {
        add(73,image.reserved);
        add(24,image.inline?image.loaded:null);
        add(72,image.inline && image.loaded?image.sized:null);
      }
    }
    // Use a clean phone document after all visual profiles. Tab may scroll the page.
    if(keyboard.length) {
      await page.setViewportSize({width:390,height:844});
      await page.emulateMedia({colorScheme:"light",reducedMotion:"reduce"});
      await page.goto(fixture);
      if(page.url()!==fixture) throw Error("Only a static fixture is supported.");
      await runKeyboard();
    }
    for (const [id,label] of [[47,"text"],[48,"landscape"],[49,"dark"]]) {
      for (const [i,row] of samples[label].items.entries()) {
        add(id,samples.phone.items[i].visible?row.visible && row.accessible:null);
      }
    }
    const observations=Array.from(groups,([id,results])=>({id,source:"browser",results}));
    const report=aggregate({...config,profile:"matrix",observations,time:Date.now(),trace:null,axe:null,lighthouse:null});
    return {report,intercepted,comparison,browserVersion:browser.version()};
  } finally {await browser.close();}
}
if(require.main===module) (async()=>{
  const [config,fixture,screenshots,baseline]=process.argv.slice(2);
  if(!config || !fixture) throw Error("Provide an owner manifest and a static HTML fixture.");
  const [settings,body]=await Promise.all([fs.readFile(config,"utf8"),fs.readFile(fixture,"utf8")]);
  const {report,comparison,browserVersion}=await layout(JSON.parse(settings),body,{screenshots,baseline});
  process.stderr.write(JSON.stringify({chrome:browserVersion,comparison})+"\n");
  process.stdout.write(JSON.stringify(report,null,2)+"\n");
})().catch(err=>{console.error(err.message);process.exitCode=1;});
module.exports={layout};
