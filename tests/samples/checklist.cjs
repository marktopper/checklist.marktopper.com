// End-to-end against the loopback Checklist UI. Never import fixture evidence
// into an existing workspace. Each sample gets a disposable Guest profile.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const {chromium}=require("playwright-core");
const {runWeb}=require("./web.cjs");
const {origin}=require("./notebook.cjs");
const {nativeReport}=require("../../tools/native-report.cjs");
const owner=require("../../readiness/owner.js");

async function workspace(browser,platforms,{windowsOnly=false}={}) {
  const local="http://127.0.0.1:8000";
  const page=await browser.newPage({serviceWorkers:"block"});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("dialog",async d=>{
    if(d.type()==="confirm" && d.message().startsWith("Import ")) await d.accept();
    else {errors.push("Unexpected dialog");await d.dismiss();}
  });
  await page.route("**/*",route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==local || url.pathname.includes("/scans") || (req.method()!=="GET" && !url.pathname.endsWith("/session"))) {
      errors.push("Unexpected request");return route.abort();
    }
    return route.continue();
  });
  const click=name=>page.getByRole("button",{name,exact:true}).first().click();
  await page.goto(local);
  for(const name of platforms) {
    const input=page.locator('input[name=platform][value="'+name.toLowerCase()+'"]');
    await input.locator("..").click();
    assert.ok(await input.isChecked(),name);
  }
  await page.fill("[name=product]","Pocket local sample");
  await page.fill("[name=version]","1.1");
  if(platforms.includes("Website"))await page.fill("[name=url]",origin);
  await page.click("#create");
  if(windowsOnly) {
    await click("Settings");
    await page.getByText("Device and desktop systems",{exact:true}).click();
    for(const system of ["macos","linux"])
      await page.selectOption("[name=exclude-desktop-"+system+"]","yes");
    await page.click("#create");
  }
  await click("Evidence");
  await page.getByText("Import CI, build and monitoring evidence").click();
  const waiting=page.waitForEvent("download");
  await click("Download owner template");
  const download=await waiting;
  const template=JSON.parse(await fs.readFile(await download.path(),"utf8"));
  await download.delete();
  assert.equal(template.build,"1.1");
  template.scopeConfirmed=true;
  if(platforms.includes("Website"))await page.getByText("Import an owner-run browser report").click();
  async function submit(doc) {
    const isOwner=doc.format==="checklist-owner";
    await page.setInputFiles(isOwner?"[name=ownerSummary]":"[name=report]",
      {name:"summary.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(doc))});
    await page.evaluate(()=>document.querySelector("#notice").textContent="");
    await click(isOwner?"Import owner summary":"Import browser summary");
    await page.waitForFunction(()=>document.querySelector("#notice").textContent);
    assert.match(await page.locator("#notice").textContent(),/Saved the local summary/);
  }
  async function check(id,expected,details) {
    const item=page.locator("#evidence-"+id);
    assert.equal(await item.locator("summary strong").textContent(),expected,id);
    if(details)assert.match(await item.textContent(),details);
  }
  async function finish(){
    assert.deepEqual(errors,[]);
    const stats=await page.locator("#evidence-count").innerText();
    console.log("Guest import",platforms.join(", "),stats);
    await page.context().close();
  }
  return {template,submit,check,finish};
}

async function website(browser) {
  const {template,submit,check,finish}=await workspace(browser,["Website"]);
  const runs=await runWeb(browser,template);
  for(const [index,run] of runs.entries()){
    await submit(run.browserSummary);
    await submit(run.summary);
    if(index===2 || index===5)for(const id of ["c023","c026","c037","c039","c051","c064","c111","c120"])
      await check(id,index===2?"Failed":"Passed");
  }
  await finish();
}

async function apple(browser) {
  const {runMac}=require("./mac.cjs");
  const {runApple}=require("./apple.cjs");
  const {template,submit,check,finish}=await workspace(browser,["iOS","Tablet","Desktop"]);
  const mac=runMac();
  const {phone,tablet}=await runApple();
  const {before,after}=tablet;
  const tests=[
    ["desktop","macos","physical",{
      c207:{installedArchitectures:["arm64"],launchedArchitectures:["arm64"]},c215:{}
    },{
      c207:{installedArchitectures:null,launchedArchitectures:[mac.restored.arch]},
      c215:{reopened:null,offscreenWindows:mac.restored.visible?0:1,restoredWindows:Number(mac.restored.restored)}
    }],
    ["ios","ios","emulated",{c187:{testedInsets:["top","bottom"]}},{
      c187:{testedInsets:["top","bottom"].filter(key=>phone.before[key]>0),obscuredControls:phone.before.obscured}
    }],
    ["tablet","ipados","emulated",{
      c195:{selectionBeforeAfter:before.selected,enteredTextBeforeAfter:before.draft},
      c196:{formBeforeAfter:before.draft,scrollDeltaPx:2}
    },{
      c195:{resized:before.width!==after.width,selectionBeforeAfter:after.selected,enteredTextBeforeAfter:after.draft},
      c196:{rotated:before.width===after.height && before.height===after.width,formBeforeAfter:after.draft,
        scrollDeltaPx:Math.abs(before.scroll-after.scroll)}
    }]
  ];
  const {scope,build}=template;
  const plan={format:"checklist-native-plan",version:1,scope,build,targets:[]};
  const receipts={format:"checklist-native-results",version:1,scope,build,runs:[]};
  for(const [profile,system,environment,policy,observed] of tests){
    const target={name:"Pocket-"+system,profile,system,environment};
    plan.targets.push({...target,policy});
    receipts.runs.push({...target,observed,time:Date.now(),build});
  }
  const doc=nativeReport(template,plan,receipts);
  assert.equal(doc.rows.length,5);
  for(const row of doc.rows) {
    if(row.profile==="desktop") {
      assert.equal(row.outcomes[0],"unknown");
      assert.ok(row.outcomes.slice(1).every(v=>v==="met"),row.id);
    } else assert.ok(row.outcomes.every(v=>v==="met"),row.id);
  }
  const macOnly={...doc,rows:doc.rows.filter(row=>row.profile==="desktop")};
  assert.deepEqual(owner.verify(macOnly,scope,build,["desktop"]).map(r=>r.status),["manual","manual"]);
  await submit(doc);
  for(const id of ["c187","c195","c196"])await check(id,"Manual",/Emulation only/);
  for(const id of ["c207","c215"])await check(id,"Manual",/macos physical/);
  await finish();
}
async function platforms(browser,devices,packages) {
  const {template,submit,check,finish}=await workspace(browser,["Android","Tablet","Desktop"]);
  const {scope,build}=template;
  for(const variant of ["broken","repaired"]) {
    const broken=variant==="broken";
    const samples=[...devices[variant],...packages[variant]];
    const targets=samples.map(({observed,time,...target})=>target);
    const runs=samples.map(({policy,...run})=>({...run,build}));
    const plan={format:"checklist-native-plan",version:1,scope,build,targets};
    const receipt={format:"checklist-native-results",version:1,scope,build,runs};
    const doc=nativeReport(template,plan,receipt);
    assert.deepEqual(doc.rows.map(r=>r.id).sort(),["c181","c195","c196","c206"]);
    const expected={
      c181:["met","met","missed"],c195:["met","missed","missed"],
      c196:["met","missed","missed"],c206:["met","met","missed","met"]
    };
    for(const row of doc.rows)
      assert.deepEqual(row.outcomes,broken?expected[row.id]:expected[row.id].map(()=>"met"),row.id);
    await submit(doc);
    for(const id of ["c181","c195","c196"])await check(id,broken?"Failed":"Manual",/Emulation only/);
    await check("c206",broken?"Failed":"Passed",/linux artifact/);
  }
  await finish();
}

async function windows(browser,path) {
  const {verify}=require("./windows/check.cjs");
  const runs=JSON.parse(await fs.readFile(path,"utf8"));
  const {template,submit,check,finish}=await workspace(browser,["Desktop"],{windowsOnly:true});
  assert.deepEqual(template.observations.filter(r=>r.id==="c209").map(r=>r.system),["windows"]);
  for(const [index,doc] of verify(template,runs).entries()) {
    await submit(doc);
    for(const id of ["c207","c208","c212"])await check(id,"Passed",/windows vm/);
    await check("c209",index?"Passed":"Failed",/windows vm/);
    await check("c204","Manual");
  }
  await finish();
}

(async()=>{
  const {android,linux}=require("./platforms.cjs");
  const matrix=process.argv.includes("--platforms")?[android(),linux()]:null;
  const browser=await chromium.launch({channel:"chrome"});
  try {
    if(matrix)await platforms(browser,...matrix);
    const windowsIndex=process.argv.indexOf("--windows");
    if(windowsIndex!==-1)await windows(browser,process.argv[windowsIndex+1]);
    if(!matrix && windowsIndex===-1)await website(browser);
    if(process.argv.includes("--apple"))await apple(browser);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
