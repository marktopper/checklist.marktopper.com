const assert=require("node:assert/strict");
const {layout}=require("../tools/layout.cjs");
const {verify}=require("../readiness/browser-report.js");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
(async()=>{
  const config={version:1,scopeConfirmed:true,build:"1.0",target:"https://sample.example/",visible:["go"],keyboard:["go","end","hidden"]};
  const source='<!doctype html><html lang="en"><style>button{width:120px;height:40px} @media(prefers-color-scheme:dark){#go{display:none}} @media(max-width:500px){h1{width:640px}}</style>'+
    '<main><h1>Test</h1><h3>Example</h3><button id="go">Go</button><button id="hidden" hidden>Invisible</button>'+
    '<a href="#missing">Broken</a><script>document.getElementById("go").remove()</script><img src="https://never.example/item"><div style="height:3000px"></div><button id="end">End</button></main></html>';
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"checklist-layout-"));
  try {
    const {report,intercepted}=await layout(config,source,{screenshots:dir});
    const result=Object.fromEntries(verify(report,{fields:{version:"1.0"},platforms:["website"],websiteUrl:config.target})
      .map(row=>[row.key,row.status]));
    assert.equal(result.c004,"pass");
    assert.equal(result.c044,"fail");
    assert.equal(result.c045,"pass");
    assert.equal(result.c049,"fail");
    assert.equal(result.c053,"fail");
    assert.equal(result.c054,"pass");
    assert.equal(result.c056,"fail");
    assert.equal(result.c023,"fail");
    assert.equal(result.c024,"manual");
    assert.equal(intercepted,0);
    assert.equal((await fs.readdir(dir)).length,6);
    assert.ok(!JSON.stringify(report).includes("never.example"));
    const comparison=await layout(config,source.replace("Test","Changed"),{baseline:dir});
    assert.equal(comparison.comparison.desktop,"review");
    assert.equal(Object.keys(comparison.comparison).length,6);
    console.log("Six local viewport captures and isolated layout checks passed.");
  }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
