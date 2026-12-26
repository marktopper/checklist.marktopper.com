// Offline responses in an isolated profile. No destination is contacted.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const origin = "http://127.0.0.1:8000";
async function exercise(browser) {
  const page = await browser.newPage({ viewport: {width: 390, height: 844} });
  page.setDefaultTimeout(5000);
  const errors = [], events = [], dialogs = [];
  const url = "https://sample.example/about";
  const checks = Array.from({length: 41}, (_,i) => ({
    key: "test" + i, status: "pass", label: "Fixture " + i, details: "Test response"
  }));
  checks[0].status = "warning";
  let pendingSubmission,submissionSeen,cancellationFailed;
  const submitted=new Promise(resolve=>{submissionSeen=resolve;});
  const waitSubmission=new Promise(resolve=>{pendingSubmission=resolve;});
  const rejected=new Promise(resolve=>{cancellationFailed=resolve;});
  let oldServer = true;
  let id = 0, allow = false, releaseReply, delayedReady;
  const delayed = new Promise((resolve) => { releaseReply = resolve; });
  const replyWaiting = new Promise((resolve) => { delayedReady = resolve; });
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", async d => {
    dialogs.push(d.message());
    if (allow) await d.accept();
    else await d.dismiss();
  });
  await page.route("**/*", async r => {
    const req = r.request(), route = new URL(req.url());
    if (route.origin !== origin) {
      errors.push("external " + route.origin);
      return r.abort();
    }
    if (oldServer && route.pathname === "/api/v1/health")
      return r.fulfill({json: {service:"release-checklist-api"}});
    if (route.pathname !== "/api/v2/scans" && !route.pathname.startsWith("/api/v1/scans")) return r.continue();
    events.push(req.method());
    if (req.method() === "POST") {
      assert.equal(route.pathname, "/api/v2/scans");
      assert.deepEqual(req.postDataJSON(), {url, public_read: true});
      if (id===5) {submissionSeen();await waitSubmission;}
      return r.fulfill({status: 202, json: {id: "job" + ++id, token: "private"}});
    }
    assert.equal(req.headers().authorization, "Bearer private");
    const results = {version: 2, checked_at_unix: Math.floor(Date.now()/1000),
      requested_url: url, final_url: url, stage: "html", checks, requests: ["robots","page"]};
    if (id===6 && req.method()==="DELETE") {
      cancellationFailed();
      return r.fulfill({status:503,json:{}});
    }
    if (id===6) return r.fulfill({json:{id:"job6",results,status:"running"}});
    if (id === 5) { delayedReady(); await delayed; }
    if (id === 4) results.checks = [{key:"source", status:"unavailable", label:"Original HTML", details:"Truncated"}];
    const status = req.method() === "DELETE" ? "cancelled" : id === 1 ? "running" : "completed";
    return r.fulfill({json: {id: "job" + id, results, status}});
  });
  const click = name => page.getByRole("button", {name,exact:true}).first().click();
  await page.goto(origin);
  await page.getByText("Website", {exact:true}).click();
  await page.fill("[name=product]", "Private build");
  await page.fill("[name=url]",url+"?sensitive=1#fragment");
  await page.click("#create");
  await page.getByText(/without credentials, custom ports/).waitFor();
  assert.ok(!(await page.evaluate(()=>JSON.stringify(localStorage))).includes("sensitive=1"));
  const old=await page.evaluate(()=>normalizeProjectData({platforms:["website"],fields:{version:"1"},checks:{"7-1":true,"1-1":true},websiteUrl:"https://site.example/?private=1#fragment"}));
  assert.equal(old.websiteUrl,"https://site.example/");
  assert.deepEqual(old.checks,{"1-1":true});
  assert.equal(old.fields["target-redacted"],"yes");
  await page.fill("[name=url]", url);
  await page.fill("[name=version]", "1.0");
  await page.click("#create");
  await page.waitForSelector(".scan");
  assert.deepEqual(events, []);
  await page.fill("[name=targetUrl]",url+"?secret=1");
  await click("Run scan");
  assert.deepEqual(dialogs, []);
  await page.fill("[name=targetUrl]",url);
  await click("Run scan");
  assert.ok(dialogs[0].includes("/robots.txt") && dialogs[0].includes(url));
  assert.deepEqual(events, []);
  allow = true;
  await click("Run scan");
  await page.getByText(/unavailable on this server version/).waitFor();
  assert.deepEqual(events, []);
  oldServer = false;
  await click("Retry");
  await page.getByText("Fixture 40",{exact:false}).first().waitFor();
  await click("Cancel scan");
  await page.getByText(/Partial results only/).waitFor();
  assert.ok(events.includes("DELETE"));
  await click("Retry");
  await page.getByText("Scan report",{exact:true}).waitFor();
  assert.equal(await page.locator("details:not(.comparison)").count(),41);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await click("Run scan");
  assert.equal(events.filter(x=>x==="POST").length,2);
  await page.reload();
  await click("Live scan");
  assert.equal(await page.locator("details:not(.comparison)").count(),41);
  const compatibility = await page.evaluate(() => {
    const data = normalizeProjectData(state);
    data.websiteReport.checks[0].status = "not_detected";
    const out = compatibleExport(data);
    const fresh = normalizeProjectData(out);
    delete out.websiteReportV2;
    return [out.websiteReport.checks.length, out.websiteReport.checks[0].status,
      fresh.websiteReport.checks.length, fresh.websiteReport.checks[0].status,
      normalizeProjectData(out).websiteReport.checks.length];
  });
  assert.deepEqual(compatibility,[30,"manual",41,"not_detected",30]);
  await page.evaluate(() => { state.fields.version = "2.0"; go(2); });
  await page.getByText(/Historical evidence/).waitFor();
  await click("Run scan");
  await page.waitForFunction(() => state.websiteReport?.build === "2.0");
  assert.equal(events.filter(x=>x==="POST").length, 3);
  await page.evaluate(() => { state.fields.version = "3.0"; });
  await click("Run scan");
  await page.getByText(/The original HTML was unavailable/).waitFor();
  await page.reload();
  await click("Live scan");
  await page.getByText(/The original HTML was unavailable/).waitFor();
  await click("Overview");
  await page.getByText(/Previous scan · Fixture 0/).waitFor();
  const result = await page.evaluate(() => {
    const backup = normalizeProjectData(state);
    return [backup.websiteAttempt.partial, backup.websiteAttempt.build, backup.websiteReport.build,
      normalizeProjectData({...state,websiteUrl:"https://another.example/"}).websiteAttempt];
  });
  assert.deepEqual(result,[true,"3.0","2.0",null]);
  await page.context().setOffline(true);
  await click("Run scan");
  await page.getByText(/Partial results only/).waitFor();
  await click("Overview");
  await page.getByText(/Last attempt incomplete/).waitFor();
  await page.getByText(/Previous scan · Fixture 0/).waitFor();
  assert.equal(await page.getByText("No automated warnings.").count(),0);
  await page.context().setOffline(false);
  await page.reload();
  await click("Live scan");
  await page.getByText(/Previous partial scan/).waitFor();
  assert.equal(await page.evaluate(() => normalizeProjectData(state).websiteAttempt.previous.checks[0].key), "source");
  await click("Run scan");
  await replyWaiting;
  await click("New release");
  await page.getByText("Desktop", {exact:true}).click();
  await page.fill("[name=product]", "Isolated project");
  await page.click("#create");
  releaseReply();
  await page.waitForFunction(() => polling.size === 0);
  assert.equal(await page.evaluate(() => !!state.websiteReport || !!state.websiteAttempt),false);
  await page.evaluate(() => activate(projects[0]));
  await page.waitForFunction(() => !state.websiteScan);
  assert.equal(await page.evaluate(() => state.websiteReport.build),"3.0");
  assert.deepEqual(await page.evaluate(() => {
    const next = normalizeProjectData(state).websiteReport;
    const small = {...next,checks:next.checks.slice(0,20)};
    return [next.previous.build, next.previousPartial.build, !!compatibleExport({websiteReport:small}).websiteReportV2];
  }),["2.0","3.0",false]);
  await page.evaluate(() => {
    state.websiteScan = {id: "detached", targetUrl: state.websiteUrl, token:"sample", startedAt:Date.now()};
    runs.set(project.id, {error:"Offline", log:[]});
    go(2);
  });
  await click("Stop tracking locally");
  assert.equal(await page.evaluate(() => state.websiteScan),null);
  await page.getByText(/Server cancellation was not confirmed/).waitFor();
  await page.evaluate(()=>{state.fields.version="4.0";});
  await click("Run scan");
  await submitted;
  await click("Cancel scan");
  pendingSubmission();
  await rejected;
  await page.reload();
  await click("Live scan");
  await page.getByText("Fixture 40",{exact:false}).first().waitFor();
  assert.equal(await page.evaluate(()=>state.websiteScan?.id),"job6");
  assert.deepEqual(await page.evaluate(()=>{
    const job=state.websiteScan, data=runs.get(project.id);
    job.binding=scopeChecks.confirmationScope(state);
    job.build=state.fields.version;
    data.checks=[{key:"c001",label:"Preferred address",status:"pass",details:"Observed"}];
    const measured=checked_at_unix=>{
      data.latest={checked_at_unix};
      return releaseEvidence.results().find(r=>r.item.id==="c001").measured;
    };
    const now=Math.floor(Date.now()/1000);
    return [measured(now),measured(now-90000),measured(null),measured(now+90000)];
  }),[true,false,false,false]);
  const measurements = await page.evaluate(() => {
    const old = {key:"alt", label:"Image alternatives", status:"warning", details:"One missing"};
    const changed = {...old,details:"Six missing"};
    const baseline = {checks:[old]};
    state.websiteScan = null;
    const issues = Array.from({length:256},(_,i)=>({...changed,key:"test-"+i}));
    state.websiteAttempt = {checks:issues,partial:true};
    state.websiteReport = {checks:issues};
    const output=overview();
    return [comparison({checks:[changed],previous:baseline}), (output.match(/Image alternatives/g)||[]).length,retainedFindings().length];
  });
  assert.match(measurements[0],/One missing.*Six missing/);
  assert.equal(measurements[1],256);
  assert.equal(measurements[2],256);
  await click("New release");
  allow = false;
  const before = await page.evaluate(()=>projects.map(p=>p.id));
  const posts = events.filter(e=>e==="POST").length;
  const address = page.getByRole("textbox",{name:"Website URL",exact:true});
  const prompts = dialogs.length;
  await address.fill(url+"?private=1");
  await click("Scan website");
  assert.equal(dialogs.length,prompts);
  await address.fill(url.slice(8));
  await address.press("Enter");
  assert.ok(dialogs.at(-1).includes(url));
  assert.deepEqual(await page.evaluate(()=>projects.map(p=>p.id)),before);
  assert.equal(events.filter(e=>e==="POST").length,posts);
  allow = true;
  await click("Scan website");
  await page.waitForFunction(()=>project.name==="sample.example" && state.websiteReport?.checks.length===41);
  assert.equal(events.filter(e=>e==="POST").length,posts+1);
  assert.deepEqual(await page.evaluate(()=>state.platforms),["website"]);
  assert.ok(await page.evaluate(()=>!staleReport(state.websiteReport)));
  await page.reload();
  await page.waitForSelector(".scan");
  assert.equal(await page.inputValue("[name=targetUrl]"),url);
  assert.deepEqual(await page.evaluate(()=>projects.slice(0,-1).map(p=>p.id)),before);
  await click("Live scan");
  assert.match(await page.locator(".scan-grade").innerText(),/40 of 41/);
  await page.evaluate(()=>{
    const r=state.websiteReport;
    r.checks=[
      {key:"description",status:"warning",label:"Description",details:"Write a summary"},
      {key:"alt",status:"warning",label:"Images",details:"Review alternatives"},
      {key:"http_status",status:"warning",label:"Page response",details:"Check the route"},
      {key:"manual",status:"manual",label:"Manual",details:"Private"},
      {key:"missing",status:"unavailable",label:"Missing",details:"Private"},
      {key:"https",status:"pass",label:"HTTPS",details:"Private"}
    ];
    render();
  });
  assert.deepEqual(await page.locator(".scan-summary li b").allTextContents(),["Page response","Images","Description"]);
  await page.locator(".scan-summary li button").first().click();
  assert.match(await page.locator("#findings details[open]").innerText(),/Check the route/);
  await click("Share score");
  for(const format of ["text","html","markdown"]){
    await page.selectOption("#card-format",format);
    const text=await page.inputValue("#card-text");
    assert.match(text,/25% · 1\/4 passed/);
    assert.match(text,/2 excluded/);
    assert.doesNotMatch(text,/Private|sample.example|Check the route/);
  }
  assert.match(await page.locator("#card-preview").textContent(),/25%/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>{state.websiteReport.checked_at_unix-=90000;reviewCards.draw()});
  assert.equal(await page.inputValue("#card-text"),"");
  await click("Live scan");
  assert.equal(await page.locator(".scan-summary").count(),0);
  assert.deepEqual(errors, []);
  console.log("Guest scan, 41 streamed checks, cancellation, retry, cache and reload passed");
}
(async () => {
  const browser = await chromium.launch({channel: "chrome", headless: true});
  try { await exercise(browser); } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode = 1; });
