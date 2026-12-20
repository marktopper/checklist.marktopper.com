// Static imports only. The site never runs the owner's tests or opens their repository.
const ownerReports=(()=>{
  const definitions=typeof module==="undefined"?reportContracts:require("./contracts.js");
  const registry=typeof module==="undefined"?readinessRegister:require("./register.js");
  const byId=new Map(registry.items.map(item=>[item.id,item]));
  const native=id=>typeof id==="string" && Object.hasOwn(definitions.later,id);
  const rule=id=>native(id)?definitions.later[id]:typeof id==="string" && Object.hasOwn(definitions.next,id)?definitions.next[id]:null;
  const systems={desktop:["windows","macos","linux"],tablet:["ipados","android"],ios:["ios"],android:["android"]};
  function targets(item,profile,fields={}) {
    if(!supports(item,profile)) return [];
    if(!native(item.id)) return [""];
    const only={c204:["windows"],c205:["macos"],c206:["linux"],c227:["android"],c228:["ios","ipados"]};
    return (systems[profile]||[]).filter(s=>(!only[item.id] || only[item.id].includes(s)) &&
      fields["exclude-"+profile+"-"+s]!=="yes");
  }
  function environments(id) {
    const n=Number(id.slice(1));
    if(n>=220) return ["store"];
    if(n>=204 && n<=206) return ["artifact"];
    if(n>=207) return ["vm","physical"];
    return ["physical","emulated"];
  }
  function nativeSegment(system,environment) {
    if(!Object.values(systems).flat().includes(system) || !["store","vm","physical","artifact","emulated"].includes(environment))
      throw Error("Set a system and observation environment for native evidence.");
    return system+" "+environment;
  }
  function segmentValid(id,profile,segment) {
    if(typeof segment!=="string") return false;
    if(native(id)) {
      const [system,environment]=segment.split(" ");
      return targets(byId.get(id),profile).includes(system) && environments(id).includes(environment) &&
        system+" "+environment===segment;
    }
    if(["c162","c163","c164"].includes(id)) return !!segment && segmentOf(...segment.split(" "))===segment;
    return !segment;
  }
  function required(item,selected,fields={}) {
    return selected.flatMap(profile=>targets(item,profile,fields).map(system=>({profile,system})));
  }
  const profiles=["website","desktop","tablet","ios","android"];
  function supports(item,profile) {
    if(!profiles.includes(profile)) return false;
    const n=Number(item.id.slice(1));
    if(n>=172 && n<=174) return profile==="ios";
    if(n===175 || n===176) return profile==="android";
    if(item.platform==="Mobile and tablet") return ["ios","android","tablet"].includes(profile);
    if(item.platform==="Mobile") return ["ios","android"].includes(profile);
    return item.platform==="All" || item.platform.toLowerCase()===profile;
  }
  function segmentOf(device,window) {
    if(!["desktop","mobile","tablet"].includes(device) || typeof window!=="string" ||
        !/^\d{4}-\d\d-\d\d\/\d{4}-\d\d-\d\d$/.test(window)) return "";
    const [first,last]=window.split("/");
    if(first>last || last>new Date().toISOString().slice(0,10) ||
       ![first,last].every(d=>Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d)) return "";
    return device+" "+window;
  }
  function verify(doc,scope,build,allowed=profiles,now=Date.now()) {
    if(doc?.format!=="checklist-owner" || doc.version!==1 || !build?.trim() || build.length>100 ||
       doc.build!==build || doc.scope!==scope || !/^[a-f0-9]{64}$/.test(scope) ||
       !Array.isArray(doc.rows) || !doc.rows.length || doc.rows.length>1024) throw Error("Scope mismatch");
    const seen=new Set();
    return doc.rows.map(({id,profile,time,outcomes,segment=""})=>{
      if(!segmentValid(id,profile,segment)) throw Error("Invalid measurement segment");
      const key=id+":"+profile+":"+segment;
      const contract=rule(id);
      if(!contract || !allowed.includes(profile) || !supports(byId.get(id),profile) || seen.has(key) ||
         !Number.isSafeInteger(time) || time<=0 || time>now+60000 ||
         !Array.isArray(outcomes) || outcomes.length!==Object.keys(contract.fields).length ||
         !outcomes.every(v=>["met","missed","unknown"].includes(v))) throw Error("Invalid observation");
      seen.add(key);
      const fields=Object.keys(contract.fields);
      const names=outcome=>fields.filter((_,i)=>outcomes[i]===outcome);
      const gaps=names("missed"),unknown=names("unknown");
      const maintenance=["updates","backports"].includes(id);
      const uncertain=maintenance && fields.some((f,i)=>f!=="applied" && outcomes[i]!=="met");
      const blocked=id==="c032" && gaps.includes("inaccessible") && !gaps.includes("brokenLinks");
      const simulated=native(id) && segment.endsWith(" emulated");
      const status=blocked?"unavailable":uncertain?"manual":gaps.length?"fail":unknown.length || simulated?"manual":"pass";
      const details=(simulated?"Emulation only. Confirm on physical hardware. ":"")+names("met").length+" of "+fields.length+" conditions met. "+
          (gaps.length?"Review "+gaps.join(", ")+". ":"")+(unknown.length?"Unknown "+unknown.join(", ")+". ":"")+
          (uncertain?"No confirmed publisher match. Update status unknown. ":"")+
          "See the private report for measurements and thresholds.";
      return {key:id,status,source:"Owner report",method:"owner",profile,time,segment,scope:profile+" · "+byId.get(id).input+(segment?" · "+segment:""),details};
    });
  }
  async function identity() {
    const bytes=new TextEncoder().encode(JSON.stringify([project.id,scopeChecks.confirmationScope(state),
      scopeChecks.scope(state),state.fields.version]));
    const digest=await crypto.subtle.digest("SHA-256",bytes);
    return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
  }
  function context() {
    return JSON.stringify([project.id,state.fields.version,scopeChecks.scope(state),scopeChecks.confirmationScope(state)]);
  }
  function template(items,selected,build,scope,fields={}) {
    const observations=[];
    for(const item of items) {
      const definition=rule(item.id);
      if(!definition) continue;
      for(const {profile,system} of required(item,selected,fields)) {
        const device=system?{system,environment:null,permittedEnvironments:environments(item.id)}:{};
        observations.push({id:item.id,profile,...device,criterion:item.expected,time:null,types:definition.fields,
          values:Object.fromEntries(Object.keys(definition.fields).map(k=>[k,null]))});
      }
    }
    return {format:"checklist-input",version:1,scopeConfirmed:false,scope,build,observations};
  }
  async function download() {
    if(!state.fields.version?.trim()) return notify("Enter the release version in Settings first.");
    try {
      const before=context(),scope=await identity();
      if(before!==context()) return;
      const doc=template(releaseEvidence.eligible(),state.platforms,state.fields.version,scope,state.fields);
      const link=document.createElement("a");
      link.download="checklist-input.json";
      link.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:"application/json"}));
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    } catch {notify("Use a secure browser context to prepare a release template.");}
  }
  async function load(form) {
    const before=context(),file=form.elements.ownerSummary.files[0];
    if(!file || file.size>262144) return notify("Select a summary up to 256 KiB.");
    try {
      const scope=await identity();
      const doc=JSON.parse(await file.text());
      if(!form.isConnected || before!==context()) return;
      const allowed=new Set(releaseEvidence.eligible().map(r=>r.id));
      const rows=verify(doc,scope,state.fields.version,state.platforms);
      if(rows.some(r=>!allowed.has(r.key) || native(r.key) && !targets(byId.get(r.key),r.profile,state.fields).includes(r.segment.split(" ")[0]))) throw Error("Excluded feature");
      if(!confirm("Import "+rows.length+" private observations for this exact release? Matching summaries will be replaced locally. No upload.")) return;
      if(releaseEvidence.store(rows)) form.reset();
    } catch {notify("Check the owner summary version, fields, project, time and selected platforms. Use the template for this release.");}
  }
  const intervals={"0":"Now","15":"15 minutes","60":"1 hour","1440":"1 day","10080":"1 week"};
  const reminderKey=()=>PROJECTS_KEY+"-review-reminder-v1-"+project.id;
  function remind(cancel=false) {
    try {
      if(cancel) localStorage.removeItem(reminderKey());
      else {
        const minutes=$("#reminder-time").value;
        if(!Object.hasOwn(intervals,minutes) || !state.fields.version?.trim()) return notify("Set a release version first.");
        localStorage.setItem(reminderKey(),JSON.stringify({due:Date.now()+Number(minutes)*60000,
          build:state.fields.version,binding:scopeChecks.confirmationScope(state)}));
      }
      refresh();
    } catch {notify("This browser could not save the reminder.");}
  }
  function refresh() {
    const output=$("#reminder-status");
    if(!output || !project) return;
    let entry;
    try {entry=JSON.parse(localStorage.getItem(reminderKey()));} catch {}
    const current=entry && Number.isSafeInteger(entry.due) && entry.build===state.fields.version &&
      entry.binding===scopeChecks.confirmationScope(state);
    const message=!current?"No reminder for this build.":entry.due<=Date.now()?"Review due. Check rollout health and unresolved findings.":
      "Review due "+new Date(entry.due).toLocaleString();
    if(output.textContent!==message) output.textContent=message;
  }
  function form() {
    return '<details class="file-review"><summary>Import CI, build and monitoring evidence</summary>'+
      '<p>Download a blank template for this project and version. It includes a project fingerprint, platform names and version. Keep it private. Only use reports from an authorized run.</p>'+
      '<button onclick="ownerReports.download()">Download owner template</button> '+
      '<a href="https://github.com/marktopper/checklist.marktopper.com/blob/main/readiness/OWNER.md" target="_blank" rel="noopener noreferrer">Offline CLI guide ↗</a> <a href="https://github.com/marktopper/checklist.marktopper.com/blob/main/readiness/NATIVE.md" target="_blank" rel="noopener noreferrer">Device and store matrix ↗</a>'+
      '<p>Use the local converter on your computer. Import the summary only. No source, secrets or screenshots are needed here. Self-reported evidence expires in 24 hours. Use the same template for device, virtual machine, signing and store reports.</p>'+
      '<form onsubmit="event.preventDefault();ownerReports.load(this)"><label class="field">Owner summary · up to 256 KiB<input name="ownerSummary" type="file" accept=".json,application/json" required></label>'+
      '<button class="primary">Import owner summary</button></form></details>'+
      '<details class="file-review"><summary>Schedule a follow-up review</summary><p>One reminder per project on this browser. Check Evidence to see when it is due. No notifications, server jobs or automatic reads.</p>'+
      '<label class="field">Review in<select id="reminder-time">'+Object.entries(intervals).map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join("")+'</select></label>'+
      '<button onclick="ownerReports.remind()">Set reminder</button> <button onclick="ownerReports.remind(true)">Cancel reminder</button></details>'+
      '<p id="reminder-status" role="status"></p>';
  }
  if(typeof window!=="undefined") window.setInterval(refresh,30000);
  return {rule,native,nativeSegment,systems,required,segmentValid,segmentOf,supports,verify,template,identity,load,download,form,remind,refresh};
})();
if(typeof module!=="undefined") module.exports=ownerReports;
