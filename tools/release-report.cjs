// Convert owner-run observations offline. No network, command execution or provider credentials.
const fs=require("node:fs");
const owner=require("../readiness/owner.js");
const token=v=>typeof v==="string" && v.length>0 && v.length<=256 && v.trim()===v;
const number=v=>Number.isFinite(v) && v>=0 && v<=Number.MAX_SAFE_INTEGER;
const count=v=>number(v) && Number.isSafeInteger(v);
const list=v=>Array.isArray(v) && v.length<=10000 && v.every(token) && new Set(v).size===v.length;

function check(type,input) {
  if(type==="true") return typeof input==="boolean"?input:null;
  if(type==="zero") return count(input)?input===0:null;
  if(type==="count") return count(input)?true:null;
  if(type==="positive") return count(input)?input>0:null;
  if(!input || typeof input!=="object" || Array.isArray(input)) return null;
  const {actual:a,expected:b}=input;
  if(["baselineMinPct","baselineMax"].includes(type)) {
    if(!number(a)||!number(input.prior)) return null;
    if(type==="baselineMinPct") return a>100||input.prior>100?null:a>=input.prior;
    return a<=input.prior;
  }
  if(type==="eq") return token(a)&&token(b)?a===b:null;
  if(type==="version") {
    const valid=v=>token(v)&&/^(0|[1-9]\d{0,8})(\.(0|[1-9]\d{0,8})){0,3}$/.test(v);
    if(!valid(a)||!valid(b)) return null;
    const left=a.split(".").map(Number),right=b.split(".").map(Number);
    for(let i=0;i<4;i++) if((left[i]||0)!==(right[i]||0)) return (left[i]||0)>(right[i]||0);
    return false;
  }
  if(["set","contains","subset","exactList"].includes(type)) {
    if(!list(a)||!list(b)||(!b.length && type!=="subset" && type!=="exactList")) return null;
    const actual=new Set(a),expected=new Set(b);
    return type==="subset"?a.every(x=>expected.has(x)):
      (type==="contains"||a.length===b.length)&&b.every(x=>actual.has(x));
  }
  if(type==="p95") {
    if(!number(b) || !Array.isArray(a) || a.length>10000 || !a.every(number) ||
        !count(input.minimum) || input.minimum<3 || a.length<input.minimum) return null;
    return a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1]<=b;
  }
  if(type==="p75") {
    if(!number(b) || !Array.isArray(a) || !a.length || a.length>10000 || !a.every(number) ||
        !count(input.minimum) || input.minimum<1 || a.length<input.minimum ||
        !owner.segmentOf(input.device,input.window)) return null;
    return a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*.75)-1]<=b;
  }
  if(!number(a)||!number(b)) return null;
  if(type.endsWith("Pct") && (a>100 || b>100)) return null;
  if(type==="eqCount") return count(a)&&count(b)?a===b:null;
  if(type==="greater") return count(a)&&count(b)?a>b:null;
  if(type==="eqPct") return a===b;
  if(["min","minPct"].includes(type)) return a>=b;
  if(["max","maxPct"].includes(type)) return a<=b;
  throw Error("Unsupported contract.");
}
function convert(doc,privateReport={}) {
  if(!doc || doc.format!=="checklist-input" || doc.version!==1 || doc.scopeConfirmed!==true ||
     !Array.isArray(doc.observations) || !doc.observations.length || doc.observations.length>1024 ||
     !token(doc.build) || !token(doc.scope)) throw Error("Use an owner-approved checklist-input v1 manifest.");
  const output={format:"checklist-owner",version:1,scope:doc.scope,build:doc.build,rows:[]};
  const seen=new Set();
  for(const entry of doc.observations) {
    const {id,time,profile,values}=entry;
    const rule=owner.rule(id);
    const metric=rule && Object.keys(rule.fields).find(k=>rule.fields[k]==="p75");
    const segment=owner.native(id)?owner.nativeSegment(entry.system,entry.environment):metric?owner.segmentOf(values?.[metric]?.device,values?.[metric]?.window):"";
    const key=id+":"+profile+":"+segment;
    if(!rule || !values || typeof values!=="object" || Array.isArray(values) ||
       Object.keys(values).some(key=>!Object.hasOwn(rule.fields,key)) ||
       !count(time) || time<=0 || time>Date.now() || seen.has(key))
      throw Error("Check criterion, field names, profile, timestamp and duplicates.");
    seen.add(key);
    if (id==="c097" && token(values.artifactCommit?.expected) && token(values.testsCommit?.expected) && values.artifactCommit.expected!==values.testsCommit?.expected)
      throw Error("Use one intended revision.");
    if(id==="c204" && token(values.installerPublisher?.expected) && token(values.executablePublisher?.expected) &&
        values.installerPublisher.expected!==values.executablePublisher.expected) throw Error("Use one expected publisher.");
    if(id==="c207" && list(values.installedArchitectures?.expected) && list(values.launchedArchitectures?.expected) &&
        !check("set",{actual:values.installedArchitectures.expected,expected:values.launchedArchitectures.expected}))
      throw Error("Use the same architecture matrix for launch and installation.");
    if(id==="c213" && list(values.registeredTypes?.expected) && list(values.openedTypes?.expected) &&
        !check("set",{actual:values.registeredTypes.expected,expected:values.openedTypes.expected}))
      throw Error("Compare the same supported types for both registration and opening.");
    if(id==="c224" && list(values.availableProducts?.expected) && list(values.purchaseIds?.expected) &&
        !check("subset",{actual:values.availableProducts.expected,expected:values.purchaseIds.expected}))
      throw Error("Available products must belong to the approved catalogue.");
    const facts={};
    const outcomes=Object.entries(rule.fields).map(([field,type])=>{
      const value=values[field];
      const result=type==="prior" ? (token(value?.actual) && token(value.expected) ?
        value.actual!==doc.build && value.actual===value.expected : null) :
        type==="candidate" ?
        (token(value?.actual) ? value.actual===doc.build && (value.expected==null || value.expected===doc.build) : null) :
        check(type,value);
      facts[field]={type,value,result};
      if(["p75","p95"].includes(type) && Array.isArray(value?.actual) && value.actual.every(number))
        facts[field].percentile=value.actual.slice().sort((a,b)=>a-b)[Math.ceil(value.actual.length*(type==="p95"?.95:.75))-1];
      return result===null?"unknown":result?"met":"missed";
    });
    privateReport[key]=facts;
    output.rows.push({id,profile,time,outcomes,...(segment?{segment}:{})});
  }
  owner.verify(output,doc.scope,doc.build);
  return output;
}
function read(file) {
  const stat=fs.lstatSync(file);
  if(!stat.isFile() || stat.size>8*1024*1024) throw Error("Supply a local JSON file up to 8 MiB.");
  return JSON.parse(fs.readFileSync(file,"utf8"));
}
if(require.main===module) {
  try {
    const details={};
    const summary=convert(read(process.argv[2]),details);
    if(process.argv[3]) fs.writeFileSync(process.argv[3],JSON.stringify(details,null,2),{flag:"wx",mode:0o600});
    process.stdout.write(JSON.stringify(summary,null,2)+"\n");
  } catch {console.error("Conversion failed. Verify the input, schema, scope, profile, time and unused private output path.");process.exitCode=1;}
}
module.exports={convert,check,read};
