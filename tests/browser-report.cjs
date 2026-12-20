const assert=require("node:assert/strict");
const {criteria,metrics,verify}=require("../readiness/browser-report.js");
const project={websiteUrl:"https://sample.example/",platforms:["website"],fields:{version:"1.2"}};
const doc={format:"checklist-browser",version:1,build:"1.2",target:project.websiteUrl,time:Date.now()};
const run=(row,options={})=>verify({...doc,rows:[row],...options},project)[0];
const base={source:"browser",samples:3,issues:0,unknown:0};
for (const key of Object.keys(criteria)) {
  const r={...base,id:+key};
  assert.equal(run(r).status,"pass");
  assert.notEqual(run({...r,issues:1}).status,"pass");
  assert.equal(run({...r,unknown:1}).status,"manual");
  assert.equal(run({...r,samples:0}).status,"unavailable");
  assert.throws(()=>run({...r,samples:1,issues:2}));
}
for (const key of Object.keys(metrics)) {
  const r={id:+key,source:"lighthouse",profile:"mobile",values:[100,300,200],limit:200};
  assert.equal(run(r).status,"pass");
  assert.equal(run({...r,limit:199}).status,"fail");
  assert.throws(()=>run({...r,values:[null]}));
  if(+key<70) assert.equal(run({...r,values:[1]}).status,"manual");
}
const row={...base,id:37};
for (const o of [{rows:[row,row]},{target:"https://other.example/"},{time:Date.now()+3600000},{build:"other"},{version:2}])
  assert.throws(()=>run(row,o));
console.log("53 browser summary criteria passed count, budget, ambiguity and rejection fixtures.");
const {aggregate}=require("../tools/browser-report.cjs");
const cfg={...doc,scopeConfirmed:true,axe:"axe",lighthouse:["a","b","c"],budgets:{66:2500,71:4}};
const fake=name=>name==="axe" ? {url:doc.target,timestamp:"2020-01-01T00:00:00Z",
  violations:[{id:"color-contrast",nodes:[{html:"PRIVATE"}]}],passes:[],incomplete:[{id:"color-contrast",nodes:[{}]}]} :
  {requestedUrl:doc.target,finalDisplayedUrl:doc.target,configSettings:{formFactor:"mobile"},
    fetchTime:new Date(doc.time - (name.charCodeAt(0)-96)*1000).toISOString(),
    audits:{"largest-contentful-paint":{numericValue:name==="a"?4000:2000},
      "network-requests":{details:{items:[{url:"PRIVATE"}]}}}};
const converted=aggregate(cfg,fake);
const mixed=aggregate(cfg,name=>name==="axe"?{...fake(name),violations:[{id:"aria-input-field-name",nodes:[{}]}],passes:[{id:"button-name",nodes:[{}]}]}:fake(name));
assert.equal(verify(mixed,project).find(r=>r.key==="c050").status,"fail");
assert.ok(!JSON.stringify(converted).includes("PRIVATE"));
assert.equal(verify(converted,project).find(r=>r.key==="c052").status,"fail");
assert.equal(verify(converted,project).find(r=>r.key==="c066").status,"pass");
assert.throws(()=>aggregate({...cfg,lighthouse:["a","a","a"]},fake));
assert.throws(()=>aggregate({...cfg,scopeConfirmed:false},fake));
assert.throws(()=>aggregate({...cfg,target:"https://another.example/"},fake));

assert.equal(verify(converted,project).find(r=>r.key==="c052").time, Date.parse("2020-01-01T00:00:00Z"));
assert.equal(verify(converted,project).find(r=>r.key==="c066").time, doc.time-3000);
assert.throws(()=>aggregate({...cfg,build:{}},fake));
assert.throws(()=>aggregate(cfg,name=>({...fake(name),timestamp:null})));
assert.throws(()=>aggregate(cfg,name=>({...fake(name),fetchTime:"2099-01-01T00:00:00Z"})));
for(const id of [37,41,70,71]) assert.throws(()=>run({...base,id,source:"axe",values:[1],limit:1,profile:"mobile"}));
const trace={build:cfg.build,target:cfg.target,time:cfg.time,profile:"mobile",required:["/","/missing"],
  thirdPartyBudget:{bytes:1000,executionMs:30},
  pages:[{path:"/",title:"Index",description:"Description",status:200,finalPath:"/",expectedPath:"/",
    runtime:{requiredElements:["main"],visibleElements:["main"],exceptions:2,baseline:1,hydrationWarnings:0,renderMs:1000,timeoutMs:2000,refreshedStatus:200,dialog:{entered:true,returned:false}},
    links:[{kind:"internal",to:"/PRIVATE",status:404},{kind:"privacy",to:"/policy",status:403}],
    resources:[{type:"script",status:200,url:"https://cdn.example/PRIVATE",bytes:300,executionMs:60},
      {type:"api",status:500,url:"https://api.example/PRIVATE",bytes:200,executionMs:0}]}]};
const details={};
const result=aggregate({...cfg,trace:"snapshot",lighthouse:null,axe:null},()=>trace,details);
const inspected=verify(result,project);
for(const [id,status] of [["c013","manual"],["c022","fail"],["c029","fail"],["c037","fail"],["c039","fail"],["c041","pass"],["c042","manual"],["c057","fail"],["c077","fail"]])
  assert.equal(inspected.find(r=>r.key===id).status,status,id);
assert.ok(!JSON.stringify(result).includes("PRIVATE"));
assert.ok(JSON.stringify(details).includes("PRIVATE"));
assert.equal(details.thirdParties["https://cdn.example"].executionMs,60);
assert.equal(details.resources["https://cdn.example script"].bytes,300);
assert.equal(inspected.find(r=>r.key==="c026").status,"manual");
const invalidTrace=page=>aggregate({...cfg,trace:"snapshot",lighthouse:null,axe:null},()=>({...trace,pages:[{...trace.pages[0],...page}]}));
for(const status of [404,403,204,206,null]) assert.throws(()=>invalidTrace({status}));
for(const to of [undefined,"","  ","https://elsewhere.example/"]) assert.throws(()=>invalidTrace({links:[{kind:"internal",to,status:200}]}));
const runtimeCheck=observations=>verify(invalidTrace({runtime:{renderMs:100,timeoutMs:200,refreshedStatus:200,...observations}}),project)
  .filter(r=>["c041","c042"].includes(r.key)).map(r=>r.status);
assert.deepEqual(runtimeCheck({}),["manual","manual"]);
assert.deepEqual(runtimeCheck({requiredElements:["a"],visibleElements:[],refreshPath:"/other"}),["fail","fail"]);
assert.deepEqual(runtimeCheck({requiredElements:["a"],visibleElements:["a"],refreshPath:"/",refreshVisibleElements:["a"]}),["pass","pass"]);
const sampleState=(data,key)=>verify(invalidTrace(data),project).find(r=>r.key===key).status;
assert.equal(sampleState({links:[{kind:"download",to:"/file.txt",status:200,bytes:40,mediaType:"text/plain",
  expectedType:"text/plain"}],skippedLinks:3,skippedByKind:{download:3}},"c025"),"manual");
const cardsOnly=aggregate({...cfg,trace:"snapshot",lighthouse:null,axe:null},()=>({...trace,pages:[
  {path:"/",status:200,card:{type:"summary",title:"Welcome",description:"Intro",image:"logo"}},
  {path:"/help",status:200,card:{}}]}));
assert.equal(verify(cardsOnly,project).find(r=>r.key==="c009").status,"pass");
const contactLinks=[{kind:"privacy",to:"/privacy",status:200,requiresLogin:false},{kind:"support",to:"/help",status:200}];
function scopedPages(root,other){
  const result=aggregate({...cfg,trace:"snapshot",lighthouse:null,axe:null},()=>({...trace,pages:[
    {path:"/",status:200,...root},{path:"/other",status:200,...other}]}));
  return Object.fromEntries(verify(result,project).map(r=>[r.key,r.status]));
}
const secondary=scopedPages({}, {links:contactLinks,icon:{status:404},structured:[{validJson:false}]});
for(const id of ["c013","c014","c010","c011"]) assert.equal(secondary[id],undefined,id);
for(const other of [{skippedLinks:1},{skippedLinks:2,skippedByKind:{externalSupport:1,externalPrivacy:1}},
    {links:contactLinks.map(link=>({...link,status:404}))}]){
  const statuses=scopedPages({links:contactLinks},other);
  assert.equal(statuses.c013,"pass");
  assert.equal(statuses.c014,"pass");
  if(other.links)assert.equal(statuses.c022,"fail");
}
const externalSupport={skippedLinks:1,skippedByKind:{externalSupport:1},
  links:[{kind:"support",to:"/help",status:200}]};
assert.equal(sampleState(externalSupport,"c014"),"manual");
assert.equal(sampleState(externalSupport,"c022"),"pass");
const anchor=fragment=>sampleState({ids:["note"],namedAnchors:["legacy"],links:[
  {kind:"internal",to:"/",fragment,status:200}]},"c023");
assert.equal(anchor("Top"),"pass");
assert.equal(anchor("legacy"),"pass");
assert.equal(anchor("note:~:text=hello"),"manual");
assert.equal(anchor("missing"),"fail");
for(const kind of ["support","privacy"])assert.equal(sampleState({links:[
  {kind:"internal",to:"/",status:200},{kind,to:"/help",status:404}]},"c022"),"fail");
const partialLinks=aggregate({...cfg,previousOrigin:"https://retired.example/",trace:"snapshot",lighthouse:null,axe:null},
  ()=>({...trace,pages:[{...trace.pages[0],links:[{kind:"internal",to:"/help",status:200}],skippedLinks:1}]}));
assert.equal(verify(partialLinks,project).find(r=>r.key==="c028").status,"manual");
assert.throws(()=>invalidTrace({skippedLinks:-1}));
const observedLinks=[{kind:"internal",to:"/",fragment:"note",status:200}];
const counted=invalidTrace({links:observedLinks,ids:["note"],skippedLinks:7,skippedByKind:{internal:7,fragment:7}});
for(const id of [22,23]){
  const row=counted.rows.find(row=>row.id===id);
  assert.deepEqual([row.samples,row.unknown,row.issues],[8,7,0]);
}
assert.throws(()=>invalidTrace({skippedLinks:1e12}));
assert.throws(()=>invalidTrace({skippedLinks:1,skippedByKind:{internal:1,support:1}}));
assert.throws(()=>invalidTrace({skippedLinks:1,skippedByKind:{}}));
assert.throws(()=>invalidTrace({skippedLinks:2,skippedByKind:{fragment:1,internal:1}}));
for(const bad of [false,true]){
  const mixed=invalidTrace({links:bad?[...observedLinks,{kind:"internal",to:"/lost",status:404}]:observedLinks,
    ids:["note"],skippedLinks:2,skippedByKind:{internal:2,fragment:2}});
  const status=key=>verify(mixed,project).find(r=>r.key===key).status;
  assert.equal(status("c022"),bad?"fail":"manual");
  assert.equal(status("c023"),"manual");
}
for (const status of [204,205,206]) {
  const links=[{kind:"privacy",to:"/policy",requiresLogin:false,status},{kind:"canonical",to:"/",redirects:0,status}];
  for (const key of ["c013","c019"]) assert.equal(sampleState({links},key),"manual");
  assert.equal(sampleState({manifest:{parsed:true,startStatus:status,icons:[{status}]}}, "c021"),"manual");
  assert.equal(runtimeCheck({requiredElements:["a"],refreshPath:"/",refreshVisibleElements:["a"],refreshedStatus:status})[1],"manual");
}
assert.equal(sampleState({resources:[{type:"api",url:"/content",status:204}]},"c039"),"pass");
const schema={validJson:true,expectedType:"Article",actualType:"Article",required:["name"],present:["name"]};
assert.equal(sampleState({structured:[schema]},"c011"),"pass");
for(const invalid of [{validJson:"false"},{actualType:0},{expectedType:" "},{required:[1],present:[1]},{present:"name"}])
  assert.equal(sampleState({structured:[{...schema,...invalid}]},"c011"),"manual");
assert.equal(details.services["https://api.example 500"],1);
const resources=[{type:"image",element:"img.PRIVATE",url:"https://cdn.example/PRIVATE",status:404,bytes:1000,executionMs:0},
  {type:"script",url:"https://cdn.example/app.js",status:200,bytes:50,executionMs:2}];
const mixedTrace={...trace,pages:[{...trace.pages[0],resources}]};
const costs={};
const mixedResult=aggregate({...cfg,trace:"snapshot",lighthouse:null,axe:null},()=>mixedTrace,costs);
assert.equal(costs.byRoute[24][0].context.element,"img.PRIVATE");
assert.equal(costs.thirdParties["https://cdn.example"].bytes,1050);
assert.equal(sampleState({resources},"c077"),"fail");
assert.ok(!JSON.stringify(mixedResult).includes("PRIVATE"));
delete resources[0].executionMs;
assert.equal(sampleState({resources},"c077"),"fail");
resources[0].bytes=50;
assert.equal(sampleState({resources},"c077"),"manual");
resources[0].bytes=1e12;
assert.equal(sampleState({resources},"c077"),"fail");
