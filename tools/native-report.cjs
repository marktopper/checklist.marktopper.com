// Run on a trusted workstation or in owner CI after the device/VM test process.
// This adapter evaluates exported measurements only. No binaries are launched.
const {convert,read}=require("./release-report.cjs");
const owner=require("../readiness/owner.js");
const plain=x=>x && typeof x==="object" && !Array.isArray(x);
const label=x=>typeof x==="string" && x.trim()===x && x.length>0 && x.length<=128;
const scalar=new Set(["true","count","zero","positive"]);
function nativeReport(template,plan,receipt,details={}) {
  if(template?.format!=="checklist-input" || template.version!==1 || template.scopeConfirmed!==true ||
     plan?.format!=="checklist-native-plan" || plan.version!==1 || !Array.isArray(plan.targets) ||
     !plan.targets.length || plan.targets.length>200 || receipt?.format!=="checklist-native-results" ||
     receipt.version!==1 || !Array.isArray(receipt.runs) || receipt.runs.length>200 ||
     [plan,receipt].some(data=>data.scope!==template.scope || data.build!==template.build))
    throw Error("Match the approved release and matrix.");
  const byName=new Map();
  for(const run of receipt.runs) {
    if(!label(run.name) || byName.has(run.name) || !plain(run.observed) ||
       run.build!==template.build || !Number.isSafeInteger(run.time) || run.time<=0 || run.time>Date.now())
      throw Error("Check receipt identity, build and collection time.");
    byName.set(run.name,run);
  }
  const slots=new Map();
  const privateRows=[];
  for(const target of plan.targets) {
    const {name,profile,system,environment,policy}=target;
    const run=byName.get(name);
    if(!run || !label(name) || !plain(policy) || !Object.keys(policy).length ||
       profile!==run.profile || system!==run.system || environment!==run.environment ||
       Object.keys(run.observed).some(id=>!Object.hasOwn(policy,id)))
      throw Error("Require exactly one run per named authorized target.");
    byName.delete(name);
    for(const [id,limits] of Object.entries(policy)) {
      const row=template.observations.find(r=>r.id===id && r.profile===profile && r.system===system);
      if(!owner.native(id) || !row || !plain(limits)) throw Error("Check the device criterion.");
      const observed=run.observed[id] ?? {};
      const fields=owner.rule(id).fields;
      if(!plain(observed) || [...Object.keys(limits),...Object.keys(observed)].some(k=>!Object.hasOwn(fields,k)))
        throw Error("Use only documented conditions.");
      const values={};
      for(const [key,type] of Object.entries(fields)) {
        const actual=observed[key];
        if(scalar.has(type)) values[key]=actual;
        else if(type==="candidate") values[key]={actual};
        else if(type.startsWith("baseline")) values[key]={actual,prior:limits[key]?.prior};
        else if(type==="p95") values[key]={actual,minimum:limits[key]?.minimum,expected:limits[key]?.limit};
        else values[key]={actual,expected:limits[key]};
      }
      const result={};
      const [summary]=convert({...template,observations:[{id,profile,system,environment,time:run.time,values}]},result).rows;
      privateRows.push({name,id,profile,system,environment,result});
      const key=[id,profile,system,environment].join(":");
      const prior=slots.get(key);
      if(!prior) slots.set(key,summary);
      else {
        prior.time=Math.min(prior.time,run.time);
        prior.outcomes=prior.outcomes.map((v,i)=>{
          const pair=[v,summary.outcomes[i]];
          return pair.includes("missed")?"missed":pair.includes("unknown")?"unknown":"met";
        });
      }
    }
  }
  if(byName.size) throw Error("Unexpected targets in receipt.");
  const doc={format:"checklist-owner",version:1,scope:template.scope,build:template.build,rows:[...slots.values()]};
  owner.verify(doc,template.scope,template.build);
  details.runs=privateRows;
  return doc;
}
if(require.main===module) {
  try {
    const details={};
    const result=nativeReport(read(process.argv[2]),read(process.argv[3]),read(process.argv[4]),details);
    if(process.argv[5]) require("node:fs").writeFileSync(process.argv[5],JSON.stringify(details,null,2),{flag:"wx",mode:0o600});
    process.stdout.write(JSON.stringify(result,null,2)+"\n");
  } catch {console.error("Check the approved native template, plan, run receipts and private output path.");process.exitCode=1;}
}
module.exports={nativeReport};
