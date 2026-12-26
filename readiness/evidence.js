// A private, browser-only set of evidence summaries per project. File contents
// and intermediate document values are discarded as soon as evaluation ends.
const releaseEvidence = (() => {
  const phase = readinessRegister.items;
  const byKey = new Map(phase.map(c=>[c.id,c]));
  const binding=()=>JSON.stringify([project.id,state.fields.version,state.websiteUrl,scopeChecks.confirmationScope(state),scopeChecks.scope(state)]);
  let renderedFor;
  const labels = {
    historical:"Historical",pass:"Passed",fail:"Failed",warning:"Needs review",not_detected:"Not detected",
    unavailable:"Unavailable",skipped:"Skipped",not_applicable:"Not applicable",manual:"Manual",
  };
  const docTypes = {
    securitytxt:"Security contact file · /.well-known/security.txt",
    hackertxt:"Optional testing policy · /hacker.txt",
    sitemap:"Sitemap XML",
  };
  const details = {
    "rollout-start":"Rollout starts", "rollout-end":"Rollout ends",
    "backup-owner":"Backup contact", features:"Features, comma separated",
    "waiver-owner":"Exception owner", "waiver-date":"Exception review date",
    "release-notes":"Release notes, including version",
  };
  const excludedKey=feature=>"exclude-"+feature.toLowerCase().replaceAll(" ","-");
  function exclusions(){
    const features=[...new Set(phase.filter(c=>c.feature!=="Core").map(c=>c.feature))].sort();
    const choices=["desktop","tablet"].flatMap(profile=>ownerReports.systems[profile].map(system=>{
      const key="exclude-"+profile+"-"+system;
      return '<label class="field">'+esc(profile+" · "+system)+'<select name="'+key+'"><option value="">Include in review</option>'+
        '<option value="yes" '+(state.fields[key]==="yes"?"selected":"")+'>Not applicable</option></select></label>';
    })).join("");
    return '<details><summary>Device and desktop systems</summary><p>Choose systems for desktop and tablet releases. Keep at least one per selected platform. Emulation needs physical confirmation.</p>'+choices+'</details>'+
      '<details><summary>Optional features</summary><p>Exclude only features your release does not offer. Enable AI guidance checks separately. This changes evidence totals. Scope changes require manual reconfirmation.</p>'+
      '<label class="field">AI-assisted project<select name="ai-review"><option value="">Off</option><option value="yes" '+(state.fields["ai-review"]==="yes"?"selected":"")+'>Include guidance review</option></select></label>'+
      features.filter(f=>f!=="AI assistance").map(feature=>{
        const key=excludedKey(feature);
        return '<label class="field">'+esc(feature)+'<select name="'+key+'"><option value="">Include in review</option>'+
          '<option value="yes" '+(state.fields[key]==="yes"?"selected":"")+'>Not applicable</option></select></label>';
      }).join("")+'</details>';
  }
  function profile() {
    const fields = {...details};
    for (const k of state.platforms) fields["support-"+k] = types[k]+" · supported versions";
    return '<details><summary>Release evidence settings</summary><p>These details follow your project sync preferences. Keep private information out of notes.</p>'+
      Object.entries(fields).map(([k,label])=>'<label class="field">'+esc(label)+
        '<input type="'+(["rollout-start","rollout-end","waiver-date"].includes(k)?"date":"text")+
        '" maxlength="500" name="'+esc(k)+'" value="'+esc(state.fields[k])+'"></label>').join("")+'</details>'+exclusions();
  }
  function clean(raw) {
    if (!raw || typeof raw!=="object" || Array.isArray(raw)) return {};
    const output={};
    for (const [id,row] of Object.entries(raw)) {
      if (!row || typeof row.key!=="string" || !byKey.has(row.key)) continue;
      const profile=["desktop","mobile","tablet","matrix","unspecified","ios","android","website"].includes(row.profile)?row.profile:null;
      const method=["browser","axe","lighthouse","journey","manifest","owner"].includes(row.method)?row.method:null;
      const segment=typeof row.segment==="string"?row.segment:"";
      if(method==="owner"?!ownerReports.segmentValid(row.key,profile,segment):!!segment) continue;
      const key=method && profile ? [row.key,method,profile,segment].filter(Boolean).join(":") : row.key;
      if (key!==id || !Object.hasOwn(labels,row.status) ||
        typeof row.details!=="string" || row.details.length>1000 ||
        typeof row.source!=="string" || row.source.length>100 ||
        typeof row.scope!=="string" || row.scope.length>140 ||
        !Number.isSafeInteger(row.time) || row.time<0 || row.time>Date.now()+60000 ||
        typeof row.build!=="string" || row.build.length>100 ||
        typeof row.target!=="string" || row.target.length>2048 ||
        (row.target && (!isHttpUrl(row.target)||hasEmbeddedCredentials(row.target)||hasSensitiveUrlSuffix(row.target)))) continue;
      output[id]={key:row.key,segment,binding:typeof row.binding==="string"?row.binding.slice(0,512):null,profile,method,status:row.status,details:row.details,source:row.source,scope:row.scope,
        expiresAt:Number.isSafeInteger(row.expiresAt)?row.expiresAt:null,time:row.time,build:row.build,target:row.target,imported:row.imported===true};
    }
    return output;
  }
  function eligible() {
    return phase.filter(c=>ownerReports.required(c,state.platforms,state.fields).length &&
      (c.feature==="AI assistance"?state.fields["ai-review"]==="yes":
        c.feature==="Core" || state.fields[excludedKey(c.feature)]!=="yes"));
  }
  function results() {
    const day = new Date();
    const localDate = new Date(day - day.getTimezoneOffset()*60000).toISOString().slice(0,10);
    const local=scopeChecks.evaluate(state,rows().map(r=>r.id),localDate,reviewCards.clean(state.snapshots).filter(r=>r.build!==state.fields.version).at(-1)?.scope);
    const saved=clean(state.localEvidence);
    const latest=retainedFindings();
    return eligible().map(item=>{
      const choices=[];
      const projectResult=local.find(c=>c.key===item.id);
      if(projectResult) choices.push({...projectResult,time:Date.now(),stale:false});
      for(const row of latest.filter(c=>c.key===item.id)) {
        // An empty HTML shell cannot establish rendered applicability.
        const status=row.status==="not_applicable" ? "manual" : row.status;
        choices.push({...row,status,source:"Public response",time:row.observedAt*1000});
      }
      for(const record of Object.values(saved).filter(r=>r.key===item.id)) {
        const expired=record.key==="securitytxt" && record.status==="pass" &&
          (!record.expiresAt || record.expiresAt<=Date.now());
        const stale=record.binding!==scopeChecks.confirmationScope(state) || expired || record.imported || !record.build || record.build!==state.fields.version ||
          hasSensitiveUrlSuffix(state.websiteUrl) || record.target!==stripQuery(state.websiteUrl||"") ||
          Date.now()-record.time>86400000;
        const details=expired?"Contact document expiry reached or unknown. Select a current copy.":record.details;
        choices.push({...record,stale,details});
      }
      // Retain simulator observations, but do not let an emulated pass hide
      // physical results, or a stale simulator failure stop a corrected run.
      for(const row of choices.filter(c=>!c.stale && c.segment?.endsWith(" emulated"))) {
        if(choices.some(other=>!other.stale && other.profile===row.profile && other.time>=row.time &&
           other.segment===row.segment.replace(" emulated"," physical"))) row.stale=true;
      }
      const ranking=["fail","warning","unavailable","manual","not_detected","skipped","pass","not_applicable"];
      const neutralHint=r=>item.markupHint && r.status==="manual" &&
        (r.source==="Supplied source" && item.id!=="c023" || r.source==="Public response");
      const priority=r=>neutralHint(r)?ranking.length:ranking.indexOf(r.status);
      choices.sort((a,b)=>Number(!!a.stale)-Number(!!b.stale) || priority(a)-priority(b));
      const finding=choices[0];
      const stale=!!finding?.stale;
      const current=choices.filter(r=>!r.stale);
      const conflict=current.some(r=>r.status==="pass") && current.some(r=>["fail","warning"].includes(r.status));
      // Rendered markup can establish presence, but cannot prove accurate
      // alternatives, cell associations or caption synchronization.
      const rendered=["c059","c060","c061"].includes(item.id)
        ? current.filter(r=>r.method==="browser" && ["desktop","mobile","tablet"].includes(r.profile) && ["pass","fail","warning"].includes(r.status)) : [];
      const remaining=item.phase==="First"?[]:ownerReports.required(item,state.platforms,state.fields)
        .filter(({profile,system})=>!current.some(row=>row.method==="owner" && row.profile===profile &&
          (!system || row.segment.startsWith(system+" ") && !row.segment.endsWith(" emulated"))))
        .map(({profile,system})=>[profile,system].filter(Boolean).join(" "));
      const incomplete=remaining.length>0;
      // A single screen cannot exclude a feature across the release.
      const partialAbsence=finding?.method==="browser" && finding.status==="not_applicable" &&
        (state.platforms.some(p=>p!=="website") || !["mobile","tablet","desktop"].every(profile=>
          current.some(row=>row.method==="browser" && row.profile===profile && row.status==="not_applicable")));
      const status=(partialAbsence || incomplete && finding?.status==="pass") && !stale?"manual":stale?"historical":conflict?"warning":finding?.status || "manual";
      return {item,finding,status,stale,conflict,remaining,rendered,alternatives:choices.slice(1),time:finding?.time,build:finding?.build,
        source:finding?.source || "Manual review",
        measured:item.phase==="First" ? current.some(r=>["pass","fail","warning"].includes(r.status)) :
          !incomplete && current.length>0 && current.every(r=>neutralHint(r)||["pass","fail","warning","not_applicable"].includes(r.status))};
    });
  }
  function store(records) {
    if(renderedFor!==binding()) {update();return false;}
    const time=Date.now();
    if (!state.fields.version?.trim() || (!state.websiteUrl && records.some(r=>r.method!=="owner")) || hasSensitiveUrlSuffix(state.websiteUrl) || hasEmbeddedCredentials(state.websiteUrl))
      return notify("Set the release version and a clean website address in Settings before adding evidence.");
    const next={...clean(state.localEvidence)};
    for(const entry of records) {
      const key=entry.method ? [entry.key,entry.method,entry.profile,entry.segment].filter(Boolean).join(":") : entry.key;
      if(next[key]?.time>entry.time) return notify("A newer observation already exists. Import a current report.");
      next[key]={...entry,binding:scopeChecks.confirmationScope(state),time:entry.time || time,build:state.fields.version || "",target:stripQuery(state.websiteUrl||"")};
    }
    const validated=clean(next);
    if(Object.keys(validated).length!==Object.keys(next).length) return notify("Check your release version and URL before saving evidence.");
    state.localEvidence=validated;
    persist();
    update();
    if (!dirty.has(project.id)) notify("Saved the local summary. File contents were discarded.");
    else if (state.auto===false) notify("Summary is unsaved. Use Save now to keep it.");
    return true;
  }
  async function review(form) {
    const snapshot=[project,state,state.websiteUrl,state.fields.version];
    const id=form.elements.documentType.value, file=form.elements.documentFile.files[0];
    const observed=id==="sitemap"?"supplied":form.elements.observed.value;
    try {
      let text="";
      if (observed==="supplied") {
        if (!file || file.size>(id==="sitemap"?524288:65536))
          return notify("Choose a UTF-8 document within the indicated size limit.");
        text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
      }
      if (!form.isConnected || snapshot[0]!==project || snapshot[1]!==state ||
          snapshot[2]!==state.websiteUrl || snapshot[3]!==state.fields.version) return;
      const records=id==="sitemap" ? publicDocuments.sitemap(text,state.websiteUrl,form.elements.canonical.value) :
        [publicDocuments.review(id,text,state.websiteUrl,observed)];
      if(!store(records)) return;
      form.reset();
      fileMode(form);
      document.getElementById("evidence-search").value="";
      document.getElementById("evidence-state").value="";
      update();
      const entry=document.getElementById("evidence-"+records[0].key);
      if (entry) {entry.open=true;entry.querySelector("summary").focus();}
    } catch { notify("The file could not be read as UTF-8. Choose a complete plain text or XML file."); }
  }
  async function importReport(form) {
    const target=[state,project,state.fields.version,state.websiteUrl];
    const file=form.elements.report.files[0];
    if (!file || file.size>262144) return notify("Choose a browser summary up to 256 KiB.");
    try {
      const doc=JSON.parse(await file.text());
      if (!form.isConnected || target[0]!==state || target[1]!==project ||
        target[2]!==state.fields.version || target[3]!==state.websiteUrl) return;
      const records=browserReport.verify(doc,state);
      if(!confirm("Import "+records.length+" owner-supplied observations for this exact build? Matching local records will be replaced. Nothing is uploaded.")) return;
      if(!store(records)) return;
      form.reset();
    } catch { notify("Invalid summary. Check the target, version, date and browser format."); }
  }
  function originalForm() {
    return '<details class="file-review" data-toggle="clearPreview"><summary>Review original HTML locally</summary>'+
      '<p>Check search and social metadata, copy, links, forms, image descriptions, ARIA references, tables and captions. Paste a complete authorized source with private values removed. No scripts run or links load. Only summaries are saved. Close to clear the preview.</p>'+
      '<form autocomplete="off" data-submit="releaseEvidence-source">'+
      '<label class="field">Intended indexing<select name="intent"><option value="public">Public in search</option><option value="hidden">Exclude from search</option></select></label>'+
      '<label class="field">Original HTML · up to 512 KiB<textarea name="markup" spellcheck="false" maxlength="524288" required></textarea></label>'+
      '<label><input required type="checkbox"> I supplied the full original response for this release</label>'+
      '<button class="primary">Check source locally</button></form><pre style="white-space:pre-wrap;overflow-wrap:anywhere" aria-live="polite"></pre></details>';
  }
  function source(form) {
    const preview=form.nextElementSibling;
    preview.textContent="";
    try {
      const input=form.elements.markup.value;
      if(new TextEncoder().encode(input).length>524288 || !input.trim()) throw Error();
      const output=originalSource.analyze(input,state.websiteUrl,form.elements.intent.value);
      if(!store(output.records)) return;
      preview.textContent="Social preview · text only\n"+Object.entries(output.preview).map(([k,v])=>k+" · "+(v.slice(0,300) || "Not supplied")).join("\n");
      form.reset();
    } catch { notify("Check the original HTML size, encoding and public HTTPS project address."); }
  }
  function reportForm() {
    return '<details class="file-review"><summary>Import an owner-run browser report</summary>'+
      '<p>Use an authorized test build and a sanitized checklist-browser v1 JSON summary. Confirm the URL and version match this release. Results are self-reported, remain local and expire after 24 hours.</p>'+
      '<p>Run the <a href="https://github.com/marktopper/checklist.marktopper.com/blob/main/readiness/README.md#rendered-build-worker" target="_blank" rel="noopener noreferrer">Playwright and axe worker</a> on a trusted local build you control. Import its private summary below. Browser results stay separate from the public badge.</p>'+
      '<form data-submit="releaseEvidence-importReport" ><label class="field">Browser report · 256 KiB maximum<input name="report" type="file" accept=".json,application/json" required></label>'+
      '<button class="primary">Import browser summary</button></form></details>';
  }
  function documentForm() {
    return '<details class="file-review"><summary>Review public documents on this device</summary>'+
      '<p>Choose an authorized local copy. No files are uploaded. Neither document grants permission to test a site. Publication and legal decisions require human review.</p>'+
      '<form data-submit="releaseEvidence-review">'+
      '<label class="field">Document<select name="documentType" data-change="releaseEvidence-fileMode">'+
      Object.entries(docTypes).map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join("")+
      '</select></label><label class="field">Observed status<select name="observed" data-change="releaseEvidence-fileMode">'+
      '<option value="supplied">I have a local copy</option><option value="missing">Missing</option><option value="blocked">Blocked</option><option value="unreachable">Inaccessible</option><option value="unknown">Unverified</option></select></label>'+
      '<label class="field" hidden>Intended canonical URL<input type="url" name="canonical" placeholder="Uses the project URL"></label>'+
      '<label class="field">UTF-8 text up to 64 KiB or XML up to 512 KiB<input name="documentFile" type="file" accept=".txt,.xml,text/plain,application/xml"></label>'+
      '<button class="primary">Review locally</button></form></details>';
  }
  function fileMode(form) {
    const xml=form.elements.documentType.value==="sitemap";
    form.elements.canonical.parentElement.hidden=!xml;
    form.elements.canonical.disabled=!xml;
    form.elements.observed.parentElement.hidden=xml;
    form.elements.documentFile.parentElement.hidden=!xml && form.elements.observed.value!=="supplied";
  }
  function view() {
    renderedFor=binding();
    return '<div class="title"><h1>Release evidence</h1><button data-click="go" data-arg="3">Edit release</button></div>'+
      '<p>Review supporting observations for this build. Only your manual decisions count toward the main checklist.</p>'+
      (web()?documentForm()+originalForm()+reportForm():"")+ownerReports.form()+
      '<div class="filters"><input id="evidence-search" type="search" aria-label="Find evidence" placeholder="Find evidence" data-input="releaseEvidence-update">'+
      '<select aria-label="Evidence status" id="evidence-state" data-change="releaseEvidence-update"><option value="">All statuses</option>'+
      Object.entries(labels).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join("")+'</select></div>'+
      '<p role="status" id="evidence-count"></p><div id="evidence-list"></div>';
  }
  function update() {
    const root=$("#evidence-list");
    if (!root) return;
    if(renderedFor!==binding()) {
      render();
      notify("Release details changed. Select the local evidence for this release again.");
      return;
    }
    ownerReports.refresh();
    const key=$("#evidence-search").value.trim().toLowerCase(),status=$("#evidence-state").value;
    const all=results();
    const display=all.filter(({item,status:s})=>(!status||s===status) &&
      [item.id,item.label,item.expected,item.section].some(v=>v.toLowerCase().includes(key)));
    $("#evidence-count").textContent=display.length+" of "+all.length+" observations · "+all.filter(r=>r.measured).length+" current measurements · "+all.filter(r=>r.rendered.length && !r.measured).length+" partial browser measurements";
    const groups = new Map();
    for(const row of display){
      if(!groups.has(row.item.section)) groups.set(row.item.section,[]);
      groups.get(row.item.section).push(row);
    }
    root.innerHTML=[...groups].map(([heading,items])=>'<section><h2>'+esc(heading)+'</h2>'+items.map(detail).join("")+'</section>').join("") || "<p>No matching evidence.</p>";
  }
  function detail({item,finding,status,stale,source,time,build,alternatives,conflict,remaining,rendered}) {
    const anchor=item.platform==="Mobile and tablet" && !state.platforms.some(p=>p==="ios" || p==="android") ? "10-4" : item.anchor;
    const [section]=anchor.split("-");
    const warning=stale?"Historical or unverified · Observed "+esc(labels[finding.status])+" · ":"";
    return '<details id="evidence-'+item.id+'"><summary>'+esc(item.label)+'<strong class="'+
      (status==="pass"?"Passed":["warning","fail"].includes(status)?"Attention":"")+'">'+esc(labels[status])+'</strong></summary>'+
      '<p><b>'+esc(item.id)+' · '+esc(source)+'</b> · '+esc(item.feature)+'</p>'+
      '<p>'+esc(item.method)+' · '+esc(item.authority)+'</p>'+
      '<p>'+esc(item.expected)+'</p><p class="hint">'+warning+
      esc(finding?.details || "No observation yet. Review the indicated requirement and record the result on its checklist row.")+'</p>'+
      (finding?'<p>'+esc(build || "Unversioned")+" · "+esc(time?new Date(time).toLocaleString():"Time unavailable")+
      " · "+esc(finding.scope || "Submitted page")+'</p>':"")+
      (rendered.length?'<p><b>Rendered markup measured</b> · '+rendered.map(r=>esc(r.profile)+" "+esc(labels[r.status])).join(", ")+'. Confirm accessibility and meaning separately.</p>':"")+
      (remaining.length?'<p>Awaiting owner evidence for '+esc(remaining.join(", "))+'.</p>':"")+
      (conflict?'<p class="warn">Conflicting results. Compare the profiles and sources before confirming.</p>':"")+
      alternatives.map(r=>'<p>'+(r.stale?"Historical · ":"")+esc(r.scope || r.source)+" · "+esc(r.build || "Unversioned")+" · "+
        esc(r.time?new Date(r.time).toLocaleString():"No time")+" · "+esc(r.status)+" · "+esc(r.details)+'</p>').join("")+
      '<p>'+esc(item.impact)+' '+esc(item.uncertainty)+'</p>'+
      '<p>'+esc(item.remediation)+'</p><footer><a target="_blank" rel="noopener noreferrer" href="'+esc(item.guide)+'">Free guide ↗</a>'+
      '<button data-click="group" data-arg="'+section+'" data-anchor="'+anchor+'" >Review checklist row</button></footer>'+
      recommendations.advice(item,finding && {...finding,source},stale || conflict)+'</details>';
  }
  function openItem(id) {
    go(5);
    const entry=document.getElementById("evidence-"+id);
    if(entry) {
      entry.open=true;
      entry.querySelector("summary").focus();
      entry.scrollIntoView({block:"start"});
    }
  }
  return {eligible,store,openItem,view,update,review,source,importReport,fileMode,profile,clean,results};
})();
