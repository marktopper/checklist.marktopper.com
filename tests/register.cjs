const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {version,items} = require("../readiness/register.js");
const {rules} = require("../readiness/referrals.json");
const app = fs.readFileSync(require.resolve("../app.js"), "utf8");
const sections = vm.runInNewContext(app.slice(0,app.indexOf("const STORAGE_KEY"))+";sections");
const byId = new Map(items.map(item=>[item.id,item]));
assert.equal(version,1);
assert.equal(byId.size,items.length);
assert.equal(items.length,263);
for (let i=1;i<=241;i++) assert.ok(byId.get("c"+String(i).padStart(3,"0")));
for (const [phase,expected] of Object.entries({First:71,Next:121,Later:49})) {
  const members = items.filter(item=>item.phase===phase && /^c\d{3}$/.test(item.id));
  assert.equal(members.length,expected);
  console.log(phase,members.length,Object.fromEntries(["partial","deferred","manual","blocked","shipped"]
    .map(state=>[state,members.filter(x=>x.delivery===state).length])));
}
assert.equal(rules.length,50);
assert.equal(new Set(rules.map(r=>r.id)).size,50);
for (const item of items) {
  const [category,index] = item.anchor.split("-").map(Number);
  assert.ok(sections[category].items[index],item.id);
  for (const key of ["label","expected","method","platform","input","authority","section",
      "severity","uncertainty","guide","remediation","test","reason","feature"]) assert.ok(item[key], item.id+" "+key);
  assert.equal(new URL(item.guide).protocol, "https:");
  if(item.phase==="First") {
    assert.ok(item.fixture && fs.existsSync(item.fixture),item.id);
    assert.ok(!item.remediation.includes(item.expected),item.id);
    assert.notEqual(item.method,"Pending");
  }
  const links = rules.filter(rule=>rule.findings.includes(item.id)).map(rule=>rule.id);
  assert.deepEqual(item.recommendations,links.length?links:null,item.id);
}
for (const rule of rules) {
  for (const id of rule.findings) assert.ok(byId.has(id));
  assert.equal(new URL(rule.guide).protocol,"https:");
  assert.equal(rule.status,"disabled");
  assert.equal(rule.vendor,null);
  assert.equal(rule.verifiedOn,null);
}
console.log("All 241 catalogue checks, 22 additional records and 50 inactive rule mappings reconcile.");
const env=vm.createContext({state:{promotions:true,fields:{}},esc:s=>s});
vm.runInContext(fs.readFileSync("readiness/rules.js","utf8")+"\n"+fs.readFileSync("readiness/recommendations.js","utf8"),env);
const offers=vm.runInContext("recommendations",env);
const issue={status:"warning",source:"Public response"}, canonical=byId.get("c001");
assert.deepEqual(Array.from(offers.possible(canonical,issue,false),r=>r.id),["r06"]);
for(const status of ["pass","manual","unavailable","not_applicable","skipped"]) assert.equal(offers.advice(canonical,{...issue,status},false),"");
assert.equal(offers.advice(canonical,{...issue,source:"Owner report"},false),"");
assert.equal(offers.advice({...canonical,severity:"blocker"},issue,false),"");
assert.equal(offers.advice(canonical,issue,true),"");
env.state.fields["suggestion-c001"]="r06";
assert.doesNotMatch(offers.advice(canonical,issue,false),/href=/);
env.state.promotions=false;
assert.equal(offers.advice(canonical,issue,false),"");
