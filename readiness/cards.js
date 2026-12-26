// No external assets, analytics, automatic sharing or public profiles.
const reviewCards = (() => {
  const home = "https://checklist.dots.to/";
  const formats = ["text","markdown","html"];
  const xml = input => String(input).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
  // Field populations, windows and device segments can change between builds.
  // Never infer a regression or fix from an aggregate field ID.
  const comparableId=id=>!["c162","c163","c164"].includes(id) && !/^c(?:18\d|19\d|20\d|21\d|22[0-8])$/.test(id);
  function summary(data,manual,results) {
    const build = (data.fields.version || "").trim();
    const eligible = results.filter(r=>r.item.severity!=="info" &&
      (r.stale || r.status!=="not_applicable") && /^c\d{3}$/.test(r.item.id));
    const measured = eligible.filter(r=>r.measured && build && !r.stale);
    const confirmed = manual.filter(r=>build && scopeChecks.isCurrent(data,r.id));
    const blockers = eligible.filter(r=>r.item.severity==="blocker" && (r.stale || r.status!=="pass"));
    const open = eligible.filter(r=>!r.stale && ["warning","fail"].includes(r.status));
    const reviewed = rows=>rows.length>0 && rows.every(r=>confirmed.includes(r));
    const milestones = [];
    if (reviewed(manual.filter(r=>r.s.i===4))) milestones.push("Accessibility reviewed");
    for (const [section,label] of [[7,"Website"],[8,"Mobile"],[9,"Desktop"],[10,"Tablet"]]) {
      if (reviewed(manual.filter(r=>r.s.i===section))) milestones.push(label+" checklist reviewed");
    }
    const performance=eligible.filter(r=>["c066","c067","c068","c070","c071"].includes(r.item.id));
    if(performance.length===5 && performance.every(r=>measured.includes(r) && r.status==="pass" &&
        r.finding?.method==="lighthouse" && r.finding.profile===performance[0].finding?.profile &&
        !r.alternatives?.some(a=>!a.stale && a.profile!==r.finding.profile)))
      milestones.push("Lab budgets met");
    const date=new Date().toISOString().slice(0,10);
    return {
      build,date,scope:scopeChecks.scope(data),manual:confirmed.length,manualTotal:manual.length,
      evidenced:measured.length,total:eligible.length,blockers:blockers.length,open:open.length,
      milestones,issues:open.map(r=>r.item.id).filter(comparableId),passed:measured.filter(r=>r.status==="pass").map(r=>r.item.id).filter(comparableId),
    };
  }
  function clean(history) {
    if (!Array.isArray(history)) return [];
    return history.slice(-24).filter(r=>r && typeof r.build==="string" && r.build.length<=100 &&
      typeof r.scope==="string" && r.scope.length<=8192 && /^\d{4}-\d\d-\d\d$/.test(r.date) &&
      ["manual","manualTotal","evidenced","total","open","blockers"].every(k=>Number.isSafeInteger(r[k]) && r[k]>=0 && r[k]<=500) &&
      r.manual<=r.manualTotal && r.evidenced<=r.total && r.open<=r.total && r.blockers<=r.total)
      .map(r=>({build:r.build,scope:r.scope,date:r.date,manual:r.manual,manualTotal:r.manualTotal,
        evidenced:r.evidenced,total:r.total,open:r.open,blockers:r.blockers,
        passed:Array.isArray(r.passed)?r.passed.filter(k=>typeof k==="string" && comparableId(k) && /^c\d{3}$/.test(k)).slice(0,241):[],
        issues:Array.isArray(r.issues)?r.issues.filter(k=>typeof k==="string" && comparableId(k) && /^c\d{3}$/.test(k)).slice(0,241):[]}));
  }
  function format(metrics,options={}) {
    // All public text is constructed from an explicit allowlist. Only an
    // independently typed label can appear. Ignore release and account names.
    const label=(options.label || "").replace(/[^\p{L}\p{M}\p{N} ._+-]/gu,"").trim().slice(0,35) || "Release review";
    const version=options.includeBuild && /^[a-zA-Z0-9._+-]{1,20}$/.test(metrics.build) ? metrics.build : "";
    const title=label+(version?" · "+version:"");
    const evidence=metrics.evidenced+"/"+metrics.total+" evidenced";
    const manual=metrics.manual+"/"+metrics.manualTotal+" manual";
    const unresolved=metrics.blockers+" blockers unresolved · "+metrics.open+" need attention";
    const score=options.score;
    const counts=score ? "Website readiness · "+score.percent+"% · "+score.passed+"/"+score.total+" passed" : options.counts ? evidence+" · "+manual : "Private review · totals withheld";
    const status=score ? score.coverage+"% coverage · "+score.excluded+" excluded · Manual review required" : options.counts ? unresolved : "Review progress only";
    const stamp=score ? "Self-reported automated scan · "+score.date+" UTC" : "Self-reported · selected checks · "+metrics.date;
    const words=[title,counts,status,stamp].join(" · ");
    const text=words+" · Check your own release "+home;
    const markdown="["+words.replace(/([_*])/g,"\\$1")+"]("+home+")";
    const html='<a href="'+home+'" rel="noreferrer noopener">'+xml(words)+' · Check your own release</a>';
    const social=!!options.social;
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+(social?1200:720)+'" height="'+(social?630:270)+
      '" viewBox="0 0 720 '+(social?378:270)+'" role="img" aria-labelledby="title"><title id="title">'+xml(words)+'</title>'+
      '<rect width="100%" height="100%" rx="24" fill="#101e42"/><circle cx="676" cy="27" r="118" fill="#193675"/>'+
      '<g transform="translate(0 '+(social?54:0)+')" font-family="Arial,sans-serif">'+
      '<circle cx="56" cy="51" r="21" fill="#77f3c7"/><path d="M46 51l7 7 14-15" fill="none" stroke="#0c2543" stroke-width="4" stroke-linecap="round"/>'+
      '<text x="90" y="59" font-size="'+(title.length>35?16:23)+'" fill="white" font-weight="700">'+xml(title)+'</text>'+
      '<text x="34" y="118" font-size="29" fill="#91ffdf" font-weight="700">'+xml(counts)+'</text>'+
      '<text x="34" y="155" font-size="20" fill="white">'+xml(status)+'</text>'+
      '<path d="M34 185H686" stroke="#39517e"/><text x="34" y="213" fill="#d2e0ff" font-size="15">'+xml(stamp)+'</text>'+
      '<text x="34" y="241" fill="#a5c9ff" font-size="15">Check your own release · checklist.dots.to</text></g></svg>';
    return {svg,html,text,markdown};
  }
  function current() {return summary(state,rows(),releaseEvidence.results());}
  function save() {
    const record=current();
    if(!record.build || !record.manual) return notify("Add a version and review at least one checklist row for this build.");
    if (!clean([record]).length) return notify("Review scope is too large to save. Shorten the feature list and try again.");
    const history=clean(state.snapshots);
    const earlier=history.find(r=>r.build===record.build);
    if(earlier && !confirm("Update the saved review for this version? This replaces the earlier snapshot.")) return;
    state.snapshots=clean([...history.filter(r=>r.build!==record.build),record]);
    persist();
    render();
    if (!dirty.has(project.id)) notify("Saved a private review snapshot for this version.");
    else if(state.auto===false) notify("Snapshot is unsaved. Use Save now to keep it.");
  }
  function historyView(m) {
    const history=clean(state.snapshots);
    const comparable=history.filter(r=>r.scope===m.scope && r.build!==m.build && r.total===m.total && r.manualTotal===m.manualTotal);
    const prior=comparable.at(-1);
    const best=comparable.reduce((n,r)=>Math.max(n,r.evidenced),0);
    const fixed=prior ? prior.issues.filter(id=>m.passed.includes(id)).length : 0;
    const regressions=prior?m.issues.filter(id=>prior.passed.includes(id)):[];
    const badges=[...m.milestones];
    if(history.length) badges.push("First review recorded");
    if(new Set(history.map(r=>r.build)).size>=3) badges.push("Three versions reviewed");
    const changes=prior ? "Compared with "+esc(prior.build)+" · "+(m.evidenced-prior.evidenced)+" net observations · "+fixed+
      " previous issues now passing · "+(prior.passed.length?
      "previous passes now needing attention "+(regressions.join(", ") || "none"):"no comparable passing IDs")+" · best prior coverage "+best+"/"+m.total : "Save a review, then change the build to compare the same scope.";
    return '<section><h2>Private progress</h2><p>'+m.evidenced+'/'+m.total+' evidenced · '+m.manual+'/'+m.manualTotal+
      ' manually confirmed · '+m.blockers+' unresolved blockers</p><p>'+changes+'</p>'+
      '<p class="milestones">'+badges.map(b=>'<span>'+esc(b)+'</span>').join(" ")+'</p>'+
      '<button data-click="reviewCards-save">Save review snapshot</button><details><summary>How progress works</summary>'+
      '<p>Evidence counts current measurements, including failures. Blockers include unverified critical rows. The attention count overlaps blockers. Field and native metrics are excluded from fix and regression lists because device populations and windows can differ. Optional policy files never earn points. Web and file observations expire after 24 hours or a build change. Review imported evidence again.</p>'+
      '<p>Confirm every row in a platform or accessibility section on this build to earn its milestone. Lab budgets require five current passing observations for loading, layout, blocking, transfer and requests. Saving reviews for one and three distinct versions earns personal milestones. Recording the same version again replaces its snapshot. The last 24 snapshots stay local.</p></details></section>';
  }
  function view() {
    const m=current();
    return '<div class="title"><h1>Review card</h1><button data-click="go" data-arg="5">Evidence</button></div>'+
      '<div class="card-grid"><section><h2>Private preview</h2><p>Choose what to disclose. The card starts without identifiers, version or counts. Downloaded copies cannot be recalled.</p>'+
      '<label class="field">Public label<input id="card-label" maxlength="35" autocomplete="off" placeholder="Release review" data-input="reviewCards-draw"></label>'+
      '<label><input id="card-version" type="checkbox" data-change="reviewCards-draw"> Show version if it is short and uses simple characters</label>'+
      (scanReadiness()?'<label><input id="card-score" type="checkbox" data-change="reviewCards-draw"> Show website score and scan date instead of release counts</label>':"")+
      '<label><input id="card-counts" type="checkbox" data-change="reviewCards-draw"> Show counts and open blockers</label>'+
      '<label><input id="card-social" type="checkbox" data-change="reviewCards-draw"> Social image · 1200 × 630</label>'+
      '<div id="card-preview"></div><label class="field">Copy format<select id="card-format" data-change="reviewCards-draw">'+
      '<option value="text">Accessible text</option><option value="markdown">Markdown</option><option value="html">HTML</option></select></label>'+
      '<textarea aria-label="Public content" id="card-text" readonly></textarea><footer><button class="primary" data-click="reviewCards-copy">Copy</button>'+
      '<button data-click="reviewCards-download">Save SVG</button><button data-click="reviewCards-downloadAlt">Save PNG</button></footer>'+
      '<p>Only the selected text or image leaves this preview when you copy or download it. No posts, tracking or public profiles. Self-reported, unsigned and limited to the selected checks.</p></section>'+
      historyView(m)+'</div>';
  }
  function draw() {
    if (!$("#card-preview")) return;
    const includeScore=$("#card-score")?.checked;
    const score=includeScore ? scanReadiness() : null;
    $("#card-counts").disabled=!!includeScore;
    if(includeScore && !score) {
      $("#card-preview").textContent="Score expired or changed. Uncheck the score or run a new scan.";
      $("#card-text").value="";
      return;
    }
    const art=format(current(),{score,label:$("#card-label").value,includeBuild:$("#card-version").checked,counts:$("#card-counts").checked,social:$("#card-social").checked});
    $("#card-preview").innerHTML=art.svg;
    const history=$(".card-grid > section:last-child");
    if (history) history.outerHTML=historyView(current());
    const choice=$("#card-format").value;
    $("#card-text").value=art[formats.includes(choice)?choice:"text"];
  }
  function verifiedPreview() {
    const previous=$("#card-text").value;
    draw();
    if (!$("#card-text").value) return false;
    if (previous===$("#card-text").value) return true;
    notify("Measurements changed. Review the refreshed preview and try again.");
    return false;
  }
  async function copy() {
    if (!verifiedPreview()) return;
    const field=$("#card-text");
    try {await navigator.clipboard.writeText(field.value);notify("Copied the selected public text.");}
    catch {field.focus();field.select();notify("Use your device’s Copy command on the selected text.");}
  }
  async function download(png) {
    if (!verifiedPreview()) return;
    const source=new Blob([$("#card-preview svg").outerHTML],{type:"image/svg+xml;charset=utf-8"});
    const url=URL.createObjectURL(source);
    let out=url;
    try {
      if(png) {
        const image=new Image();
        image.src=url;
        await image.decode();
        const canvas=document.createElement("canvas");
        canvas.width=image.naturalWidth;
        canvas.height=image.naturalHeight;
        canvas.getContext("2d").drawImage(image,0,0);
        out=URL.createObjectURL(await new Promise(resolve=>canvas.toBlob(resolve,"image/png")));
      }
      const a=document.createElement("a");
      a.href=out;
      a.download="release-review."+(png?"png":"svg");
      a.click();
    } catch {notify("Image export failed. Try the SVG format.");}
    finally {setTimeout(()=>{URL.revokeObjectURL(url);if(out!==url)URL.revokeObjectURL(out);},5000);}
  }
  return {format,summary,clean,view,save,draw,copy,download};
})();
if (typeof module!=="undefined") module.exports=reviewCards;
