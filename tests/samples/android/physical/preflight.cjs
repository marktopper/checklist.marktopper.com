// Device discovery only. Never log the ADB listing or infer hardware evidence.
const {execFileSync}=require("node:child_process");
function inspect(listing) {
  const [header,...devices]=listing.trim().split(/\r?\n/).filter(line=>line.trim());
  if(header!=="List of devices attached")return "unconfirmed";
  if(!devices.length)return "absent";
  if(devices.length!==1)return "multiple";
  const [transport,state,...details]=devices[0].trim().split(/\s+/);
  if(state==="unauthorized" || state==="offline")return state;
  if(state!=="device" || transport.startsWith("emulator-") || transport.includes(":") ||
    !details.some(field=>/^usb:.+/.test(field)))return "unconfirmed";
  return "candidate";
}

function probe(env=process.env,execute=execFileSync) {
  const overrides=["ADB_SERVER_SOCKET","ANDROID_ADB_SERVER_ADDRESS","ANDROID_ADB_SERVER_PORT","ANDROID_SERIAL"];
  if(overrides.some(key=>Object.hasOwn(env,key)))return "override";
  try {
    return inspect(execute("adb",["-H","127.0.0.1","-P","5037","devices","-l"],{
      env,encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:10000
    }));
  } catch { return "adb unavailable"; }
}

if(require.main===module) {
  const state=probe();
  console.log("USB preflight — "+state);
  if(state==="candidate")console.log("Confirm physical hardware and permission before using this device.");
  else process.exitCode=1;
}
module.exports={inspect,probe};
