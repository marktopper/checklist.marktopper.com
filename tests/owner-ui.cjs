const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {convert}=require("../tools/release-report.cjs");
const origin="http://127.0.0.1:8000";
(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try {
    const page=await browser.newPage({viewport:{width:390,height:900},acceptDownloads:true});
    const errors=[];
    page.setDefaultTimeout(6000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("dialog",d=>d.accept());
    let uploads=0;
    await page.route("**/*",route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin || (req.method()!=="GET" && !url.pathname.endsWith("/session"))) {
        uploads++;
        return route.abort();
      }
      return route.continue();
    });
    const button=name=>page.getByRole("button",{name,exact:true}).first().click();
    await page.goto(origin);
    await page.getByText("Desktop",{exact:true}).click();
    await page.getByText("Tablet",{exact:true}).click();
    await page.fill("[name=product]","Private product");
    await page.fill("[name=version]","1.0");
    await page.click("#create");
    await button("Evidence");
    await page.getByText("Import CI, build and monitoring evidence").click();
    const waiting=page.waitForEvent("download");
    await button("Download owner template");
    const file=await waiting;
    const doc=JSON.parse(await fs.readFile(await file.path(),"utf8"));
    await file.delete();
    assert.equal(doc.scopeConfirmed,false);
    assert.ok(!JSON.stringify(doc).includes("Private product"));
    assert.ok(!doc.observations.some(r=>r.id==="agents" || r.id==="c175"));
    const records=doc.observations.filter(r=>r.id==="c097");
    assert.equal(records.length,2);
    const submit=async summary=>{
      await page.setInputFiles("[name=ownerSummary]",{name:"summary.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(summary))});
      await page.evaluate(()=>document.querySelector("#notice").textContent="");
      await button("Import owner summary");
      await page.waitForFunction(()=>document.querySelector("#notice").textContent);
      const message=await page.locator("#notice").textContent();
      if(summary.scope===doc.scope) assert.match(message,/Saved the local summary/);
    };
    for(const entry of records) {
      entry.time=Date.now();
      entry.values={artifactCommit:{actual:"PRIVATE",expected:"PRIVATE"},testsCommit:{actual:"PRIVATE",expected:"PRIVATE"}};
    }
    const make=items=>convert({...doc,scopeConfirmed:true,observations:items});
    const status=()=>page.locator("#evidence-c097 summary strong").textContent();
    const covered=()=>page.evaluate(()=>reviewCards.summary(state,rows(),releaseEvidence.results()).evidenced);
    const before=await covered();
    await submit(make(records.slice(0,1)));
    assert.equal(await covered(),before);
    assert.equal(await status(),"Manual");
    await submit(make(records));
    assert.equal(await status(),"Passed");
    assert.equal(await covered(),before+1);
    records[0].values.testsCommit.actual="OTHER";
    await submit(make(records));
    assert.equal(await status(),"Needs review");
    const rotation=doc.observations.filter(r=>r.id==="c196");
    assert.equal(rotation.length,2);
    for(const entry of rotation) {
      entry.time=Date.now();
      entry.environment="emulated";
      entry.values={rotated:true,formBeforeAfter:{actual:"PRIVATE",expected:"PRIVATE"},scrollDeltaPx:{actual:0,expected:2}};
    }
    const tabletStatus=()=>page.locator("#evidence-c196 summary strong").textContent();
    await submit(make(rotation));
    assert.equal(await tabletStatus(),"Manual");
    await submit(make(rotation.map(r=>({...r,environment:"physical",time:Date.now()}))));
    assert.equal(await tabletStatus(),"Passed");
    assert.ok((await page.locator("#evidence-c196").textContent()).includes("emulated"));
    await submit({...make(records),scope:"0".repeat(64)});
    await page.getByText(/Check the owner summary version/).waitFor();
    assert.ok(!await page.evaluate(()=>JSON.stringify(localStorage).includes("PRIVATE")));
    await page.getByText("Schedule a follow-up review").click();
    await button("Set reminder");
    await page.getByText(/Review due\./).waitFor();
    await page.reload();
    await button("Evidence");
    assert.equal(await status(),"Needs review");
    await page.getByText(/Review due\./).waitFor();
    await page.getByText("Schedule a follow-up review").click();
    await button("Cancel reminder");
    await page.getByText("No reminder for this build.").waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await button("New release");
    await page.getByText("Tablet",{exact:true}).click();
    await page.fill("[name=product]","Only tablet");
    await page.fill("[name=version]","release-".repeat(12));
    await page.click("#create");
    await button("Evidence");
    for(let i=220;i<=228;i++)
      assert.match(await page.locator("#evidence-c"+i+" button").first().getAttribute("data-anchor"),/10-4/);
    await page.locator("#evidence-c220 summary").click();
    await page.locator("#evidence-c220 button").first().click();
    assert.match(await page.locator(".row.chosen").textContent(),/Store compatibility/);
    // Evidence links open the corresponding inline editor on a phone.
    const expanded = page.locator('.row button[aria-expanded="true"]');
    assert.match(await expanded.innerText(),/Store compatibility/);
    const editor = page.getByRole("textbox",{name:"Evidence",exact:true});
    await editor.fill("Reviewed on tablet");
    await expanded.click();
    assert.equal(await editor.isVisible(),false);
    await page.getByRole("button",{name:/^Store compatibility/}).first().click();
    assert.equal(await editor.inputValue(),"Reviewed on tablet");
    await button("Confirm check");
    assert.ok(await page.locator(".row.chosen input").isChecked());
    await page.setViewportSize({width:1280,height:800});
    await page.locator(".work > #detail button").waitFor();
    assert.equal(await editor.inputValue(),"Reviewed on tablet");
    await page.setViewportSize({width:320,height:680});
    await page.locator('.row button[aria-expanded="true"]').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(uploads,0);
    assert.deepEqual(errors,[]);
    console.log("Owner template, platform gaps, conflicts, wrong scope, reminder and local persistence passed.");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
