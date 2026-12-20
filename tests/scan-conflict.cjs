// Exercise the real private merge functions in a sandbox without a provider.
const vm = require("node:vm");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const app = fs.readFileSync(require.resolve("../app.js"), "utf8");
const sync = fs.readFileSync(require.resolve("../sync.js"), "utf8");
const sandbox = vm.createContext({crypto:globalThis.crypto,URL,TextEncoder,structuredClone});
vm.runInContext(app.slice(0,app.indexOf("let projects = ")) + "\n" +
  sync.replace("    session,\n    fits,", "    merge, portable, session, fits,"), sandbox);
const {merge, portable} = vm.runInContext("cloud",sandbox);
const url = "https://sample.example/";
const job = {id:"live-job", token:"private-token",targetUrl:url};
const project = {id:"A",name:"Mine",data:{platforms:["website"],fields:{},checks:{},websiteUrl:url,websiteScan:job}};
(async()=>{
  for (const other of [url,"https://changed.example/"]) {
    const incoming = portable({...project,name:"Theirs",data:{...project.data,websiteUrl:other}});
    const {records,conflicts} = await merge([project],[incoming],{A:"old"});
    assert.equal(conflicts,1);
    const active = records.filter(p=>p.data.websiteScan);
    assert.equal(active.length,1);
    assert.equal(active[0].data.websiteUrl,url);
    assert.equal(active[0].id==="A",other===url);
    assert.equal(JSON.stringify(records.map(portable)).includes("private-token"),false);
    active[0].data.websiteScan=null;
    assert.ok(records.every(p=>!p.data.websiteScan));
  }
  console.log("Exactly one controlling project survives each sync conflict.");
})().catch(err=>{console.error(err);process.exitCode=1;});

// Two tabs started on the same project. One edited the URL offline while
// the other began scanning the original address.
const original = {...project,data:{...project.data,websiteScan:null}};
const edited = {...original,data:{...original.data,websiteUrl:"https://next.example/"}};
const saved = {projects:[project]};
const context = vm.createContext({crypto:globalThis.crypto,URL,structuredClone,original,edited,
  localStorage:{getItem:()=>JSON.stringify(saved),setItem:(_,s)=>Object.assign(saved,JSON.parse(s))}});
vm.runInContext(app.slice(0,app.indexOf("const checkModes"))+
  app.slice(app.indexOf("const blankState"),app.indexOf("window.addEventListener"))+
  app.slice(app.indexOf("function diverged"),app.indexOf("function statusBar"))+
  "const cloud={saved(){}}, $=()=>({}), projectOptions=()=>'', statusBar=()=>{}; notify=()=>{};"+
  "baselines.set(original.id,original);persist(edited,true);",context);
assert.equal(saved.projects.length,2);
assert.deepEqual(saved.projects.filter(p=>p.data.websiteScan).map(p=>p.data.websiteUrl),[url]);

for (const swap of [true,false]) {
  const withFile={...original.data,localEvidence:{securitytxt:{details:"Fixture"}}};
  const withJob=project.data;
  const mergeData=vm.runInContext("mergeProjectData",context);
  const combined=mergeData(original.data,swap ? withFile : withJob,swap ? withJob : withFile);
  assert.equal(combined.localEvidence.securitytxt.details,"Fixture");
  assert.equal(combined.websiteScan.id,"live-job");
}
