const assert=require("node:assert/strict");
const {inspect}=require("./preflight.cjs");
const header="List of devices attached\n";
const ready="private-id device usb:1-1 product:private-name model:private-model transport_id:1\n";
for(const [rows,state] of [
  ["","absent"],[ready,"candidate"],[ready+ready,"multiple"],
  ["private-id unauthorized usb:123","unauthorized"],
  ["private-id offline usb:123","offline"],
  ["emulator-5554 device product:sdk","unconfirmed"],
  ["private-ip:5555 device product:fake","unconfirmed"],
  ["private-id device transport_id:2","unconfirmed"],
  ["emulator-5554 device usb:123","unconfirmed"]
])assert.equal(inspect(header+rows),state);
assert.equal(inspect("unexpected"),"unconfirmed");
console.log("USB preflight rejects absent, ambiguous, wireless, unauthorized and emulated devices");
const {probe}=require("./preflight.cjs");
for(const key of ["ADB_SERVER_SOCKET","ANDROID_ADB_SERVER_ADDRESS","ANDROID_ADB_SERVER_PORT","ANDROID_SERIAL"]) {
  assert.equal(probe({[key]:"override"},()=>assert.fail("Unexpected device query")),"override");
}
assert.equal(probe({},(command,args)=>{
  assert.equal(command,"adb");
  assert.deepEqual(args,["-H","127.0.0.1","-P","5037","devices","-l"]);
  return header+ready;
}),"candidate");
