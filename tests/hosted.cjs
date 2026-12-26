const assert = require("node:assert/strict");
const { chromium }=require("playwright-core");
const { source }=require("axe-core");
const crypto=require("node:crypto");
const origin="http://127.0.0.1:8000";
const url="https://sample.example/";
const file=markup=>({url,mime:"text/html",body:Buffer.from(markup).toString("base64")});
(async()=>{
  // Substitute Worker-only bindings and the text import for the local runtime.
  const workerSource=require("node:fs").readFileSync(require.resolve("../backend/browser-worker/index.js"),"utf8");
  const entry=workerSource.replace(/^import .*$/gm,"").replace("export default","return");
  let options, redirect=true;
  const free={maxConcurrentSessions:3,usedBrowserTimeSeconds:0,activeSessions:[],allowedBrowserAcquisitions:1};
  const worker=Function("limits","launch","fetch","render","axe",entry)(
    async binding=>binding,
    async (_,opts)=>{options=opts;return {close:async()=>{}}},
    async (_,init)=>{
      assert.equal(init.redirect,"manual");
      return redirect?Response.redirect("https://example.test/"):Response.json({approved:true});
    },async ()=>[],source);
  const run=BROWSER=>worker.fetch(new Request("https://worker.example/run",{method:"POST",
    headers:{authorization:"Bearer "+"a".repeat(64),"content-length":"2"},body:"{}"}),{BROWSER});
  assert.equal((await run(free)).status,403);
  assert.equal(options,undefined);
  redirect=false;
  for(const change of [{maxConcurrentSessions:200},{allowedBrowserAcquisitions:2},{usedBrowserTimeSeconds:undefined},{usedBrowserTimeSeconds:511},{activeSessions:[{}]},{allowedBrowserAcquisitions:0}]){
    assert.equal((await run({...free,...change})).status,503);
    assert.equal(options,undefined);
  }
  assert.equal((await run({...free,maxConcurrentSessions:4})).status,200);
  const response=await run(free);
  assert.equal(response.status,200);
  assert.deepEqual(options,{keep_alive:10000,guardrails:{allowedDomains:[]},recording:false});
  const {render}=await import("../backend/browser-worker/render.js");
  const browser=await chromium.launch({channel:"chrome",chromiumSandbox:true});
  try {
    const rows=await render(browser,{profile:"mobile",files:[file('<!doctype html><main><h1 id="ok">Test</h1><a href="/#missing">Root</a><a href="https://sample.example/#missing">Absolute</a><a href="#ok">Valid</a><a href="/other#missing">Other</a><script>document.write("<button></button>")</script><img alt="private.png"><table><tr><td>Private</td></tr></table></main>')]},source);
    assert.equal(rows.length,12);
    const links=rows.find(r=>r.id===23);
    assert.equal(links.samples,3);
    assert.equal(links.issues,2);
    for(const id of [50,59,60]) assert.ok(rows.find(r=>r.id===id).issues);
    assert.ok(!JSON.stringify(rows).includes("private"));
    await assert.rejects(render(browser,{profile:"mobile",files:[file('<script src="https://other.example/app.js"></script>')]},source),/Incomplete/);
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(7500);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("dialog",d=>d.accept());
    let proof, launches=0, polls=0;
    await page.route("**/*",route=>{
      const req=route.request(),u=new URL(req.url()),path=u.pathname;
      assert.equal(u.origin,origin);
      const json=data=>route.fulfill({json:data});
      if(path==="/api/v2/scans") return json({id:"test",token:"private"});
      if(path==="/api/v1/scans/test")return json({id:"test",status:"completed",results:{version:2,checked_at_unix:Math.floor(Date.now()/1000),requests:["robots","page"],requested_url:url,final_url:url,checks:[{key:"https",label:"HTTPS",details:"Fixture",status:"pass"}]}});
      if(path==="/api/v2/browser")return json({enabled:true});
      if(path==="/api/v2/scans/test/browser"){
        assert.deepEqual(req.postDataJSON(),{url,profile:"mobile",consent:true});
        assert.equal(req.headers().authorization,"Bearer private");
        assert.equal(crypto.createHash("sha256").update(req.headers()["x-browser-key"]+"\n"+url).digest("hex"),proof);
        launches++;
        return json({id:"job",token:"only-browser"});
      }
      if(path==="/api/v1/scans/job"){
        assert.equal(req.headers().authorization,"Bearer only-browser");
        if(req.method()==="DELETE")return json({id:"job",status:"completed"});
        if(++polls<=2)return route.fulfill({status:503});
        if(polls<105)return json({id:"job",status:"queued",results:{kind:"browser",stage:"queued"}});
        return json({id:"job",status:"completed",results:{kind:"browser",time:Date.now()+(launches===1?300000:0),profile:"mobile",rows:rows.map(r=>({...r,profile:"mobile",source:r.id>=50&&r.id<=55?"axe":"browser"}))}});
      }
      return route.continue();
    });
    const click=name=>page.getByRole("button",{name,exact:true}).first().click();
    await page.goto(origin);
    await page.getByText("Website",{exact:true}).click();
    await page.fill("[name=product]","Guest");
    await page.fill("[name=version]","1");
    await page.fill("[name=url]",url);
    await page.click("#create");
    await click("Run scan");
    await click("Set up browser check");
    proof=(await page.getByLabel("HTTP response header").inputValue()).split(": ")[1];
    assert.equal(launches,0);
    await page.evaluate(()=>{
      const timer=window.setTimeout.bind(window);
      window.setTimeout=(fn,ms,...args)=>timer(fn,ms===2000?1:ms,...args);
    });
    await click("Verify and run");
    await click("Resume tracking");
    await click("Cancel browser check");
    await page.getByText(/Completed result could not be validated/).waitFor();
    assert.equal(launches,1);
    await click("Verify and run");
    await page.getByText("mobile · Browser results").waitFor();
    assert.equal(launches,2);
    assert.ok(!(await page.locator("#hosted-browser").textContent()).includes("local report"));
    assert.equal(await page.locator("#hosted-browser details").count(),12);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await click("Save to Evidence");
    await page.waitForSelector("#evidence-c059");
    assert.match(await page.locator("#evidence-c059").textContent(),/Hosted browser/);
    assert.deepEqual(errors,[]);
    console.log("Offline hosted renderer, incomplete assets, consent, proof, mobile polling and Evidence passed");
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
