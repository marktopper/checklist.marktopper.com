const assert=require("node:assert/strict");
const {chromium}=require("playwright-core");
const {notebook,origin}=require("./notebook.cjs");
const {verify}=require("../../readiness/browser-report.js");
const {inspectPage}=require("../../tools/page-evidence.cjs");
const {aggregate}=require("../../tools/browser-report.cjs");
const {convert}=require("../../tools/release-report.cjs");
const owner=require("../../readiness/owner.js");
const {items}=require("../../readiness/register.js");

async function sample(browser,broken,profile,template) {
  const files=notebook(broken);
  const widths={mobile:390,tablet:768,desktop:1440};
  const context=await browser.newContext({viewport:{width:widths[profile],height:900},offline:true,
    reducedMotion:"reduce",serviceWorkers:"block",acceptDownloads:false});
  try {
    const unexpected=[];
    await context.route("**/*",route=>{
      const req=route.request(), url=new URL(req.url());
      if(url.origin!==new URL(origin).origin || req.method()!=="GET" || !files.has(url.pathname)) {
        unexpected.push(req.resourceType());
        return route.abort();
      }
      return route.fulfill(files.get(url.pathname));
    });
    const page=await context.newPage();
    page.setDefaultTimeout(5000);
    const config={target:origin,build:template.build,version:1,scopeConfirmed:true,profile,
      linkRoles:{[origin+"help"]:"support",[origin+"privacy"]:"privacy",
        "https://retired.invalid/help":"support","https://retired.invalid/privacy":"privacy"}};
    const trace={...config,pages:[],required:["/","/help","/privacy","/da"]};
    const add=(id,values)=>observations.push({id,profile:"website",values,time:Date.now()});
    const observations=[];
    const pair=(actual,expected)=>({actual,expected});
    let exceptions=0;
    page.on("pageerror",()=>exceptions++);
    let axe;
    const layout=[];
    for(const path of trace.required) {
      const expectedPath=new URL(path,origin).href;
      const resources=[];
      const onResponse=res=>{
        const type=res.request().resourceType();
        if(["fetch","script"].includes(type)) resources.push({url:res.url(),type:type==="fetch"?"api":type,status:res.status()});
      };
      page.on("response",onResponse);
      const before=exceptions,start=Date.now();
      const response=await page.goto(expectedPath);
      if(path==="/")await page.waitForSelector('body[data-ready="done"]');
      const requiredElements=path==="/"?["content","draft","submit"]:["content"];
      const visible=async()=>page.evaluate(ids=>ids.filter(id=>{
        const el=document.getElementById(id);
        return el?.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
          el.getBoundingClientRect().width>0 && el.getBoundingClientRect().height>0;
      }),requiredElements);
      const visibleElements=await visible();
      layout.push(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)?"pass":"fail");
      const runtime={exceptions:exceptions-before,baseline:0,renderMs:Date.now()-start,timeoutMs:5000,requiredElements,visibleElements};
      const snapshot=await inspectPage(page,{...config,url:expectedPath,status:response.status()});
      if(["/help","/privacy"].includes(path)){
        const skip=snapshot.page.links.find(l=>l.fragment==="content");
        assert.equal(skip.kind,"internal");
      }
      if(path==="/"){
        const heading=page.locator("main h1");
        const visibleTitle=await heading.evaluate(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
          el.getBoundingClientRect().width>0 && el.getBoundingClientRect().height>0 ? el.innerText : "[hidden]");
        add("c111",{cleanProfile:true,usefulScreen:pair(visibleTitle,"Pocket notes")});
        for(const first of [true,false]){
          await page.evaluate(first=>{
            const duplicate=Object.assign(document.createElement("meta"),{name:"twitter:card",content:"INVALID",id:"duplicate"});
            if(first)document.head.prepend(duplicate);else document.head.append(duplicate);
          },first);
          const duplicate=await inspectPage(page,{...config,url:expectedPath,status:response.status()});
          const comparison=aggregate({...config,time:Date.now(),trace:"page"},
            ()=>({...config,time:Date.now(),pages:[duplicate.page]}));
          assert.ok(comparison.rows.find(r=>r.id===9).issues>0);
          await page.locator("#duplicate").evaluate(el=>el.remove());
        }
        await page.locator("img").evaluate(img=>img.setAttribute("aria-label","Decoration"));
        const ambiguous=await inspectPage(page,{...config,url:expectedPath,status:response.status()});
        assert.equal(ambiguous.imageSemantics.announcedDecorations,null);
        await page.locator("img").evaluate(img=>img.removeAttribute("aria-label"));
      }
      if(path==="/help"){
        for(const style of ["opacity:0","visibility:hidden"]){
          await page.locator("main").evaluate((el,value)=>el.setAttribute("style",value),style);
          assert.deepEqual(await visible(),[]);
        }
        await page.locator("main").evaluate(el=>el.removeAttribute("style"));
        await page.evaluate(()=>{
          const map=document.createElement("map");
          map.name="sample";
          map.innerHTML='<area href="#absent" alt="Map"><area href="https://retired.invalid/map" alt="Archive">';
          document.body.append(map);
        });
        const map=await inspectPage(page,{...config,url:expectedPath,status:200,previousOrigin:"https://retired.invalid"});
        assert.ok(map.page.links.some(link=>link.fragment==="absent"));
        assert.equal(map.page.previousMatch.count,1);
        await page.locator("map").evaluate(el=>el.remove());
        await page.evaluate(()=>{
          const canonical=document.querySelector('link[rel="canonical"]');
          canonical.setAttribute("href"," ");
          document.querySelector('meta[property="og:image"]').content="https://retired.invalid/image?hidden=1";
          document.head.append(Object.assign(document.createElement("meta"),
            {name:"twitter:image",content:"/images/item?hidden=1"}));
          document.head.append(Object.assign(document.createElement("link"),{rel:"canonical"}));
          for(const href of [null,"","https://["]){
            const a=document.createElement("a");
            a.download="sample.txt";
            if(href!==null)a.setAttribute("href",href);
            document.body.append(a);
          }
          for(const href of ["https://retired.invalid/private?hidden=1#test","/private?hidden=1#test","#%FF",
            "/#view?hidden=1","/#view%3Fhidden%3D1",
            "https://retired.invalid/help","https://retired.invalid/privacy"]){
            const a=document.createElement("a");
            a.href=href;
            document.body.append(a);
          }
        });
        const previousOrigin="https://retired.invalid";
        const partial=await inspectPage(page,{...config,previousOrigin,url:expectedPath,status:response.status()});
        assert.equal(partial.page.skippedLinks,12);
        const oldReport=old=>aggregate({...config,previousOrigin:old,time:Date.now(),trace:"site"},
          ()=>({...config,time:Date.now(),pages:[trace.pages[0],partial.page]})).rows.find(r=>r.id===28);
        assert.equal(oldReport(previousOrigin).issues,3);
        assert.equal(oldReport("https://other.invalid").issues,0);
        assert.equal(oldReport("https://other.invalid").unknown,12);
        assert.equal(partial.page.card.image,"present");
        assert.equal(partial.page.card.openGraph.image,"present");
        assert.deepEqual(partial.page.skippedByKind,
          {internal:4,external:1,fragment:5,canonical:2,externalSupport:1,externalPrivacy:1,download:3});
        assert.ok(!partial.page.links.some(link=>link.kind==="canonical"));
        assert.doesNotMatch(JSON.stringify(partial),/retired.invalid|hidden=1/);
      }
      page.off("response",onResponse);
      const refreshed=await page.reload();
      Object.assign(runtime,{refreshedStatus:refreshed.status(),refreshVisibleElements:await visible(),refreshPath:new URL(page.url()).pathname});
      if(path==="/") {
        await page.waitForSelector('body[data-ready="done"]');
        await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
        axe=await page.evaluate(()=>window.axe.run(document,{iframes:false}));
        assert.equal(await page.locator("h1").innerText(),"Pocket notes","Refresh should recover the initial heading");
        add("c135",{emptyAccount:true,emptyStates:pair([await page.locator("#notes").innerText()],["No notes yet"])});
        await page.locator("#skip").focus();
        await page.keyboard.press("Enter");
        const active=()=>page.evaluate(()=>document.activeElement.id);
        add("c063",{skipFocusTarget:pair(await active(),"content")});
        await page.click("#settings");
        const entered=(await active())==="close";
        await page.keyboard.press("Escape");
        await page.waitForSelector("dialog",{state:"hidden"});
        runtime.dialog={entered,returned:(await active())==="settings"};
        await page.click("#submit");
        const errorShown=await page.locator("#error").isVisible();
        const errorRef=await page.locator("#draft").getAttribute("aria-describedby");
        add("c064",{visibleErrorTargets:pair(errorShown?["draft"]:[],["draft"]),unassociatedErrors:errorRef==="error"?0:1});
        for(let i=0;i<2;i++) {
          await page.fill("#draft","Demo note");
          await page.click("#submit");
        }
        add("c120",{repeatedSubmit:true,recordsCreated:pair(await page.locator("#notes li").count(),1)});
        await page.reload();
        const restored=await page.locator("#notes li").allTextContents();
        assert.deepEqual(restored,broken?[]:["Demo note"]);
        add("c059",snapshot.imageSemantics);
      }
      trace.pages.push({...snapshot.page,expectedPath:path,resources,runtime});
    }
    const statuses=new Map(trace.pages.map(p=>[p.path,p.status]));
    for(const p of trace.pages) for(const link of p.links) {
      link.status=statuses.get(new URL(link.to).pathname);
      if(link.status===200) link.redirects=0; // Fixed fixture routes always fulfill directly.
    }
    trace.time=Date.now();
    const browserSummary=aggregate({...config,time:trace.time,trace:"trace",axe:"axe",
      observations:[{id:44,source:"browser",results:layout}]},key=>({trace,axe})[key]);
    const summary=convert({...template,scopeConfirmed:true,observations});
    const results=[...verify(browserSummary,{fields:{version:template.build},platforms:["website"],websiteUrl:origin}),
      ...owner.verify(summary,template.scope,template.build)];
    const states=Object.fromEntries(results.map(row=>[row.key,row.status]));
    assert.equal(states.c044,broken && profile!=="desktop"?"fail":"pass");
    for(const id of ["c023","c026","c037","c039","c051","c064","c111","c120"])
      assert.equal(states[id],broken?"fail":"pass",profile+" "+id+" "+states[id]);
    assert.equal(states.c059,"manual");
    for(const id of ["c014","c019","c022","c027","c029","c038","c041","c042","c057","c063","c135"])
      assert.equal(states[id],"pass",profile+" "+id+" "+states[id]);
    assert.deepEqual(unexpected,[]);
    assert.doesNotMatch(JSON.stringify([browserSummary,summary]),/Demo note|Pocket notes|status.json|notes\.js/);
    console.log(broken?"Broken":"Repaired",profile,results.length,"observations",results.filter(r=>r.status==="fail").map(r=>r.key).join(" "));
    return {browserSummary,summary,states};
  } finally {await context.close();}
}
async function runWeb(browser,template) {
  const runs=[];
  for(const broken of [true,false]) for(const profile of ["mobile","tablet","desktop"])
    runs.push(await sample(browser,broken,profile,template));
  return runs;
}
if(require.main===module) (async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  try {await runWeb(browser,owner.template(items,["website"],"1.1","c".repeat(64)));}
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
module.exports={runWeb};
