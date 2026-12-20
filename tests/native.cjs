const assert=require("node:assert/strict");
const owner=require("../readiness/owner.js");
const registry=require("../readiness/register.js");
const {convert,check}=require("../tools/release-report.cjs");
const {nativeReport}=require("../tools/native-report.cjs");
const items=registry.items.filter(r=>r.phase==="Later");
const scope="f".repeat(64),build="2.4",time=Date.now()-4000;
const template=owner.template(items,["ios","android","tablet","desktop"],build,scope);
template.scopeConfirmed=true;
assert.equal(new Set(template.observations.map(r=>r.id)).size,49);
const evaluate=entry=>owner.verify(convert({...template,observations:[entry]}),scope,build)[0];
const value=type=>{
  if(type==="true") return true;
  if(type==="candidate") return {actual:build};
  if(type==="p95") return {actual:[100,200,300],minimum:3,expected:300};
  if(type==="zero") return 0;
  if(type==="positive") return 5;
  if(type.startsWith("baseline")) return {actual:15,prior:15};
  if(type==="prior") return {actual:"2.3",expected:"2.3"};
  if(type==="eq") return {actual:"X",expected:"X"};
  if(["contains","set","exactList"].includes(type)) return {actual:["X"],expected:["X"]};
  return {actual:15,expected:15};
};
for(const entry of template.observations) {
  entry.time=time;
  entry.environment=entry.permittedEnvironments[0];
  for(const [k,type] of Object.entries(entry.types)) entry.values[k]=value(type);
  assert.equal(evaluate(entry).status,"pass",entry.id);
  for(const k of Object.keys(entry.types)) {
    const bad=structuredClone(entry);
    bad.values[k]=null;
    assert.equal(evaluate(bad).status,"manual",entry.id+"."+k);
  }
  if(entry.permittedEnvironments.includes("emulated"))
    assert.equal(evaluate({...entry,environment:"emulated"}).status,"manual");
  assert.throws(()=>evaluate({...entry,system:"unsupported"}));
  assert.throws(()=>evaluate({...entry,environment:"unsupported"}));
}
const one=id=>template.observations.find(r=>r.id===id);
assert.equal(one("c204").system,"windows");
assert.equal(one("c205").system,"macos");
assert.equal(one("c206").system,"linux");
assert.equal(one("c227").profile,"android");
assert.equal(one("c228").profile,"ios");
assert.throws(()=>evaluate({...one("c204"),system:"macos"}));
assert.throws(()=>evaluate({...one("c227"),profile:"ios",system:"ios"}));
assert.equal(check("p95",{actual:[10,20,30],minimum:3,expected:29}),false);
assert.equal(check("p95",{actual:[10,20],minimum:3,expected:29}),null);
assert.equal(check("exactList",{actual:[],expected:[]}),true);
const only=owner.template(items,["desktop"],build,scope,{"exclude-desktop-macos":"yes","exclude-desktop-linux":"yes"});
assert.ok(only.observations.every(r=>r.system==="windows"));
const device={profile:"ios",system:"ios",environment:"physical"};
const target={...device,policy:{c180:{coldLaunchMs:{limit:300,minimum:3},warmLaunchMs:{limit:200,minimum:3}}}};
const plan={format:"checklist-native-plan",version:1,scope,build,targets:["PRIVATE1","PRIVATE2"].map(name=>({...target,name}))};
const observation={coldLaunchMs:[100,200,300],warmLaunchMs:[80,110,120],comparableDevice:true};
const receipt={format:"checklist-native-results",version:1,scope,build,runs:plan.targets.map(({name})=>
  ({...device,name,build,time,observed:{c180:structuredClone(observation)}}))};
const run=()=>nativeReport(template,plan,receipt);
const status=()=>owner.verify(run(),scope,build)[0].status;
assert.equal(status(),"pass");
assert.ok(!JSON.stringify(run()).includes("PRIVATE"));
receipt.runs[1].observed.c180.coldLaunchMs[2]=400;
assert.equal(status(),"fail");
receipt.runs[1].observed={};
assert.equal(status(),"manual");
receipt.runs[1].environment="emulated";
assert.throws(run);
receipt.runs.pop();
assert.throws(run);
console.log("49 native and store checks across "+template.observations.length+" platform combinations, emulation, device aggregation and redaction passed.");
const override=(id,fields)=>evaluate({...one(id),values:{...one(id).values,...fields}}).status;
for(const id of ["c209","c226","c228"])
  assert.equal(override(id,{previousBuild:{actual:build,expected:build}}),"fail");
assert.equal(override("c226",{crashFreePct:{actual:96,expected:95}}),"manual");
assert.equal(override("c226",{crashFreePct:{actual:96,prior:98}}),"fail");
assert.equal(override("c228",{launchMs:{actual:160,prior:150}}),"fail");
assert.throws(()=>override("c213",{registeredTypes:{actual:["X","Y"],expected:["X","Y"]}}));
assert.throws(()=>override("c224",{availableProducts:{actual:["Y"],expected:["Y"]}}));
