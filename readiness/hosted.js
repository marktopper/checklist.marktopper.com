// Owner credentials live outside project storage and sync. A private run
// belongs to this tab, this release and the exact submitted HTTPS URL.
const hostedBrowser = (() => {
  const identity=()=>JSON.stringify([PROJECTS_KEY,project.id,state.websiteUrl,state.fields.version,scopeChecks.confirmationScope(state)]);
  const sessions=new Map();
  const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
  const names={23:"Fragment links",44:"Horizontal overflow",50:"Control names",51:"Field labels",52:"Text contrast",53:"Heading order",54:"Landmarks",55:"ARIA",59:"Image descriptions",60:"Table headers",61:"Caption tracks",73:"Image space"};
  const labels={fail:"Issues",warning:"Review",pass:"Passed",manual:"Review",unavailable:"Unmeasured",not_applicable:"N/A"};
  const current=s=>project && s.identity===identity();
  function draw(s,message) {
    s.message=message;
    if(page!==2 || !current(s)) return;
    const node=document.getElementById("hosted-browser");
    if(node) node.outerHTML=panel();
  }
  function panel() {
    if(location.protocol==="file:") return "";
    const s=sessions.get(identity());
    if(!s && !publicScores.receipt()) return "";
    const rows=s?.records || [];
    return `<section class="hosted" id="hosted-browser">
      <div><h3>Browser check</h3><span>Owner only</span></div>
      <p>Check layout and accessibility on a rendered copy. Private results stay separate from the public score.</p>
      ${!s?.proof && !s?.busy?'<button data-click="hosted-setup">Set up browser check</button>':""}
      ${s?.proof&&!s.busy&&!s.paused?`<p>Set this response header on <strong>${esc(s.url)}</strong> only. Remove it to prevent future runs.</p>
      <label>HTTP response header<input readonly data-click="this-select" value="X-Checklist-Browser: ${s.proof}"></label>
      <label>Viewport size only (desktop Chrome, no touch emulation)<select aria-label="Browser profile">${["mobile","tablet","desktop"].map((p,i)=>`<option value="${p}" ${s.profile===p?"selected":""}>${["Phone · 390 × 844","Tablet · 768 × 1024","Desktop · 1440 × 900"][i]}</option>`).join("")}</select></label>
      <p>Only public pages you control. We recheck robots.txt and the page, then read up to 24 declared same-origin assets. Cloudflare Browser Run executes the snapshot offline. No login, third-party assets or API calls. Single run only.</p>
      <button class="primary" data-click="hosted-start">Verify and run</button>`:""}
      ${s?.paused?'<button data-click="hosted-resume">Resume tracking</button>':""}
      ${s?.job && (s.busy||s.paused)?'<button data-click="hosted-cancel">Cancel browser check</button>':""}
      <p role="status" aria-live="polite">${esc(s?.message||"")}</p>
      ${rows.length?`<h3>${esc(s.profile)} · Browser results</h3>${rows.map(r=>`<details><summary>${names[Number(r.key.slice(1))]}<strong>${labels[r.status]}</strong></summary><p>${esc(r.details)}</p></details>`).join("")}
      <button data-click="hosted-save">Save to Evidence</button>`:""}
    </section>`;
  }
  async function setup() {
    const t=publicScores.receipt();
    if(!t) return notify("Run a fresh website scan in this tab.");
    const s={identity:identity(),url:t.url,busy:true,profile:"mobile"};
    sessions.set(s.identity,s);
    draw(s,"Checking browser availability…");
    try {
      if(!(await api("/api/v2/browser")).enabled) {
        s.busy=false;
        return draw(s,"Hosted checks are disabled on this server. You can import a local browser report in Evidence.");
      }
      if(!current(s)) {sessions.delete(s.identity);return}
      const slot=PROJECTS_KEY+":browser-owner:"+s.url;
      const key=localStorage.getItem(slot)||hex(crypto.getRandomValues(new Uint8Array(32)));
      if(!/^[a-f0-9]{64}$/.test(key)) throw Error();
      localStorage.setItem(slot,key);
      s.proof=hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key+"\n"+s.url)));
      s.key=key;
      s.busy=false;
      draw(s,"");
    } catch {s.busy=false;draw(s,"Setup failed. Check browser storage and try again.")}
  }
  const headers=s=>({Authorization:"Bearer "+s.job.token,"X-Checklist-Report":"2",Accept:"application/json"});
  const endpoint=s=>"/api/v1/scans/"+encodeURIComponent(s.job.id);
  async function poll(s) {
    const job=s.job;
    for(let i=0;i<150;i++){
      await new Promise(resolve=>setTimeout(resolve,2000));
      if(!s.busy || job!==s.job)return;
      const r=await api(endpoint(s),{headers:headers(s)});
      if(!s.busy || job!==s.job)return;
      if(r.id!==s.job.id || r.results?.kind!=="browser")throw Error();
      if(r.status==="completed"){
        try {
          const {rows,time,profile}=r.results;
          if(profile!==s.profile || !Array.isArray(rows) || rows.length!==12 || rows.some(row=>row.profile!==profile || !Object.hasOwn(names,row.id))) throw Error();
          s.records=browserReport.verify({format:"checklist-browser",version:1,build:s.build,target:s.url,time,rows},
            {platforms:["website"],fields:{version:s.build},websiteUrl:s.url}).map(row=>({...row,details:row.details.replace("Review the owner’s local report for affected items.","Inspect this screen size on your site to locate affected items."),source:"Hosted browser",scope:"Offline snapshot · "+profile}));
        } catch {
          s.busy=false;
          return draw(s,"Completed result could not be validated. Check your device clock before starting a new run.");
        }
        s.busy=false;
        return draw(s,"Completed. Review the counts before saving. Human review is still required.");
      }
      if(["failed","cancelled"].includes(r.status)){
        s.busy=false;
        return draw(s,r.error || "Browser check cancelled.");
      }
      draw(s,({queued:"Waiting in the queue…",verifying:"Checking authorization and preparing assets…",rendering:"Rendering the snapshot and checking accessibility…"})[r.results.stage]||"Checking…");
    }
    throw Error();
  }
  async function start() {
    const s=sessions.get(identity()), t=publicScores.receipt();
    if(!t || !s?.proof || s.url!==t.url || !state.fields.version?.trim())return notify("Set a version and run a fresh website scan in this tab.");
    if(s.busy)return;
    const profile=$("#hosted-browser select").value;
    if(!confirm("I control "+t.url+" and authorize one "+profile+" check, including robots.txt, this page, up to 24 same-origin assets and processing by Cloudflare Browser Run. Only submit non-sensitive public content. Counts expire on the server after one hour."))return;
    Object.assign(s,{busy:true,profile,build:state.fields.version,records:null,job:null});
    draw(s,"Submitting browser check…");
    try {
      s.job=await api("/api/v2/scans/"+encodeURIComponent(t.id)+"/browser",{method:"POST",
        headers:{Authorization:"Bearer "+t.token,"X-Browser-Key":s.key,"Content-Type":"application/json",Accept:"application/json"},
        body:JSON.stringify({url:s.url,profile,consent:true})});
      draw(s,"Waiting in the queue…");
      await track(s);
    } catch(error) {
      s.busy=false;
      draw(s,error.code===429?"Too many requests. Wait one minute.":error.code===410?"Run a fresh public scan first.":"Unable to confirm the check. A submitted run may still finish.");
    }
  }
  async function track(s) {
    const job=s.job;
    try {await poll(s)} catch(error) {
      if(job!==s.job || !s.busy)return;
      s.busy=false;
      s.paused=![404,410].includes(error.code);
      draw(s,s.paused?"Tracking interrupted. Resume to check the same run without starting another.":"The private result has expired.");
    }
  }
  function resume() {
    const s=sessions.get(identity());
    if(!s?.paused)return;
    s.paused=false;
    s.busy=true;
    draw(s,"Checking the existing run…");
    return track(s);
  }
  async function cancel() {
    const s=sessions.get(identity());
    if(!s?.job||(!s.busy&&!s.paused))return;
    const job=s.job;
    try {
      const r=await api(endpoint(s),{method:"DELETE",headers:headers(s)});
      if(s.job!==job || (!s.busy && !s.paused))return;
      if(["completed","failed"].includes(r.status)){
        notify("The run finished before cancellation. Checking its result.");
        if(s.paused)resume();
      } else if(r.status==="cancelled"){
        s.busy=s.paused=false;
        draw(s,"Cancelled. Work already dispatched may finish, but its results will be discarded.");
      }
    } catch {notify("Cancellation unconfirmed. Try again.")}
  }
  function save() {
    const s=sessions.get(identity());
    if(!s?.records || !confirm("Replace matching browser measurements for this build and screen size in local Evidence?")) return;
    go(5);
    releaseEvidence.store(s.records);
  }
  return {panel,setup,start,resume,cancel,save};
})();
