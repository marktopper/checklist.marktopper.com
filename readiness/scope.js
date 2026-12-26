const scopeChecks = (() => {
  function validDate(day) {
    return /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) &&
      new Date(day).toISOString().slice(0,10) === day;
  }
  function confirmationScope(data) {
    return JSON.stringify([[...new Set(data.platforms)].sort(),data.fields["scope-revision"] || ""]);
  }
  function preferences(data) {
    return data.platforms.includes("website") ? ["indexIntent","pageKind","videoIntent","siteLanguages"]
      .filter(k=>data.fields[k]).map(k=>[k,data.fields[k]]) : [];
  }
  function decisionScope(data) {
    const choices=preferences(data);
    return choices.length ? JSON.stringify([confirmationScope(data),choices]) : confirmationScope(data);
  }
  function isCurrent(data,id) {
    return !!data.checks[id] && data.fields["confirmed-"+id]===(data.fields.version || "") &&
      data.fields["scope-"+id]===decisionScope(data);
  }
  function evaluate(data,required,today,previous) {
    const f=data.fields;
    const checks=[];
    const values=key=>(f[key]||"").trim();
    function add(number,status,details) {
      checks.push({key:"c0"+number,status,details,source:"Project fields",scope:"Selected platforms",build:f.version || ""});
    }
    const start=values("rollout-start"),end=values("rollout-end"),day=values("date");
    if (!validDate(day)) add(89,"warning","Add a valid target date to coordinate the rollout.");
    else if (!validDate(start)||!validDate(end)) add(89,"manual","Add both dates for the inclusive rollout window.");
    else add(89,start<=day && day<=end ? "pass":"fail","Compare the release date with both ends of the planned window.");
    const owner=values("owner"),backup=values("backup-owner");
    add(90,owner && backup && owner.toLowerCase()!==backup.toLowerCase() ? "pass":"warning",
      "Record two distinct contacts and confirm both are available.");
    const missing=data.platforms.filter(k=>!values("support-"+k));
    add(91,!data.platforms.length?"manual":missing.length?"warning":"pass",
      missing.length?"Record supported versions for "+missing.join(", ")+".":"Confirm that the listed support ranges cover real users.");
    const done=required.filter(id=>data.checks[id]);
    const current=id=>values("version") && isCurrent(data,id);
    const evidenced=done.filter(id=>current(id) && values("note-"+id));
    const stale=done.filter(id=>!current(id));
    add(92,!required.length?"manual":evidenced.length===required.length?"pass":"warning",
      evidenced.length+" of "+required.length+" applicable rows have confirmation and a note for this build. Review note quality manually.");
    add(93,!done.length?"not_applicable":stale.length?"warning":"pass",
      stale.length+" confirmations lack a matching build or scope. Review these decisions again."+ (stale.length?" Rows "+stale.slice(0,12).join(", "):""));
    const waiver=values("exceptions"),review=values("waiver-date");
    add(94,!waiver?"not_applicable":!values("waiver-owner") || !validDate(review) || review<today ? "warning":"manual",
      !waiver?"No exception recorded.":"Check the owner, future review date and rationale for every exception with a reviewer.");
    const version=values("version"),notes=values("release-notes");
    const references=version && notes.split(/\s+/).some(word=>word===version||word==="v"+version);
    add(95,!references || notes.length<=version.length+2?"warning":"manual",
      "Include the exact version and review the user-facing changes. A version match alone cannot confirm completeness.");
    const now=scope(data);
    add(96,!previous?"manual":previous===now?"pass":"warning",!previous?"Save a release snapshot to establish a comparison.":previous===now?"Same platform and feature selection as the previous snapshot.":"Scope changed. Review the support matrix and applicable checks before release.");
    return checks;
  }
  function scope(data,includePreferences=true) {
    let site="";
    if (data.platforms.includes("website") && data.websiteUrl) {
      try {
        const url=new URL(data.websiteUrl);
        if (!url.search && !url.hash && !url.username && !url.password) site=url.origin+url.pathname;
      } catch {}
    }
    const exclusions=Object.keys(data.fields).filter(k=>(k==="ai-review" || k.startsWith("exclude-")) && data.fields[k]==="yes").sort();
    return JSON.stringify([site,[...new Set(data.platforms)].sort(),[...new Set((data.fields.features || "").split(",").map(x=>x.trim()).filter(Boolean))].sort(),...exclusions,...(includePreferences?preferences(data):[])]);
  }
  return {evaluate,scope,isCurrent,confirmationScope,decisionScope};
})();
if (typeof module !== "undefined") module.exports = scopeChecks;
