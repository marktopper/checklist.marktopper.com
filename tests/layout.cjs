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
    const {run}=require("../tools/rendered.cjs");
    const worker={...config,directory:dir};
    await assert.rejects(run({...worker,scopeConfirmed:false}));
    await fs.writeFile(path.join(dir,"index.html"),'<link rel="stylesheet" href="https://never.example/style.css"><script src="https://never.example/app.js"></script>');
    await assert.rejects(run(worker),/Incomplete local build/);
    await fs.writeFile(path.join(dir,"index.html"),'<!doctype html><title>Test</title><main><h1>Test</h1><script>document.write(`<img alt="file.png" style="aspect-ratio:0/1"><table><tr><td>data</td></tr></table><table><tr><th id="a">A</th><td headers="a"><table><tr><th id="b">B</th><td headers="b">Cell</td></tr></table></td></tr></table>`)</script></main>');
    await fs.writeFile(path.join(dir,"captions.vtt"),"WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nTest\n");
    await fs.appendFile(path.join(dir,"index.html"),'<video><track kind="captions" src="" srclang="da"><track default kind="captions" src="captions.vtt" srclang="en"></video>');
    const measured=await run(worker);
    assert.equal(measured.rows.find(r=>r.id===61).unknown,0);
    assert.equal(measured.rows.find(r=>r.id===59).issues,1);
    assert.equal(measured.rows.find(r=>r.id===73).unknown,1);
    assert.equal(measured.rows.find(r=>r.id===60).samples,3);
    assert.equal(measured.rows.find(r=>r.id===60).issues,1);
    await fs.writeFile(path.join(dir,"index.html"),"<main><h1>Fixed</h1></main>");
    const updated=await run(worker);
    assert.equal(updated.rows.find(r=>r.id===60).absent,true);
    await fs.writeFile(path.join(dir,"index.html"),'<script>Object.defineProperty(document.fonts,"ready",{value:new Promise(()=>{})})</script>');
    await assert.rejects(run({...worker,deadlineMs:1500}),/deadline exceeded/);
    console.log("Six local viewport captures and isolated layout checks passed.");
  }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
