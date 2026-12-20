// Join a trusted owner policy with sanitized receipts exported by that owner's CI.
const {convert,read}=require("./release-report.cjs");
function adapt(template,receipt) {
  if(template.format!=="checklist-input" || template.version!==1 || template.scopeConfirmed!==true ||
     receipt.format!=="checklist-ci" || receipt.version!==1 || receipt.scope!==template.scope ||
     receipt.build!==template.build || !Array.isArray(receipt.runs) || receipt.runs.length>500 ||
     !/^[0-9a-f]{7,64}$/.test(receipt.commit) || typeof receipt.commit!=="string")
    throw Error("Input mismatch");
  const rows=[];
  const now=Date.now();
  function add(id,time,values) {
    if(!template.observations.some(r=>r.id===id && r.profile===receipt.profile))
      throw Error("Scope mismatch");
    rows.push({id,time,profile:receipt.profile,values});
  }
  const timeOk=t=>Number.isSafeInteger(t) && t>0 && t<=now;
  const suites=receipt.runs;
  if(suites.some(r=>!timeOk(r.time) || typeof r.name!=="string" || !r.name.trim() ||
      !["php","js","other"].includes(r.family) || !["passed","failed","cancelled","skipped","pending"].includes(r.result)))
    throw Error("Incomplete receipt");
  const eq=(actual,expected)=>({actual,expected});
  const required=receipt.requiredSuites;
  if(suites.length) {
    if(!Array.isArray(required) || !required.length || !required.every(s=>typeof s==="string" && s.trim()) ||
        new Set(required).size!==required.length) throw Error("Missing required suites.");
    const selected=required.map(name=>{
      const candidates=suites.filter(r=>r.name===name && r.commit===receipt.commit && r.build===receipt.build).sort((a,b)=>b.time-a.time);
      if(!candidates.length || candidates[1]?.time===candidates[0].time) throw Error("No unique matching run.");
      return candidates[0];
    });
    const successful=selected.filter(r=>r.result==="passed" && Number.isSafeInteger(r.executed) && r.executed>0);
    const skips=runs=>runs.every(r=>Number.isSafeInteger(r.unexpectedSkips) && r.unexpectedSkips>=0)?
      runs.reduce((n,r)=>n+r.unexpectedSkips,0):null;
    const validCoverage=n=>Number.isFinite(n) && n>=0 && n<=100;
    const coverage=runs=>eq(runs.every(r=>validCoverage(r.coveragePct))?
      Math.min(...runs.map(r=>r.coveragePct)):null,receipt.minimumPct);
    const oldest=runs=>Math.min(...runs.map(r=>r.time));
    add("c108",oldest(selected),{testedCommit:eq(receipt.commit,receipt.commit),successfulSuites:eq(successful.map(r=>r.name),required),
      unexpectedSkips:skips(selected),coveragePct:coverage(selected)});
    for(const family of new Set(selected.map(r=>r.family))) {
      const runs=selected.filter(r=>r.family===family);
      const confirmed=k=>runs.some(r=>r[k]===false)?false:runs.every(r=>r[k]===true)?true:null;
      add(family,oldest(runs),{setup:confirmed("setup"),configuration:confirmed("configuration"),
        testFiles:confirmed("testFiles"),invocation:confirmed("invocation"),latestRun:true,
        passed:runs.every(r=>successful.includes(r)),unexpectedSkips:skips(runs),coveragePct:coverage(runs)});
    }
  }
  if(receipt.changed) {
    const {covered,lines,minimumPct,time,commit}=receipt.changed;
    if(commit!==receipt.commit || !Number.isSafeInteger(covered) || !Number.isSafeInteger(lines) ||
       covered<0 || lines<=0 || covered>lines) throw Error("Invalid change report");
    add("changed",time,{changedLines:lines,coveredPct:eq(covered/lines*100,minimumPct)});
  }
  if(receipt.deployment) {
    const d=receipt.deployment;
    if(!["success","failed","pending"].includes(d.result)) throw Error("Invalid deployment");
    add("deploy",d.time,{workflowConfigured:d.workflowConfigured,deployedBuild:eq(d.build,receipt.build),
      deploySucceeded:d.result==="success" && d.commit===receipt.commit});
  }
  return {...template,observations:rows};
}
if(require.main===module) {
  try {
    const report=adapt(read(process.argv[2]),read(process.argv[3]));
    process.stdout.write(JSON.stringify(convert(report),null,2)+"\n");
  } catch {console.error("Check the CI scope, required suites, timestamps and build receipts.");process.exitCode=1;}
}
module.exports={adapt};
