// Fixed local samples only. No project data or user-supplied commands.
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const images={
  "debian-12":"debian@sha256:d74df7598108a173a621eda4d58a2adbf850b2d9a9d81bc2cca1a6c21174a880",
  "debian-13":"debian@sha256:2dc419c6d7fe3dad0a2f9fd469c34cc90b0f9ba642d8fde837fe3d7d34a0e7f1",
  "ubuntu-22.04":"ubuntu@sha256:076e7bf82319619f28dd0aa9c02ab34b055ad37100395b4f49a2ffba04fb5e11"
};

function lines(output) {
  return output.split(/\r?\n/).filter(s=>s.startsWith("POCKET ")).map(s=>s.split(" ").slice(1));
}

function linux() {
  const results={broken:[],repaired:[]};
  const input=readFileSync(join(__dirname,"linux.sh"));
  const requiredMetadata="Package Version Architecture Depends Maintainer Description".split(" ");
  for(const [name,image] of Object.entries(images)) {
    const rows=lines(execFileSync("docker",["--context","desktop-linux","run","--rm","--network","none",
      "--platform","linux/amd64","--pull=never","-i",image,"sh","-eu","-s","--",name],{input,encoding:"utf8"}));
    assert.deepEqual(rows.map(row=>row[0]),["broken","repaired"]);
    for(const [variant,system,version,count,...fields] of rows) {
      assert.equal(system,name);
      assert.equal(version,"1.1");
      assert.deepEqual(fields,requiredMetadata);
      assert.equal(count,variant==="broken"?"1":"0");
      results[variant].push({name,profile:"desktop",system:"linux",environment:"artifact",
        policy:{c206:{distributionVersions:[name],requiredMetadata}},
        observed:{c206:{distributionVersions:[system],requiredMetadata:fields,
          unresolvedDependencies:Number(count),packagedBuild:version}},time:Date.now()});
    }
    console.log(name,"missing dependency detected, offline install, upgrade, saved draft and purge verified");
  }
  return results;
}

function android() {
  const rows=lines(execFileSync("sh",[join(__dirname,"android/run.sh")],{encoding:"utf8"}));
  const results={broken:[],repaired:[]};
  for(const [variant,flag] of [["broken","true"],["repaired","false"]]) {
    const sample=rows.filter(row=>row[1]===flag);
    assert.deepEqual(sample.map(r=>r[0]).sort(),["phone","tablet"]);
    const [,,backgrounded,resumed,task]=sample.find(r=>r[0]==="phone");
    const [,,w,h,selection,draft,delta]=sample.find(r=>r[0]==="tablet");
    const run={system:"android",environment:"emulated",time:Date.now()};
    results[variant].push(
      {...run,name:"phone",profile:"android",policy:{c181:{taskAfterResume:"Shopping"}},
        observed:{c181:{backgrounded:backgrounded==="true",resumed:resumed==="true",taskAfterResume:task}}},
      {...run,name:"tablet",profile:"tablet",policy:{
        c195:{selectionBeforeAfter:"Note-3",enteredTextBeforeAfter:"Shopping"},
        c196:{formBeforeAfter:"Shopping",scrollDeltaPx:2}},
        observed:{c195:{resized:Number(w)!==800,selectionBeforeAfter:selection,enteredTextBeforeAfter:draft},
          c196:{rotated:Number(w)===1200 && Number(h)===800,formBeforeAfter:draft,scrollDeltaPx:Number(delta)}}}
    );
    console.log("Android",variant,{task,selection,draft,scrollDelta:Number(delta)});
  }
  return results;
}

module.exports={linux,android,images};
if(require.main===module) {
  if(process.argv.includes("--linux"))linux();
  if(process.argv.includes("--android"))android();
}
