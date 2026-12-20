const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
function runMac() {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"checklist-mac-"));
  const app=path.join(dir,"Pocket");
  const opts={cwd:dir,timeout:60000,encoding:"utf8"};
  try {
    execFileSync("xcrun",["clang","-fobjc-arc","-framework","Cocoa",path.join(__dirname,"Mac.m"),"-o",app],opts);
    const slices=execFileSync("lipo",["-archs",app],opts).trim().split(/\s+/);
    const first=JSON.parse(execFileSync(app,["save"],opts));
    assert.equal(first.notes,"Draft");
    const restored=JSON.parse(execFileSync(app,["restore"],opts));
    assert.ok(slices.includes(restored.arch));
    assert.ok(restored.restored);
    assert.ok(restored.visible);
    assert.equal(restored.notes,"Draft");
    console.log("AppKit relaunch",restored);
    return {slices,restored};
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)runMac();
module.exports={runMac};
