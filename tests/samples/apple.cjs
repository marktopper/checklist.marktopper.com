const {execFileSync}=require("node:child_process");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const assert=require("node:assert/strict");
const {setTimeout:pause}=require("node:timers/promises");
const sim="/Library/Developer/PrivateFrameworks/CoreSimulator.framework/Versions/A/Resources/bin/simctl";
const run=(bin,args,timeout=90000)=>execFileSync(bin,args,{encoding:"utf8",timeout}).trim();
const control=(...args)=>run(sim,args,180000);
const bundle="invalid.notebook.pocket";
async function exercise(app,device,runtime) {
  const id=control("create","Pocket-"+path.basename(path.dirname(app)),
    "com.apple.CoreSimulator.SimDeviceType."+device,runtime);
  assert.match(id,/^[0-9A-F-]{36}$/i);
  try {
    control("bootstatus",id,"-b");
    control("install",id,app);
    control("launch",id,bundle);
    const dir=control("get_app_container",id,bundle,"data");
    const file=path.join(dir,"Documents/pocket.json");
    for(let i=0;i<120;i++) {
      if(fs.existsSync(file)) {
        const obs=JSON.parse(fs.readFileSync(file,"utf8"));
        if(obs.before && (device.startsWith("iPhone") || obs.after || obs.rotationError)) return obs;
      }
      await pause(250);
    }
    throw Error("No complete observation for "+device);
  } finally {
    try {control("shutdown",id);} finally {control("delete",id);}
  }
}
async function runApple() {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"checklist-pocket-"));
  const app=path.join(root,"Pocket.app");
  try {
    const runtime="com.apple.CoreSimulator.SimRuntime.iOS-26-2";
    fs.mkdirSync(app);
    const plist={CFBundleIdentifier:bundle,CFBundleName:"Pocket",CFBundleExecutable:"Pocket",
      CFBundlePackageType:"APPL",CFBundleVersion:"2",CFBundleShortVersionString:"1.1",
      MinimumOSVersion:"17.0",UIDeviceFamily:[1,2],UILaunchScreen:{},UIRequiresFullScreen:true,
      UIApplicationSceneManifest:{UIApplicationSupportsMultipleScenes:false,UISceneConfigurations:{}},
      UISupportedInterfaceOrientations:["Portrait","LandscapeRight","LandscapeLeft","PortraitUpsideDown"].map(o=>"UIInterfaceOrientation"+o)};
    const file=path.join(app,"Info.plist");
    fs.writeFileSync(file,JSON.stringify(plist));
    run("plutil",["-convert","xml1",file]);
    run("xcrun",["--sdk","iphonesimulator","clang","-isysroot",run("xcrun",["--sdk","iphonesimulator","--show-sdk-path"]),
      "-target","arm64-apple-ios17.0-simulator","-fobjc-arc","-fmodules","-fmodules-cache-path="+root+"/mod",
      "-framework","UIKit","-framework","Foundation",path.join(__dirname,"Pocket.m"),"-o",app+"/Pocket"]);
    const phone=await exercise(app,"iPhone-16",runtime);
    console.log("iPhone",phone);
    assert.equal(phone.before.obscured,0);
    const tablet=await exercise(app,"iPad-A16",runtime);
    console.log("iPad",tablet);
    assert.equal(tablet.after.width,tablet.before.height);
    assert.equal(tablet.after.draft,"Draft");
    assert.equal(tablet.after.selected,"First note");
    assert.ok(Math.abs(tablet.after.scroll-tablet.before.scroll)<=2);
    return {phone,tablet};
  } finally {fs.rmSync(root,{recursive:true,force:true});}
}
if(require.main===module)runApple().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={runApple};
