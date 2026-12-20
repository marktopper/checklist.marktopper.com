// Owner-run, offline conversion of test outputs. The inputs stay on the CI runner.
// This program never opens a target URL, launches a browser or executes project code.
const fs=require("node:fs");
const path=require("node:path");
const {inspectTrace}=require("./observations.cjs");
const {verify}=require("../readiness/browser-report.js");

function readJson(file) {
  if(!file || !fs.statSync(file).isFile() || fs.statSync(file).size>16*1024*1024) throw Error("Expected a JSON file up to 16 MiB.");
  return JSON.parse(fs.readFileSync(file,"utf8"));
}
function measuredAt(value) {
  const ms=typeof value==="string"?Date.parse(value):NaN;
  if(!Number.isFinite(ms) || ms<=0 || ms>Date.now()) throw Error("Missing or invalid source timestamp.");
  return ms;
}
function aggregate(config,read,details={}) {
  if(config.version!==1 || config.scopeConfirmed!==true || typeof config.build!=="string" || !config.build.trim() || config.build.length>100 || !config.target)
    throw Error("Confirm control, scope and the exact release in the owner manifest.");
  const {build,target,time}=config;
  const rows=[];
  const samples=(id,source,issues,unknown,total,when=time)=>rows.push({id,source,samples:total,issues,unknown,time:when,profile:config.profile || "unspecified"});
  for(const entry of config.observations || []) {
    if(!["browser","journey","manifest"].includes(entry.source) || !Array.isArray(entry.results) || !entry.results.every(v=>["pass","fail","unknown"].includes(v)))
      throw Error("Use one pass, fail or unknown per observation.");
    const count=value=>entry.results.filter(v=>v===value).length;
    samples(entry.id,entry.source,count("fail"),count("unknown"),entry.results.length);
  }
  if(config.trace) {
    const trace=inspectTrace(read(config.trace),config);
    Object.assign(details,trace.privateDetails);
    for(const entry of trace.observations) {
      const count=value=>entry.results.filter(v=>v===value).length;
      rows.push({id:entry.id,source:entry.source,issues:count("fail")+entry.extraIssues,unknown:count("unknown")+entry.extraUnknown,
        samples:entry.results.length+entry.extraUnknown+entry.extraIssues,profile:entry.profile,time:entry.time});
    }
  }
  if(config.axe) {
    const axe=read(config.axe);
    if(axe.url!==target || !["violations","incomplete","passes"].every(k=>Array.isArray(axe[k])))
      throw Error("Unexpected axe target or shape.");
    const rules={
      50:/^(button-name|link-name|input-button-name|input-image-alt|select-name|aria-(?:command|input-field|meter|progressbar|toggle-field|tooltip|treeitem)-name|summary-name)$/,
      51:/^(label|label-title-only|form-field-multiple-labels)$/,
      52:/^color-contrast$/,
      53:/^(heading-order|page-has-heading-one|empty-heading)$/,
      54:/^(landmark-.+|region)$/,
      55:/^aria-(?!command-name).+/,
      58:/^target-size$/,
    };
    for(const [id,re] of Object.entries(rules)) {
      const nodes=type=>axe[type].filter(r=>re.test(r.id)).reduce((acc,r)=>{
        if(!Array.isArray(r.nodes)) throw Error("Missing axe node list.");
        return acc+r.nodes.length;
      },0);
      const issues=nodes("violations"),unknown=nodes("incomplete");
      samples(+id,"axe",issues,unknown,issues+unknown+nodes("passes"),measuredAt(axe.timestamp));
    }
  }
  if(config.lighthouse?.length) {
    if(!Array.isArray(config.lighthouse) || config.lighthouse.length>25) throw Error("Select at most 25 reports.");
    const reports=config.lighthouse.map(read);
    const profile=reports[0].configSettings?.formFactor;
    details.lab=reports.map(r=>({
      profile,
      longTasks:r.audits?.["long-tasks"]?.details?.items?.map(t=>({start:t.startTime,duration:t.duration})),
      shifts:r.audits?.["layout-shifts"]?.details?.items?.map(t=>({score:t.score,element:t.node?.selector})),
    }));
    const runSettings=r=>JSON.stringify([r.lighthouseVersion,r.configSettings?.formFactor,
      r.configSettings?.throttlingMethod,r.configSettings?.throttling,r.configSettings?.screenEmulation]);
    if (reports.some(r=>r.runtimeError || r.requestedUrl!==target || r.finalDisplayedUrl!==target ||
        runSettings(r)!==runSettings(reports[0]) || !r.fetchTime || !Number.isFinite(Date.parse(r.fetchTime))))
      throw Error("Use comparable successful Lighthouse runs for one target and one profile.");
    const times=reports.map(r=>measuredAt(r.fetchTime));
    if(new Set(times).size!==reports.length)
      throw Error("Repeated copies of one lab report cannot establish a median.");
    const audits={66:"largest-contentful-paint",67:"cumulative-layout-shift",68:"total-blocking-time",
      69:"first-contentful-paint",70:"total-byte-weight"};
    for (const [id,limit] of Object.entries(config.budgets || {})) {
      const values=reports.map(r=>id==="71"?r.audits?.["network-requests"]?.details?.items?.length:
        r.audits?.[audits[id]]?.numericValue);
      rows.push({id:+id,source:"lighthouse",values,profile,limit,time:Math.min(...times)});
    }
  }
  const doc={format:"checklist-browser",version:1,build,target,time,rows};
  verify(doc,{fields:{version:build},platforms:["website"],websiteUrl:target});
  return doc;
}

if(require.main===module) {
  const file=path.resolve(process.argv[2]||"browser-manifest.json");
  const config=readJson(file);
  const details={};
  const doc=aggregate(config,name=>readJson(path.resolve(path.dirname(file),name)),details);
  if(process.argv[3]) fs.writeFileSync(process.argv[3],JSON.stringify(details,null,2),{flag:"wx",mode:0o600});
  process.stdout.write(JSON.stringify(doc,null,2)+"\n");
}
module.exports={aggregate};
