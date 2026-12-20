const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const origin="http://127.0.0.1:8000";
async function exercise(browser) {
  const page=await browser.newPage();
  const errors=[],network=[];
  page.setDefaultTimeout(5000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if (url.origin!==origin || url.pathname.includes("/scans")) {
      errors.push("Unexpected request "+url.origin);
      return route.abort();
    }
    network.push(url.pathname);
    return route.continue();
  });
  const click=name=>page.getByRole("button",{name,exact:true}).first().click();
  await page.goto(origin);
  await page.getByText("Website",{exact:true}).click();
  await page.fill("[name=product]","Private product");
  await page.fill("[name=version]","1.1");
  await page.fill("[name=url]","https://sample.example/");
  await page.click("#create");
  await click("Evidence");
  await page.waitForSelector("#evidence-c001");
  await page.locator(".file-review summary").first().focus();
  await page.keyboard.press("Enter");
  const count=network.length;
  const file=async (name,content)=>{
    await page.setInputFiles("[name=documentFile]",{name,mimeType:"text/plain",buffer:Buffer.from(content)});
    await click("Review locally");
  };
  const future=new Date(Date.now()+864000000).toISOString();
  await file("security.txt","Contact: mailto:never-export@sample.example\nExpires: "+future);
  await page.locator("#evidence-securitytxt[open] .Passed").waitFor();
  await page.selectOption("[name=documentType]","hackertxt");
  await page.selectOption("[name=observed]","blocked");
  await click("Review locally");
  await page.locator("#evidence-hackertxt[open]").getByText("Unavailable",{exact:true}).waitFor();
  await page.selectOption("[name=documentType]","sitemap");
  await file("map.xml",'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://sample.example/</loc></url><url><loc>https://other.example/</loc></url></urlset>');
  await page.waitForSelector("#evidence-c017 .Passed");
  assert.match(await page.locator("#evidence-c018").textContent(),/1 other origins/);
  const external='<!DOCTYPE root [<!ENTITY file SYSTEM "https://other.example/item">]><urlset>&file;</urlset>';
  await page.selectOption("[name=documentType]","sitemap");
  await file("unsafe.xml",external);
  await page.locator("#evidence-c016[open]").getByText("Unavailable",{exact:true}).waitFor();
  await page.getByText("Import an owner-run browser report",{exact:true}).click();
  page.on("dialog", d=>d.accept());
  const doc={format:"checklist-browser",version:1,build:"1.1",target:"https://sample.example/",time:Date.now(),
    rows:[{id:66,source:"lighthouse",values:[3000,1200,2100],limit:2500,profile:"mobile"}]};
  await page.setInputFiles("[name=report]",{name:"summary.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(doc))});
  await click("Import browser summary");
  await page.waitForSelector("#evidence-c066 .Passed");
  assert.match(await page.locator("#evidence-c066").textContent(),/median 2100/);
  const variants = await page.evaluate(()=>{
    const target=state.websiteUrl;
    const time=Date.now();
    const publicCheck={key:"c011",status:"warning",details:"Invalid structured data",label:"Schema"};
    state.websiteReport={checks:[publicCheck],build:"1.1",checked_at_unix:Math.floor(time/1000)};
    const row={key:"c011",status:"pass",details:"Valid sample",source:"Owner report",scope:"Desktop",
      method:"browser",profile:"desktop",target,time,build:"1.0"};
    state.localEvidence["c011:browser:desktop"]=row;
    const result=()=>releaseEvidence.results().find(r=>r.item.id==="c011");
    const stale=result();
    row.build="1.1";
    const conflict=result();
    state.websiteReport=null;
    state.websiteUrl+="?mode=test";
    const mismatch=result();
    state.websiteUrl=target;
    delete state.localEvidence["c011:browser:desktop"];
    return [stale.status,stale.stale,stale.alternatives.length,conflict.conflict,conflict.status,mismatch.measured];
  });
  assert.deepEqual(variants,["warning",false,1,true,"warning",false]);
  assert.equal(network.length,count);
  assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes("never-export")),false);
  for (const width of [390,768,1440]) {
    await page.setViewportSize({width,height:900});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow at "+width);
  }
  await page.reload();
  await click("Evidence");
  await page.locator("#evidence-securitytxt .Passed").waitFor();
  await page.evaluate(()=>{
    state.localEvidence.securitytxt.expiresAt=Date.now()-1;
    releaseEvidence.update();
  });
  assert.match(await page.locator("#evidence-securitytxt").textContent(),/expiry reached/);
  await page.fill("#evidence-search","securitytxt");
  assert.equal(await page.locator("#evidence-list details").count(),1);
  await page.locator("#evidence-securitytxt summary").click();
  await click("Review checklist row");
  await page.waitForSelector(".row.chosen");
  assert.equal(await page.locator(".row.chosen input").isChecked(),false);
  await click("Settings");
  await page.locator("summary").filter({hasText:"Release evidence settings"}).click();
  await page.fill('[name="support-website"]',"Chrome");
  await page.click("#create");
  await click("Evidence");
  await page.waitForSelector("#evidence-c091 .Passed");
  assert.deepEqual(errors,[]);
  console.log("Evidence forms, keyboard, three widths, no file upload, optional document states and checklist link passed");
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try {await exercise(browser);} finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
