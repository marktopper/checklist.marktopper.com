// Disposable Guest session with local-only synthetic scan data.
const {chromium}=require("playwright-core");
const {createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const origin="http://127.0.0.1:8000";
const url="https://sample.example/";
const csp=fs.readFileSync("deploy/site.conf","utf8").match(/Content-Security-Policy "([^"]+)"/)[1];
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(9000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(/Content Security Policy/i.test(m.text())) errors.push(m.text())});
    let accept=false, published=0, id, key;
    page.on("dialog",d=>d.message().startsWith("Publish")&&!accept?d.dismiss():d.accept());
    const time=Math.floor(Date.now()/1000);
    await page.route("**/*",async route=>{
      const req=route.request(), u=new URL(req.url());
      if(u.origin!==origin) {errors.push("external request");return route.abort()}
      const path=u.pathname;
      if(path==="/"){
        const response=await route.fetch();
        return route.fulfill({response,headers:{...response.headers(),"content-security-policy":csp}});
      }
      if(path==="/api/v2/scans"){
        assert.equal(req.postDataJSON().url,url);
        return route.fulfill({status:202,json:{id:"fixture",token:"test-token"}});
      }
      if(path==="/api/v1/scans/fixture")return route.fulfill({json:{id:"fixture",status:"completed",
        results:{version:2,checked_at_unix:time,requests:["robots","page"],requested_url:url,final_url:url,
          checks:[{key:"c002",label:"Indexing",details:"Scoped",status:"manual",evidence:"scoped"},{key:"https",label:"HTTPS",details:"Private",status:"pass"}]}}});
      if(path==="/api/v2/scans/fixture/publish"){
        assert.deepEqual(req.postDataJSON(),{url,time,publish:true,findings:true});
        assert.equal(req.headers().authorization,"Bearer test-token");
        key=req.headers()["x-publication-key"];
        id=createHash("sha256").update(key+"\n"+url).digest("hex");
        published++;
        return route.fulfill({json:{id}});
      }
      if(path==="/api/v2/scores/"+id+"/schedule"){
        const {daily}=req.postDataJSON();
        assert.equal(req.headers().authorization,"Bearer "+key);
        assert.deepEqual(req.postDataJSON(),{url,daily,publish:daily});
        return route.fulfill({json:{daily,next:time+86400}});
      }
      if(path==="/api/v2/scores/"+id){
        assert.equal(req.method(),"DELETE");
        assert.equal(req.headers().authorization,"Bearer "+key);
        return route.fulfill({json:{removed:true}});
      }
      if(path.includes("/scans")) {errors.push(path);return route.abort()}
      return route.continue();
    });
    const click=name=>page.getByRole("button",{name,exact:true}).first().click();
    await page.goto(origin);
    await page.getByText("Website",{exact:true}).click();
    await page.fill("[name=product]","Private product");
    await page.fill("[name=version]","1");
    await page.fill("[name=url]",url.slice(0,-1));
    await page.locator("#website-preferences summary").click();
    await page.selectOption("[name=indexIntent]","Indexable");
    await page.click("#create");
    await click("Run scan");
    await click("Publish verified score");
    assert.equal(published,0);
    assert.match(await page.locator(".project-assessment").textContent(),/Search visibility · Review/);
    await page.locator("[name=findings]").check();
    accept=true;
    await click("Publish verified score");
    const field=page.getByLabel("README Markdown");
    const text=await field.inputValue();
    assert.equal(text,"[![Website scan]("+origin+"/badges/"+id+".svg)]("+origin+"/scores/"+id+")");
    assert.ok(!text.includes(key));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.reload();
    await click("Settings");
    await click("Data & privacy");
    assert.equal(await field.inputValue(),text);
    await page.locator(".daily-score summary").first().click();
    await page.getByText("X-Checklist-Rescan: daily="+id).first().waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await click("Enable daily rescans");
    await page.getByText(/Next scan due/).waitFor();
    await click("Stop rescans");
    await page.getByText(/Stopped. A read/).waitFor();
    await click("Remove public score");
    await page.getByText("Public score removed.",{exact:true}).waitFor();
    await click("Live scan");
    await page.getByText(/Run a new scan and publish/).waitFor();
    assert.equal(await field.count(),0);
    assert.equal(published,1);
    assert.deepEqual(errors,[]);
    console.log("Public URL normalization, consent, README link, CSP, removal and fresh-scan requirement passed.");
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
