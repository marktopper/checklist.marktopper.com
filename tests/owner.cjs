const assert=require("node:assert/strict");
const owner=require("../readiness/owner.js");
const registry=require("../readiness/register.js");
const {convert,check}=require("../tools/release-report.cjs");
const {inventory}=require("../tools/source-evidence.cjs");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const scope="9".repeat(64),build="1.2",time=Date.now()-5000;
const items=registry.items.filter(r=>r.phase==="Next");
assert.equal(items.length,136);
function sample(type) {
  if(type==="true") return true;
  if(type==="zero") return 0;
  if(["positive","count"].includes(type)) return 1;
  if(type==="candidate") return {actual:build,expected:build};
  if(type==="eq") return {actual:"PRIVATE",expected:"PRIVATE"};
  if(type==="version") return {actual:"1.2.0",expected:"1.1.9"};
  if(["set","contains","subset"].includes(type)) return {actual:["PRIVATE"],expected:["PRIVATE"]};
  if(type==="p75") return {actual:[2,4,3,1],minimum:4,window:"2026-01-01/2026-01-28",device:"mobile",expected:3};
  return {actual:type==="greater"?2:1,expected:1};
}
function row(item) {
  const profile=["website","ios","android","desktop","tablet"].find(p=>owner.supports(item,p));
  const result=owner.template([item],[profile],build,scope).observations[0];
  result.time=time;
  for(const [key,type] of Object.entries(result.types)) result.values[key]=sample(type);
  return result;
}
const source=rows=>({format:"checklist-input",version:1,scopeConfirmed:true,scope,build,observations:rows});
const doc=source(items.map(row));
const privateReport={};
const result=convert(doc,privateReport);
assert.ok(JSON.stringify(privateReport).includes("PRIVATE"));
assert.ok(!JSON.stringify(result).includes("PRIVATE"));
assert.equal(owner.verify(result,scope,build).length,136);
assert.ok(owner.verify(result,scope,build).every(r=>r.status==="pass"));
for(const item of items) {
  const entry=row(item);
  for(const key of Object.keys(entry.values)) {
    const bad=structuredClone(entry);
    bad.values[key]=entry.types[key]==="p75"?{...sample("p75"),actual:null}:null;
    const records=owner.verify(convert(source([bad])),scope,build);
    assert.equal(records[0].status,"manual",item.id+"."+key);
    assert.ok(records[0].details.includes(key));
  }
}
assert.throws(()=>convert({...doc,scopeConfirmed:false}));
assert.throws(()=>convert(source([doc.observations[0],doc.observations[0]])));
assert.throws(()=>owner.verify(result,"a".repeat(64),build));
assert.throws(()=>owner.verify(result,scope,"different"));
assert.throws(()=>owner.verify(result,scope,build,["desktop"]));
const mutation=(id,key,value)=>{
  const next=structuredClone(doc.observations.find(r=>r.id===id));
  next.values[key]=value;
  return owner.verify(convert(source([next])),scope,build)[0].status;
};
for(const item of items) {
  for(const [key,type] of Object.entries(owner.rule(item.id).fields))
    if(type==="candidate") assert.equal(mutation(item.id,key,{actual:"other",expected:"other"}),"fail",item.id);
}
assert.equal(mutation("c032","inaccessible",1),"unavailable");
assert.equal(mutation("c098","pendingRequired",1),"fail");
assert.equal(mutation("c100","version",{actual:"1.2",expected:"1.2.1"}),"fail");
assert.equal(mutation("c107","approvedChecksum",{expected:"a",actual:"b"}),"fail");
assert.equal(mutation("c154","uptimePct",{expected:99,actual:98}),"fail");
assert.equal(mutation("updates","publisherConfirmed",false),"manual");
assert.equal(mutation("backports","backportReviewed",false),"manual");
assert.equal(mutation("c163","fieldInpMs",{...sample("p75"),minimum:5}),"manual");
assert.equal(mutation("c163","fieldInpMs",{...sample("p75"),expected:2}),"fail");
assert.equal(check("minPct",{expected:40,actual:120}),null);
assert.equal(check("contains",{expected:["a","b"],actual:["a"]}),false);
assert.equal(check("subset",{expected:["a"],actual:["b"]}),false);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"checklist-source-"));
try {
  function put(file,text) {
    fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});
    fs.writeFileSync(path.join(dir,file),text);
  }
  put("composer.json",'{"require-dev":{"pestphp/pest":"*","phpunit/phpunit":"*"}}');
  put("tests/PrivateTest.php","PRIVATE");
  put("parity.yaml","PRIVATE");
  put("AGENTS.md","Setup, verification and contribution [missing](missing.md) PRIVATE");
  put("services/AGENTS.md","Setup");
  put("services/SKILL.md","Verification");
  put(".github/workflows/test.yml","- run: vendor/bin/phpunit\n- run: deploy");
  fs.symlinkSync(path.join(dir,"services"),path.join(dir,"link"));
  assert.throws(()=>inventory(dir));
  const noAI=inventory(dir,{owner:true});
  assert.equal(noAI.parityRootConfiguration,true);
  assert.equal(noAI.guidance,undefined);
  assert.equal(noAI.tests[0].workflowHints,1);
  assert.equal(noAI.tests[1].dependencyHints,1);
  assert.equal(noAI.tests[1].workflowHints,0);
  put("composer.json",'{"config":{"allow-plugins":{"pestphp/pest-plugin":true}}}');
  assert.equal(inventory(dir,{owner:true}).tests[1].dependencyHints,0);
  assert.equal(noAI.deploymentWorkflowHints,1);
  const withAI=inventory(dir,{owner:true,ai:true});
  assert.equal(withAI.guidance.root[0].unresolved,1);
  assert.equal(withAI.guidance.scoped.length,1);
  assert.equal(withAI.guidance.skills.length,1);
  assert.ok(!JSON.stringify(withAI).includes("PRIVATE"));
} finally {fs.rmSync(dir,{recursive:true,force:true});}
console.log("121 Next and 15 extra contracts, missing measurements, redaction, comparisons and scoped source inventory passed.");
module.exports={sample,row,source};
const {adapt}=require("../tools/ci-receipts.cjs");
const commit="123abcd";
const suite={name:"unit",build,commit,time,family:"js",result:"passed",executed:43,setup:true,configuration:true,
  testFiles:true,invocation:true,unexpectedSkips:0,coveragePct:90};
const receipt={format:"checklist-ci",version:1,scope,build,commit,profile:"website",runs:[suite],
  requiredSuites:["unit"],minimumPct:80,changed:{commit,time,lines:10,covered:7,minimumPct:80},
  deployment:{time,workflowConfigured:true,build,commit,result:"failed"}};
const ci=r=>owner.verify(convert(adapt(doc,r)),scope,build).map(row=>row.status);
assert.equal(ci({...receipt,changed:{time,commit,covered:29,lines:100,minimumPct:29}})[2],"pass");
assert.deepEqual(ci(receipt),["pass","pass","fail","fail"]);
assert.deepEqual(ci({...receipt,runs:[suite,{...suite,result:"failed",time:time+100}]}),["fail","fail","fail","fail"]);
assert.deepEqual(ci({...receipt,runs:[{...suite,executed:0}]}),["fail","fail","fail","fail"]);
assert.throws(()=>ci({...receipt,runs:[suite,suite]}));
assert.throws(()=>ci({...receipt,requiredSuites:["absent"]}));
assert.throws(()=>ci({...receipt,build:"other"}));
const first=doc.observations.find(r=>r.id==="c163");
const second=structuredClone(first);
second.values.fieldInpMs.device="desktop";
second.values.fieldInpMs.expected=2;
const segments=owner.verify(convert(source([first,second])),scope,build);
assert.notEqual(segments[0].segment,segments[1].segment);
assert.deepEqual(segments.map(r=>r.status),["pass","fail"]);
assert.throws(()=>mutation("c163","fieldInpMs",{...sample("p75"),window:"PRIVATE"}));
assert.throws(()=>mutation("c163","fieldInpMs",null));
