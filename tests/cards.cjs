const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const cards=require("../readiness/cards.js");
const metrics={build:"PRIVATE",date:"2026-01-01",evidenced:2,total:10,manual:4,manualTotal:30,blockers:7,open:2};
assert.ok(!JSON.stringify(cards.format(metrics)).includes("PRIVATE"));
const card=cards.format(metrics,{counts:true,includeBuild:true,label:'<img src=x onerror="bad">]('});
assert.ok(!card.svg.includes("<img"));
assert.ok(!card.html.includes("<img"));
assert.ok(card.text.includes("7 blockers unresolved"));
const project={fields:{version:"1"},checks:{"0-1":true},platforms:["desktop"]};
const rows=[{id:"0-1",s:{i:0}}];
const result={item:{severity:"review",id:"c001"},measured:true,status:"pass"};
const score=cards.summary;
global.scopeChecks=require("../readiness/scope.js");
assert.deepEqual(score(project,rows,[result]),score(project,rows,[result,{item:{id:"securitytxt",severity:"info"},status:"pass",measured:true}]));
assert.equal(score(project,rows,[result]).manual,0);
assert.equal(score(project,rows,[{...result,stale:true}]).evidenced,0);
for(const status of ["fail","warning","not_applicable","pass"]) {
  const historical=score(project,rows,[{...result,stale:true,status,item:{id:"c037",severity:"blocker"}}]);
  assert.equal(historical.total,1);
  assert.equal(historical.open,0);
  assert.equal(historical.blockers,1);
  assert.deepEqual(historical.issues,[]);
}
const longScope={...project,platforms:["website"],websiteUrl:"https://sample.example/"+"a".repeat(1620),fields:{features:"b".repeat(440),version:"1"}};
assert.equal(cards.clean([score(longScope,rows,[result])]).length,1);
const snapshot=cards.clean([score(project,rows,[result])])[0];
assert.deepEqual(snapshot.passed,["c001"]);
for(const id of ["c162","c163","c164"]) {
  const item={id,severity:"review"};
  const field=score(project,rows,[{...result,item,status:"fail"}]);
  assert.equal(field.open,1);
  assert.deepEqual(field.issues,[]);
  assert.deepEqual(score(project,rows,[{...result,item}]).passed,[]);
  assert.deepEqual(cards.clean([{...snapshot,passed:[id]}])[0].passed,[]);
}
const lab=[66,67,68,70,71].map(n=>({...result,item:{id:"c0"+n,severity:"review"},
  finding:{method:"lighthouse",profile:"desktop"}}));
assert.ok(score(project,rows,lab).milestones.includes("Lab budgets met"));
lab[0].finding.profile="mobile";
assert.ok(!score(project,rows,lab).milestones.includes("Lab budgets met"));
async function exercise(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("dialog",d=>d.accept());
  const click=name=>page.getByRole("button",{name,exact:true}).first().click();
  await page.goto("http://127.0.0.1:8000");
  await page.getByText("Desktop",{exact:true}).click();
  await page.fill("[name=product]","DoNotShare");
  await page.fill("[name=version]","SecretVersion");
  await page.fill("[name=owner]","PrivateOwner");
  await page.click("#create");
  await click("Checklist");
  await page.locator(".row input").first().check();
  await click("Review card");
  const actual=await page.locator("#card-preview").innerHTML();
  assert.doesNotMatch(actual,/DoNotShare|SecretVersion|PrivateOwner/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click("Save review snapshot");
  await page.getByText("First review recorded",{exact:true}).waitFor();
  await click("Save review snapshot");
  assert.equal(await page.evaluate(()=>state.snapshots.length),1);
  await page.evaluate(()=>{
    state.snapshots[0].passed=["c089"];
    state.snapshots[0].build="previous";
    reviewCards.draw();
  });
  await page.getByText(/previous passes now needing attention c089/).waitFor();
  await page.fill("#card-label","Public Example");
  await page.check("#card-counts");
  await page.check("#card-social");
  await page.selectOption("#card-format","markdown");
  const md=await page.inputValue("#card-text");
  assert.match(md,/Public Example/);
  assert.doesNotMatch(md,/DoNotShare|SecretVersion|PrivateOwner/);
  for(const kind of ["SVG","PNG"]){
    const download=page.waitForEvent("download",{timeout:5000});
    await click("Save "+kind);
    const file=await download;
    const data=await fs.readFile(await file.path());
    if(kind==="PNG") {
      assert.equal(data.readUInt32BE(16),1200);
      assert.equal(data.readUInt32BE(20),630);
    } else {
      assert.doesNotMatch(data.toString(),/DoNotShare|SecretVersion|PrivateOwner/);
      assert.match(data.toString(),/Public Example/);
    }
    await file.delete();
  }
  await page.reload();
  await click("Review card");
  assert.equal(await page.inputValue("#card-label"),"");
  assert.equal(await page.isChecked("#card-counts"),false);
  assert.equal(await page.evaluate(()=>state.snapshots.length),1);
  assert.deepEqual(errors,[]);
  console.log("Cards, redaction, neutral scoring, build snapshots, Markdown and SVG/PNG downloads passed.");
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try {await exercise(browser);} finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
