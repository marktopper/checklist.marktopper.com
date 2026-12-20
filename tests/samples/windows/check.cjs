const assert=require("node:assert/strict");
const owner=require("../../../readiness/owner.js");
const registry=require("../../../readiness/register.js");
const {nativeReport}=require("../../../tools/native-report.cjs");

function verify(template,runs) {
  const {scope,build}=template;
  assert.equal(build,"1.1");
  assert.deepEqual(runs.map(r=>r.variant),["broken","repaired"]);
  return runs.map(({variant,time,observed})=>{
    const target={name:"Pocket-"+variant,profile:"desktop",system:"windows",environment:"vm"};
    const policy={
      c207:{installedArchitectures:["x64"],launchedArchitectures:["x64"]},
      c208:{firstScreen:"Notes"},
      c209:{previousBuild:"1.0",preferences:["blue"]},
      c212:{retentionChoice:"keep",retainedFiles:["theme.txt"]}
    };
    assert.deepEqual(Object.keys(observed).sort(),Object.keys(policy));
    const plan={format:"checklist-native-plan",version:1,scope,build,targets:[{...target,policy}]};
    const results={format:"checklist-native-results",version:1,scope,build,runs:[{...target,time,build,observed}]};
    const report=nativeReport(template,plan,results);
    const checks=owner.verify(report,scope,build,["desktop"]);
    const statuses=Object.fromEntries(checks.map(r=>[r.key,r.status]));
    assert.deepEqual(statuses,{c207:"pass",c208:"pass",c209:variant==="broken"?"fail":"pass",c212:"pass"});
    const upgrade=report.rows.find(row=>row.id==="c209");
    assert.deepEqual(upgrade.outcomes,["met","met",variant==="broken"?"missed":"met","met"]);
    assert.deepEqual(observed.c209.preferences,[variant==="broken"?"default":"blue"]);
    console.log("Windows",variant,statuses);
    return report;
  });
}

if(require.main===module) {
  const runs=JSON.parse(require("node:fs").readFileSync(process.argv[2],"utf8"));
  const template=owner.template(registry.items.filter(i=>i.phase==="Later"),["desktop"],"1.1","f".repeat(64),
    {"exclude-desktop-macos":"yes","exclude-desktop-linux":"yes"});
  verify({...template,scopeConfirmed:true},runs);
  console.log("POCKET_WINDOWS="+JSON.stringify(runs));
}
module.exports={verify};
