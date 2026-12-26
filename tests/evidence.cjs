const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const origin="http://127.0.0.1:8000";
async function exercise(browser) {
  const page=await (await browser.newContext()).newPage();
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
  const field=await page.evaluate(()=>{
    const input=["mobile","desktop"].map((device,i)=>({key:"c163",profile:"website",segment:device+" 2026-01-01/2026-01-28",
      source:"Owner report",method:"owner",time:Date.now(),scope:device,details:"Test report",status:i?"pass":"fail"}));
    releaseEvidence.store([input[0]]);
    releaseEvidence.store([input[1]]);
    const combined=releaseEvidence.results().find(r=>r.item.id==="c163");
    return [combined.status,combined.conflict,combined.alternatives.length];
  });
  assert.deepEqual(field,["warning",true,1]);
  const doc={format:"checklist-browser",version:1,build:"1.1",target:"https://sample.example/",time:Date.now(),
    rows:[{id:59,source:"browser",profile:"mobile",samples:2,issues:0,unknown:0},{id:66,source:"lighthouse",values:[3000,1200,2100],limit:2500,profile:"mobile"}]};
  await page.setInputFiles("[name=report]",{name:"summary.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(doc))});
  await click("Import browser summary");
  await page.waitForSelector("#evidence-c066 .Passed");
  assert.match(await page.locator("#evidence-c066").textContent(),/median 2100/);
  assert.match(await page.locator("#evidence-c059").textContent(),/Rendered markup measured.*mobile Passed/);
  for(const samples of [1,0]){
    const summary={...doc,time:Date.now(),rows:[{id:60,source:"browser",profile:"tablet",samples,issues:samples,unknown:0,absent:!samples}]};
    await page.setInputFiles("[name=report]",{name:"summary.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(summary))});
    await click("Import browser summary");
    await page.waitForFunction(status=>state.localEvidence["c060:browser:tablet"]?.status===status,samples?"fail":"not_applicable");
  }
  assert.equal(await page.evaluate(()=>reviewCards.summary(state,rows(),releaseEvidence.results().filter(r=>r.item.id==="c060")).total),1);
  assert.equal(await page.evaluate(()=>{
    state.localEvidence["c060:browser:desktop"]={...state.localEvidence["c060:browser:tablet"],profile:"desktop",status:"fail"};
    const row=releaseEvidence.results().find(r=>r.item.id==="c060");
    delete state.localEvidence["c060:browser:desktop"];
    return row.status;
  }),"fail");
  await page.evaluate(()=>delete state.localEvidence["c060:browser:tablet"]);
  const source=page.getByText("Review original HTML locally",{exact:true});
  await source.click();
  const form=page.locator("form:has([name=markup])");
  await form.locator("textarea").fill('<html><head><link rel="canonical" href="/"><meta property="og:title" content="never-export &lt;img&gt;"></head><body><img src="https://other.example/x"><script>throw Error("unexpected execution")</script><a href="#missing">link</a></body></html>');
  await form.locator("input").check();
  await click("Check source locally");
  await page.waitForSelector("#evidence-c001 .Passed");
  assert.match(await page.locator("#evidence-c023").textContent(),/1 unresolved/);
  assert.match(await page.locator(".file-review pre").textContent(),/never-export <img>/);
  const issues='<main><h1>Page not found</h1><p>{{ account.title }}</p>'+
    '<img alt="photo.jpeg"><button></button><input id="q"><table><tr><td>1</td></tr></table>'+
    '<video></video><a aria-describedby="gone" href="#">Read</a></main>';
  await form.locator("textarea").fill(issues);
  await form.locator("input").check();
  await click("Check source locally");
  for(const id of ["030","034","050","051","055","059","060","061"]) {
    assert.equal(await page.locator("#evidence-c"+id+" summary strong").textContent(),"Needs review",id);
  }
  const repaired='<main><h1>Notes</h1><a href="#missing">link</a><img alt=""><button>Save</button><label for="q">Note</label>'+
    '<input id="q"><table><tr><th>Pin</th></tr><tr><td>1</td></tr></table>'+
    '<video><track kind="captions" src="https://other.example/captions"></video></main>';
  await form.locator("textarea").fill(repaired);
  await form.locator("input").check();
  await click("Check source locally");
  for(const id of ["030","034","050","051","055","059","060","061"]) {
    assert.equal(await page.locator("#evidence-c"+id+" summary strong").textContent(),"Manual",id);
  }
  await source.click();
  await page.waitForFunction(()=>!document.querySelector(".file-review pre").textContent);
  assert.deepEqual(await page.evaluate(()=>["/","/other","https://other.example/"].map(base=>
    originalSource.analyze('<base href="'+base+'"><p id="a">A</p><a href="#a">A</a>',state.websiteUrl,"public").records.find(r=>r.key==="c023").status
  )),["pass","manual","manual"]);
  const mixed=await page.evaluate(()=>{
    const counts=()=>reviewCards.summary(state,rows(),releaseEvidence.results());
    const before=counts();
    for(const id of ["c011","c023"]) {
      state.localEvidence[id+":browser:desktop"]={...state.localEvidence[id],method:"browser",profile:"desktop",status:"pass"};
    }
    state.localEvidence.c023.status="not_applicable";
    const after=counts();
    for(const id of ["c011","c023"]) delete state.localEvidence[id+":browser:desktop"];
    state.localEvidence.c023.status="warning";
    return [after.total-before.total,after.evidenced-before.evidenced];
  });
  assert.deepEqual(mixed,[0,1]);
  const variants = await page.evaluate(()=>{
    const target=state.websiteUrl;
    const time=Date.now();
    const publicCheck={key:"c011",status:"warning",details:"Invalid structured data",label:"Schema"};
    state.websiteReport={binding:scopeChecks.confirmationScope(state),checks:[publicCheck],build:"1.1",checked_at_unix:Math.floor(time/1000)};
    const row={binding:scopeChecks.confirmationScope(state),key:"c011",status:"pass",details:"Valid sample",source:"Owner report",scope:"Desktop",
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
  assert.deepEqual(variants,["warning",false,2,true,"warning",false]);
  const signals=await page.evaluate(()=>{
    const binding=scopeChecks.confirmationScope(state);
    const issue={key:"c051",label:"Labels",details:"Source hint",status:"manual"};
    state.websiteReport={binding,checks:[issue],build:"1.1",checked_at_unix:Math.floor(Date.now()/1000)};
    state.localEvidence["c051:axe:desktop"]={binding,key:"c051",details:"Axe",scope:"Desktop",status:"pass",
      profile:"desktop",source:"Owner report",method:"axe",time:Date.now(),build:"1.1",target:state.websiteUrl};
    const row=()=>releaseEvidence.results().find(r=>r.item.id==="c051");
    const clean=row().status;
    issue.status="warning";
    const conflict=row();
    delete state.localEvidence["c051:axe:desktop"];
    state.websiteReport=null;
    return [clean,conflict.status,conflict.conflict];
  });
  assert.deepEqual(signals,["pass","warning",true]);
  const shell=await page.evaluate(()=>{
    const ids=["c050","c055"];
    state.websiteReport={binding:scopeChecks.confirmationScope(state),build:"1.1",checked_at_unix:Math.floor(Date.now()/1000),
      checks:ids.map(key=>({key,label:key,details:"Empty shell",status:"not_applicable"}))};
    const subset=releaseEvidence.results().filter(row=>ids.includes(row.item.id));
    state.websiteReport=null;
    return reviewCards.summary(state,rows(),subset).total;
  });
  assert.equal(shell,2);
  const credit=await page.evaluate(()=>{
    const binding=scopeChecks.confirmationScope(state);
    state.websiteReport={binding,checks:[{key:"c059",label:"Image",details:"Source hint",status:"manual"}],
      build:"1.1",checked_at_unix:Math.floor(Date.now()/1000)};
    state.localEvidence["c059:owner:website"]={binding,key:"c059",details:"Owner measurement",scope:"Website",
      status:"pass",profile:"website",source:"Owner report",method:"owner",time:Date.now(),build:"1.1",target:state.websiteUrl};
    const row=releaseEvidence.results().find(r=>r.item.id==="c059");
    const counted=reviewCards.summary(state,rows(),[row]).evidenced;
    delete state.localEvidence["c059:owner:website"];
    state.websiteReport=null;
    return [row.status,row.measured,counted,row.alternatives.length];
  });
  assert.deepEqual(credit,["pass",true,1,3]);
  const fragmentStatus=await page.evaluate(()=>{
    const saved=state.localEvidence.c023;
    const record=originalSource.analyze('<p id="ok">Link</p><a href="#ok">A</a><a href="/other#missing">B</a>',
      state.websiteUrl,"public").records.find(r=>r.key==="c023");
    state.localEvidence.c023={...saved,...record};
    state.localEvidence["c023:browser:matrix"]={...saved,profile:"matrix",method:"browser",status:"pass",source:"Owner report"};
    const status=releaseEvidence.results().find(r=>r.item.id==="c023").status;
    state.localEvidence.c023=saved;
    delete state.localEvidence["c023:browser:matrix"];
    return status;
  });
  assert.equal(fragmentStatus,"manual");
  assert.deepEqual(await page.evaluate(()=>originalSource.analyze(
    '<pre><code><span>{{ draft }}</span></code></pre><a id="ok" href="#ok">Jump</a><map name="m"><area href="#absent"></map>',
    state.websiteUrl,"public").records.filter(r=>["c023","c034"].includes(r.key)).map(r=>r.status)),["warning","manual"]);
  assert.deepEqual(await page.evaluate(()=>[
    '<label for="">Name</label><input>','<label><input></label>',
    '<label for="other">Name<input></label>','<label>Name<input></label>',
    '<label for="field">Name</label><input id="field">','<label><select><option>Choice</option></select></label>'
  ].map(html=>originalSource.analyze(html,state.websiteUrl,"public").records.find(r=>r.key==="c051").status)),
    ["warning","warning","warning","manual","manual","warning"]);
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
  assert.equal(await page.locator("#evidence-securitytxt summary strong").textContent(),"Historical");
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
  const prior=await page.evaluate(()=>reviewCards.summary(state,rows(),releaseEvidence.results()).total);
  await click("Settings");
  await page.getByText("Optional features").click();
  await page.selectOption("[name=exclude-localization]","yes");
  await page.click("#create");
  await click("Evidence");
  assert.equal(await page.locator("#evidence-c020").count(),0);
  assert.equal(await page.evaluate(()=>reviewCards.summary(state,rows(),releaseEvidence.results()).total),prior-3);
  assert.equal(await page.locator("#evidence-c066 summary strong").textContent(),"Historical");
  await source.click();
  await form.locator("textarea").fill("previous release");
  await page.setInputFiles("[name=documentFile]",{name:"security.txt",mimeType:"text/plain",buffer:Buffer.from("previous")});
  const other=await page.context().newPage();
  await other.goto(origin);
  await other.getByRole("button",{name:"Settings",exact:true}).first().click();
  await other.fill("[name=version]","2.0");
  await other.click("#create");
  await page.waitForFunction(()=>state.fields.version==="2.0");
  assert.equal(await form.locator("textarea").inputValue(),"");
  assert.equal(await page.locator("[name=documentFile]").inputValue(),"");
  await click("Overview");
  await click("Release date");
  await page.waitForSelector("#evidence-c089[open]");
  await click("Settings");
  await page.getByText("Optional features").click();
  await page.selectOption("[name=exclude-localization]","");
  await other.getByRole("button",{name:"Settings",exact:true}).first().click();
  await other.fill("[name=owner]","Updated");
  await other.click("#create");
  await page.waitForFunction(()=>state.fields.owner==="Updated");
  assert.equal(await page.inputValue("[name=exclude-localization]"),"");
  await other.close();
  assert.deepEqual(errors,[]);
  console.log("Evidence forms, keyboard, three widths, no file upload, optional document states and checklist link passed");
}
(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try {await exercise(browser);} finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
