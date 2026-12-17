const sections = [
  { title: "Scope & readiness", description: "Agree on what is shipping, who owns it, and what would stop the release.", items: [
    ["Release scope, user impact, and known limitations are documented."], ["Acceptance criteria and release-blocking defects are agreed by product and engineering."], ["Supported browsers, operating systems, device classes, locales, and regions are listed."], ["Third-party services, SDKs, APIs, and operational owners are identified."], ["Required regulatory, contractual, marketplace, and organizational approvals are complete."], ["Release notes, support instructions, and internal communications are ready."], ["A named release owner and an on-call contact are available during rollout."]]},
  { title: "Code, build & supply chain", description: "Make sure the tested artifact is the artifact you intend to ship.", items: [
    ["Release is built from the intended reviewed commit or tag using a clean, reproducible pipeline."], ["Required code review, CI checks, static analysis, and automated tests have passed."], ["Production build has no debug menus, test accounts, sample data, or development endpoints."], ["Dependencies, SDKs, plugins, and base images have been reviewed for known vulnerabilities."], ["Software bill of materials or dependency inventory is available where policy or customers require it."], ["Secrets are not embedded in source, client bundles, packages, logs, or build artifacts."], ["Signing keys, certificates, entitlements, identifiers, and version numbers are correct and access is restricted."], ["Artifacts are traceable to the build that was tested; license and attribution requirements are met."]]},
  { title: "Quality & compatibility", description: "Exercise critical paths and the real devices, browsers, and upgrade paths you support.", items: [
    ["Critical user journeys pass on the release candidate, including sign-in and core tasks."], ["Validation, empty, loading, success, timeout, offline, retry, and error states work as intended."], ["Data changes, migrations, imports/exports, and version compatibility have been checked."], ["Release candidate has been tested across supported devices, OS versions, screen sizes, and browsers."], ["Upgrade from the previous production version and first-run experience have been checked."], ["Time zones, daylight saving, formats, localization, long text, and RTL layouts have been checked where supported."], ["Network loss, slow connections, low storage, interrupted operations, and background/resume behavior are checked where relevant."], ["No known release-blocking crash, data-loss, security, or accessibility defect remains."]]},
  { title: "Security & privacy", description: "Review changed paths, data flows, user choices, and recovery rights.", items: [
    ["Threats and sensitive data flows have been reviewed; protected actions are authorized server-side."], ["Authentication, session expiry/revocation, password reset, MFA, and account recovery work where offered."], ["Transport uses current TLS; sensitive data is protected at rest and excluded from URLs and unnecessary logs."], ["Input validation, output encoding, access control, rate limits, and abuse protections are checked for changed paths."], ["Website security headers and browser policies are configured appropriately."], ["Local storage, deep links, app permissions, inter-process boundaries, and file handling are reviewed where applicable."], ["Production data is not used in test environments unless approved, minimized, and protected."], ["Collection and sharing match privacy notices; consent and permission prompts are contextual."], ["Retention, export, correction, and deletion flows work, including account deletion where users can create accounts."], ["Privacy policy, terms, support contact, cookie controls, and subprocessor disclosures are current and reachable."], ["A security contact and vulnerability-reporting process are available."]]},
  { title: "Accessibility & experience", description: "Test with people and settings that reveal whether every key task is actually usable.", items: [
    ["Key workflows work with keyboard-only navigation on web/desktop and assistive technology on apps."], ["Screen-reader names, roles, values, focus order, announcements, and modal behavior are checked."], ["Text resize, zoom, contrast, non-color cues, visible focus, reduced motion, and touch target size are checked."], ["Images, charts, audio, and video have appropriate text alternatives, captions, or transcripts."], ["Forms clearly identify required fields, errors, instructions, and recovery paths."], ["Accessibility is reviewed against the product's target, such as WCAG 2.2 AA for web; manual checks supplement automation."], ["Layout and interaction work on narrow, wide, and rotated screens with supported input methods."]]},
  { title: "Performance & operations", description: "Know what healthy looks like and how the team will notice trouble.", items: [
    ["Load, startup, interaction, memory, battery, and network use meet agreed budgets on representative devices."], ["Web Core Web Vitals are measured for key pages in field data where available; regressions have an owner."], ["Capacity and load tests cover expected peak use and scaling limits for changed services."], ["Timeouts, retries, queues, circuit breakers, quotas, and graceful degradation behave safely under failure."], ["Health checks, dashboards, logs, traces, crash reporting, and actionable alerts are enabled."], ["Monitoring excludes secrets and unnecessary personal data; retention and access are appropriate."], ["Backup and restore procedures are documented, and restore has been demonstrated at an appropriate interval."], ["Schema changes have a rollback or rehearsed forward-recovery plan."], ["Feature flags and remote configuration have safe defaults, owners, and a tested disable path where used."], ["Support and incident responders know how to identify the release and find its runbook."]]},
  { title: "Environment & change", description: "Prepare production, data, and the rollout controls before the first user sees the release.", items: [
    ["Production variables, domains, API endpoints, OAuth redirects, webhooks, and allowlists are correct."], ["DNS, TLS certificates, CDN/cache rules, CORS, email delivery, and redirects are verified for changed routes."], ["Production integrations use the intended accounts and keys; sandbox credentials are not active."], ["Migrations are reviewed for runtime, locks, volume, idempotency, and recovery."], ["A current backup or snapshot and restore access are available before risky data changes."], ["Rollout strategy, blast radius, success metrics, stop conditions, and recovery steps are explicit."], ["Scheduled jobs, queues, background workers, and event consumers are ready."], ["Maintenance window and user notice are arranged if service interruption requires them."]]},
  { title: "Website", tag: "WEB", platforms: ["website"], description: "Use when releasing a website or web app.", items: [
    ["Production pages, navigation, forms, search, authentication, and important links work in supported browsers."], ["Responsive layouts, browser back/forward, refresh, and direct deep links work."], ["HTTPS, canonical host, redirects, error pages, robots rules, sitemap, and canonical metadata are correct."], ["Search/social metadata, favicon, app icons, structured data, and production copy are final and accurate."], ["Cookie consent, analytics, advertising pixels, and tags respect user choices and applicable requirements."], ["Cache invalidation, service worker/PWA updates, offline fallback, and stale asset handling are checked if used."], ["No source maps, debug endpoints, directory listings, or unintended private files are publicly exposed."], ["Key pages are checked for indexability, broken links, and production performance."]]},
  { title: "Mobile app", tag: "IOS · ANDROID", platforms: ["ios", "android"], description: "Use when releasing to the Apple App Store or Google Play.", items: [
    ["Production-signed package installs, launches, upgrades, and operates on supported OS versions and device types."], ["Store listing, screenshots, icons, age/content ratings, regions, pricing, release notes, and support/privacy URLs are final."], ["Store privacy and data-safety declarations match app and SDK behavior."], ["Permission declarations match actual use; denied permissions leave a reasonable path forward."], ["In-app purchases, subscriptions, restore flows, entitlements, and environment configuration are validated where used."], ["Push notifications, app links, deferred links, extensions, and background tasks work where offered."], ["Crash reporting and analytics use production configuration and collect only disclosed data."], ["Review notes contain working demo access and steps; review backend services will remain available."], ["TestFlight or Play testing feedback and pre-launch reports were reviewed; material issues are resolved."], ["Store rollout is staged or phased where appropriate, with monitoring and stop criteria."]]},
  { title: "Desktop app", tag: "DESKTOP", platforms: ["desktop"], description: "Use when releasing a Windows, macOS, or Linux application.", items: [
    ["Installer or package is signed/notarized as required and publisher identity is verified by the OS."], ["Fresh install, upgrade, uninstall, repair, and rollback work on supported OS versions and architectures."], ["File associations, protocol handlers, auto-start, network prompts, and OS permissions are intentional."], ["Auto-update verifies authenticity, handles interruption, and provides a safe recovery path."], ["App data, logs, caches, and settings use appropriate OS locations and remain protected."], ["Accessibility is checked with native screen readers, keyboard navigation, high contrast, and display scaling."], ["Offline work and reconnection are checked if users may work without a network."], ["System requirements, release notes, signing identity, and uninstall/support instructions are published."]]},
  { title: "Tablet & large screens", tag: "TABLET", platforms: ["tablet"], description: "Use when tablets, foldables, or resizable layouts are supported.", items: [
    ["Layouts use large displays well and remain usable in portrait and landscape."], ["Split view, multi-window, resizable windows, external keyboard, pointer, and stylus work where supported."], ["Foldable hinge and device posture behavior are checked if supported."], ["Touch targets and one-handed reach remain practical on intended device sizes."], ["Store compatibility and screenshots accurately represent the tablet experience."]]},
  { title: "Release & follow-up", description: "Observe the rollout, capture what happened, and clean up temporary access.", items: [
    ["Go/no-go confirms critical checks passed or accepted exceptions have a named owner."], ["Release artifact, version, and rollout settings are double-checked before publishing."], ["Support and stakeholders have release notes or internal communication as appropriate."], ["Production smoke tests pass after rollout, including sign-in and key user journeys."], ["Errors, crashes, latency, resource use, core metrics, and support reports are watched during the observation window."], ["Stop conditions trigger a pause, rollback, or mitigation with a named decision maker."], ["Customer reports and incidents are triaged and communicated."], ["Outcome, exceptions, incidents, and follow-up work are recorded."], ["Temporary flags, access grants, test data, and credentials are removed or rotated when no longer needed."]]},
];

const STORAGE_KEY = "release-checklist-v1";
const PROJECTS_KEY = "release-checklist-projects-v1";
const ACTIVE_PROJECT_KEY = "release-checklist-active-project-v1";
const checklist = document.querySelector("#checklist");
const nav = document.querySelector("#section-nav");
const fields = ["product", "version", "owner", "decision", "decision-maker", "release-window", "exceptions"];
const unsavedProjects=new Set();
let websiteScanServiceReady=false;
let websiteHealthCheckId=0;

function loadState(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY))||{checks:{},fields:{}}}catch{return{checks:{},fields:{}}}}
function blankState(){return{platforms:[],checks:{},fields:{}}}
function loadProjects(){try{const store=JSON.parse(localStorage.getItem(PROJECTS_KEY));if(store&&Array.isArray(store.projects)&&store.projects.length)return store.projects}catch{}const old=loadState();const migrated={...blankState(),...old,platforms:Array.isArray(old.platforms)?old.platforms:[]};return[{id:makeId(),name:migrated.fields?.product||"My first project",updatedAt:new Date().toISOString(),data:migrated}]}
function makeId(){return globalThis.crypto?.randomUUID?.()||`project-${Date.now()}-${Math.random().toString(16).slice(2)}`}
const projects=loadProjects();projects.forEach(project=>{project.data=sanitizeWebsiteFields(project.data)});let activeProjectId=(()=>{try{const id=localStorage.getItem(ACTIVE_PROJECT_KEY);return projects.some(project=>project.id===id)?id:projects[0].id}catch{return projects[0].id}})();let state=projects.find(project=>project.id===activeProjectId).data;state={...blankState(),...state,platforms:Array.isArray(state.platforms)?state.platforms:[],checks:state.checks||{},fields:state.fields||{}};projects.find(project=>project.id===activeProjectId).data=state;
function copyProjectData(data){return JSON.parse(JSON.stringify(data??{}))}
function sameValue(left,right){return JSON.stringify(left)===JSON.stringify(right)}
function mergeProjectData(base,local,remote){const merged={...remote};const targetChanged=!sameValue(local?.websiteUrl,base?.websiteUrl)||!sameValue(remote?.websiteUrl,base?.websiteUrl);const scanKeys=["websiteUrl","websiteRequestId","websiteScan","websiteReport"];const localScanChanged=scanKeys.some(key=>!sameValue(local?.[key],base?.[key]));const remoteScanChanged=scanKeys.some(key=>!sameValue(remote?.[key],base?.[key]));const localTargetChanged=!sameValue(local?.websiteUrl,base?.websiteUrl);if(localTargetChanged||(localScanChanged&&!remoteScanChanged)){for(const key of scanKeys){if(Object.prototype.hasOwnProperty.call(local||{},key))merged[key]=local[key];else delete merged[key]}}const scanKeySet=new Set(scanKeys);for(const key of new Set([...Object.keys(base||{}),...Object.keys(local||{})])){if(scanKeySet.has(key))continue;if(key==="checks"||key==="fields"){const basePart=base?.[key]||{},localPart=local?.[key]||{},mergedPart={...(remote?.[key]||{})};for(const itemKey of new Set([...Object.keys(basePart),...Object.keys(localPart)])){if(sameValue(localPart[itemKey],basePart[itemKey]))continue;if(Object.prototype.hasOwnProperty.call(localPart,itemKey))mergedPart[itemKey]=localPart[itemKey];else delete mergedPart[itemKey]}merged[key]=mergedPart;continue}if(!sameValue(local?.[key],base?.[key])){if(Object.prototype.hasOwnProperty.call(local||{},key))merged[key]=local[key];else delete merged[key]}}if(targetChanged){const websiteIndex=sections.findIndex(section=>section.title==="Website");merged.checks={...(merged.checks||{})};for(let index=0;index<sections[websiteIndex].items.length;index++){const checkKey=`${websiteIndex}-${index}`,winner=localTargetChanged?local?.checks:remote?.checks;if(Object.prototype.hasOwnProperty.call(winner||{},checkKey))merged.checks[checkKey]=winner[checkKey];else delete merged.checks[checkKey]}}return merged}
const projectSnapshots=new Map(projects.map(project=>[project.id,{data:copyProjectData(project.data),updatedAt:project.updatedAt}]));
function persistProjects(projectId=activeProjectId,replace=false){const project=projects.find(item=>item.id===projectId);project.data=sanitizeWebsiteFields(project.data);let merged=projects;try{const stored=JSON.parse(localStorage.getItem(PROJECTS_KEY));if(Array.isArray(stored?.projects)){merged=stored.projects.slice();const index=merged.findIndex(item=>item.id===projectId);if(index>=0){const remote=merged[index],snapshot=projectSnapshots.get(projectId);if(snapshot&&remote.updatedAt!==snapshot.updatedAt&&!replace)project.data=mergeProjectData(snapshot.data,project.data,remote.data);project.updatedAt=new Date().toISOString();merged[index]=project}else merged.push(project)}}catch{}localStorage.setItem(PROJECTS_KEY,JSON.stringify({version:1,projects:merged}));projectSnapshots.set(projectId,{data:copyProjectData(project.data),updatedAt:project.updatedAt});if(projectId===activeProjectId)state=project.data}
function saveProject(projectId,data){const project=projects.find(item=>item.id===projectId);if(!project)return;project.data=data;project.updatedAt=new Date().toISOString();try{persistProjects(projectId);unsavedProjects.delete(projectId)}catch{unsavedProjects.add(projectId);if(projectId===activeProjectId){window.clearTimeout(saveState.timer);document.querySelector("#saved-status").textContent="Not saved · browser storage unavailable"}}}
function saveState(){const status=document.querySelector("#saved-status");const project=projects.find(item=>item.id===activeProjectId);project.data=state;project.updatedAt=new Date().toISOString();try{persistProjects();state=project.data;unsavedProjects.delete(activeProjectId);window.clearTimeout(saveState.timer);status.textContent="Saved just now";saveState.timer=window.setTimeout(()=>status.textContent="Saved in this browser",1200);return state}catch{unsavedProjects.add(activeProjectId);window.clearTimeout(saveState.timer);status.textContent="Not saved · browser storage unavailable";return null}}
try{if(!localStorage.getItem(PROJECTS_KEY))persistProjects()}catch{unsavedProjects.add(activeProjectId);document.querySelector("#saved-status").textContent="Not saved · browser storage unavailable"}

function refreshProjectPicker(){const picker=document.querySelector("#project-select");picker.replaceChildren(...projects.map(project=>{const option=document.createElement("option");option.value=project.id;option.textContent=project.name;option.selected=project.id===activeProjectId;return option}))}
function restoreActiveProject(){const project=projects.find(item=>item.id===activeProjectId);state={...blankState(),...project.data,platforms:Array.isArray(project.data.platforms)?project.data.platforms:[],checks:project.data.checks||{},fields:project.data.fields||{}};project.data=state;fields.forEach(id=>{const element=document.getElementById(id);if(element)element.value=state.fields[id]||""});document.querySelectorAll(".type-option input").forEach(input=>input.checked=state.platforms.includes(input.value));document.querySelectorAll("[data-check]").forEach(box=>{box.checked=Boolean(state.checks[box.dataset.check]);box.closest(".check-row").classList.toggle("is-checked",box.checked)});updateVisibility();wireWebsiteScanner();window.clearTimeout(saveState.timer);document.querySelector("#saved-status").textContent=unsavedProjects.has(activeProjectId)?"Not saved · browser storage unavailable":"Saved in this browser"}

refreshProjectPicker();document.querySelector("#project-select").addEventListener("change",event=>{activeProjectId=event.target.value;restoreActiveProject();try{localStorage.setItem(ACTIVE_PROJECT_KEY,activeProjectId)}catch{}});
window.addEventListener("storage",event=>{if(event.key!==PROJECTS_KEY||!event.newValue)return;try{const incoming=JSON.parse(event.newValue);if(!Array.isArray(incoming.projects))return;let activeChanged=false;incoming.projects.forEach(remote=>{const safeRemote={...remote,data:sanitizeWebsiteFields(remote.data)};const index=projects.findIndex(local=>local.id===safeRemote.id);if(index<0){projects.push(safeRemote);projectSnapshots.set(safeRemote.id,{data:copyProjectData(safeRemote.data),updatedAt:safeRemote.updatedAt})}else if(!unsavedProjects.has(safeRemote.id)&&typeof safeRemote.updatedAt==="string"&&safeRemote.updatedAt>projects[index].updatedAt){projects[index]=safeRemote;projectSnapshots.set(safeRemote.id,{data:copyProjectData(safeRemote.data),updatedAt:safeRemote.updatedAt});if(safeRemote.id===activeProjectId)activeChanged=true}});refreshProjectPicker();if(activeChanged){const focusedId=document.activeElement?.id;const focusedSelection=focusedId&&typeof document.activeElement.selectionStart==="number"?[document.activeElement.selectionStart,document.activeElement.selectionEnd]:null;restoreActiveProject();renderChecklist();if(focusedId){const replacement=document.getElementById(focusedId);replacement?.focus();if(focusedSelection&&typeof replacement?.setSelectionRange==="function")replacement.setSelectionRange(...focusedSelection)}window.clearTimeout(saveState.timer);document.querySelector("#saved-status").textContent="Updated in another tab"}}catch{}});
const projectDialog=document.querySelector("#project-dialog");document.querySelector("#new-project").addEventListener("click",()=>{document.querySelector("#project-name").value="";projectDialog.showModal();document.querySelector("#project-name").focus()});document.querySelector("#cancel-project").addEventListener("click",()=>projectDialog.close());document.querySelector("#confirm-project").addEventListener("click",()=>{const name=document.querySelector("#project-name").value.trim();if(!name){document.querySelector("#project-name").focus();return}const project={id:makeId(),name,updatedAt:new Date().toISOString(),data:blankState()};projects.push(project);activeProjectId=project.id;try{localStorage.setItem(ACTIVE_PROJECT_KEY,activeProjectId)}catch{}refreshProjectPicker();restoreActiveProject();saveState();projectDialog.close()});document.querySelector("#project-name").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();document.querySelector("#confirm-project").click()}});

function sanitizeWebsiteFields(data){const safe={...blankState(),...(data&&typeof data==="object"&&!Array.isArray(data)?data:{})};if(hasEmbeddedCredentials(safe.websiteUrl))safe.websiteUrl="";if(hasEmbeddedCredentials(safe.websiteReport?.requested_url)||hasEmbeddedCredentials(safe.websiteReport?.final_url))safe.websiteReport=null;return safe}
function hasEmbeddedCredentials(value){if(typeof value!=="string")return false;if(/^(?:https?:)?\/\/[^/?#]*@/i.test(value)||/^https?:[^/?#]*@/i.test(value))return true;try{const parsed=new URL(value);return Boolean(parsed.username||parsed.password)}catch{return false}}
function containsCredentialUrl(value){if(typeof value!=="string")return false;return(value.match(/https?:\/\/[^\s"'<>]+/gi)||[]).some(hasEmbeddedCredentials)}
function hasQueryString(value){try{return Boolean(new URL(value).search)}catch{return false}}
function hasSensitiveUrlSuffix(value){if(typeof value==="string"&&/[?#]/.test(value))return true;try{const url=new URL(value);return Boolean(url.search||url.hash)}catch{return false}}
function containsUrlQuery(value){if(typeof value==="string"){const urls=value.match(/https?:\/\/[^\s"'<>]+/gi)||[];return urls.some(hasSensitiveUrlSuffix)}if(Array.isArray(value))return value.some(containsUrlQuery);if(value&&typeof value==="object")return Object.values(value).some(containsUrlQuery);return false}
function isHttpUrl(value){if(typeof value!=="string"||value.length>2048||!/^https?:\/\//i.test(value))return false;try{const parsed=new URL(value);return ["http:","https:"].includes(parsed.protocol)&&Boolean(parsed.hostname)&&!parsed.username&&!parsed.password}catch{return false}}
function scanTargetKey(value){try{const url=new URL(value);url.username="";url.password="";return url.href}catch{return null}}
function stripQuery(value){try{const url=new URL(value);url.search="";url.hash="";return url.href}catch{return value}}
function sameWebsiteTarget(left,right){const a=scanTargetKey(left),b=scanTargetKey(right);return a!==null&&a===b}
function samePageTarget(left,right){try{const a=new URL(left),b=new URL(right);a.username=b.username="";a.password=b.password="";return a.href===b.href}catch{return left===right}}
function normalizeReport(report){if(report==null)return null;if(!report||typeof report!=="object"||!Array.isArray(report.checks)||report.checks.length>30||!isHttpUrl(report.requested_url)||!isHttpUrl(report.final_url)||(report.target_url!=null&&!isHttpUrl(report.target_url)))throw new Error("Unsupported checklist project file.");const statuses=new Set(["pass","fail","warning","manual","needs_attention"]);const checks=report.checks.map(item=>{if(!item||typeof item!=="object"||typeof item.label!=="string"||typeof item.details!=="string"||!statuses.has(item.status)||item.label.length>160||item.details.length>32768||containsCredentialUrl(item.label)||containsCredentialUrl(item.details)||(item.evidence!=null&&typeof item.evidence!=="string")||(typeof item.evidence==="string"&&containsCredentialUrl(item.evidence))||(item.guide_url!=null&&!isHttpUrl(item.guide_url)))throw new Error("Unsupported checklist project file.");return{key:typeof item.key==="string"?item.key.slice(0,100):"",label:item.label,details:item.details,status:item.status,evidence:typeof item.evidence==="string"?item.evidence.slice(0,32768):null,guide_url:isHttpUrl(item.guide_url)?item.guide_url:null}});return{requested_url:stripQuery(report.requested_url),final_url:stripQuery(report.final_url),...(typeof report.target_url==="string"?{target_url:report.target_url}:{}),requested_url_redacted:report.requested_url_redacted===true,final_url_redacted:report.final_url_redacted===true,checked_at_unix:Number.isFinite(Number(report.checked_at_unix))?Number(report.checked_at_unix):null,checks,historical:report.historical===true}}
function normalizeProjectData(data){if(!data||typeof data!=="object"||Array.isArray(data))throw new Error("Unsupported checklist project file.");const validPlatforms=new Set(["website","ios","android","desktop","tablet"]);if(!Array.isArray(data.platforms)||data.platforms.some(value=>!validPlatforms.has(value)))throw new Error("Unsupported checklist project file.");const allowedChecks=new Set(sections.flatMap((section,si)=>section.items.map((_,ii)=>`${si}-${ii}`)));if(!data.checks||typeof data.checks!=="object"||Array.isArray(data.checks)||Object.entries(data.checks).some(([key,value])=>!allowedChecks.has(key)||typeof value!=="boolean"))throw new Error("Unsupported checklist project file.");if(data.fields!=null&&(!data.fields||typeof data.fields!=="object"||Array.isArray(data.fields)||Object.values(data.fields).some(value=>typeof value!=="string")))throw new Error("Unsupported checklist project file.");if(data.websiteUrl!=null&&(typeof data.websiteUrl!=="string"||data.websiteUrl.length>2048||hasEmbeddedCredentials(data.websiteUrl)||data.websiteUrl!==""&&!isHttpUrl(data.websiteUrl)))throw new Error("Imported website URLs must be valid HTTP or HTTPS addresses without credentials.");const websiteUrl=typeof data.websiteUrl==="string"?data.websiteUrl:"";let websiteReport=normalizeReport(data.websiteReport);const reportMismatch=Boolean(websiteReport&&(!websiteReport.target_url||scanTargetKey(websiteReport.target_url)!==scanTargetKey(websiteUrl)||scanTargetKey(stripQuery(websiteReport.target_url))!==scanTargetKey(websiteReport.requested_url)));if(reportMismatch)websiteReport=null;const checks={...data.checks};if(reportMismatch){const websiteIndex=sections.findIndex(section=>section.title==="Website");sections[websiteIndex].items.forEach((_,index)=>delete checks[`${websiteIndex}-${index}`])}return{...sanitizeWebsiteFields({...blankState(),platforms:data.platforms,checks,fields:data.fields||{},websiteUrl,websiteReport,websiteScan:null}),websiteScan:null}}
document.querySelector("#export-project").addEventListener("click",()=>{const project=projects.find(item=>item.id===activeProjectId);if((hasSensitiveUrlSuffix(project.data.websiteUrl)||containsUrlQuery(project.data.websiteReport))&&!window.confirm("This project includes website URLs with query strings or fragments that may contain private tokens or other secrets. The export includes the URL and scan evidence. Continue only if you are comfortable sharing it."))return;let portableData;try{portableData=normalizeProjectData(sanitizeWebsiteFields({...project.data,websiteScan:null,websiteRequestId:null}))}catch{document.querySelector("#saved-status").textContent="This project contains unsupported data and could not be exported.";return}const portable={name:project.name,data:portableData};const contents=JSON.stringify({format:"release-checklist-project",version:1,project:portable},null,2);if(new Blob([contents]).size>2*1024*1024){document.querySelector("#saved-status").textContent="Project export exceeds the 2 MiB import limit.";return}const url=URL.createObjectURL(new Blob([contents],{type:"application/json"}));const link=document.createElement("a");link.href=url;link.download=`${project.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")||"release-project"}.json`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)});
document.querySelector("#import-project").addEventListener("click",()=>document.querySelector("#import-file").click());document.querySelector("#import-file").addEventListener("change",async event=>{const file=event.target.files?.[0];if(!file)return;try{if(file.size>2*1024*1024)throw new Error("Project file is larger than 2 MiB.");const parsed=JSON.parse(await file.text());const imported=parsed?.format==="release-checklist-project"&&parsed.version===1?parsed.project:null;if(!imported||typeof imported.name!=="string"||!imported.data)throw new Error("Unsupported checklist project file.");const hadReport=Boolean(imported.data.websiteReport);const data=normalizeProjectData(imported.data);const reportOmitted=hadReport&&!data.websiteReport;if(data.websiteReport)data.websiteReport={...data.websiteReport,historical:true};const project={id:makeId(),name:imported.name.trim().slice(0,80)||"Imported project",updatedAt:new Date().toISOString(),data};projects.push(project);activeProjectId=project.id;try{localStorage.setItem(ACTIVE_PROJECT_KEY,activeProjectId)}catch{}refreshProjectPicker();restoreActiveProject();const saved=saveState();if(saved&&reportOmitted)document.querySelector("#saved-status").textContent="Imported project; scan evidence for a different URL was omitted."}catch(error){document.querySelector("#saved-status").textContent=error instanceof SyntaxError?"Could not read project file":error.message==="Project file is larger than 2 MiB."?error.message:"Unsupported project file"}finally{event.target.value=""}});

const checkModes={
  "1-3":{label:"Manual confirmation",resource:{label:"Dependabot guide",href:"https://docs.github.com/en/code-security/getting-started/dependabot-quickstart-guide"}},
  "3-2":{label:"Manual confirmation",resource:{label:"OWASP TLS guide",href:"https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html"}},
  "4-5":{label:"Manual confirmation",resource:{label:"WCAG quick reference",href:"https://www.w3.org/WAI/WCAG22/quickref/"}},
  "5-1":{label:"Manual confirmation",resource:{label:"Web Vitals guide",href:"https://web.dev/articles/vitals"}},
  "5-4":{label:"Manual confirmation",resource:{label:"Sentry docs",href:"https://docs.sentry.io/"}},
  "7-1":{label:"Manual confirmation",resource:{label:"Responsive design guide",href:"https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Responsive_Design"}},
  "7-2":{label:"Partial URL scan + manual review",resource:{label:"OWASP security headers",href:"https://owasp.org/www-project-secure-headers/"}},
  "7-3":{label:"Partial scan + content review",resource:{label:"Metadata guide",href:"https://developers.google.com/search/docs/appearance/title-link"}},
  "7-6":{label:"Manual confirmation",resource:{label:"OWASP testing guide",href:"https://owasp.org/www-project-web-security-testing-guide/"}},
  "8-0":{label:"Manual confirmation",resource:{label:"Apple app signing",href:"https://developer.apple.com/support/code-signing/"}},
  "8-1":{label:"Manual confirmation",resource:{label:"Google Play release guide",href:"https://support.google.com/googleplay/android-developer/answer/9859348"}},
  "9-0":{label:"Manual confirmation",resource:{label:"Windows app signing",href:"https://learn.microsoft.com/en-us/windows/msix/package/signing-package-overview"}},
  "9-1":{label:"Manual confirmation",resource:{label:"Apple notarization",href:"https://developer.apple.com/documentation/security/notarizing_macos_software_before_distribution"}},
  "10-1":{label:"Manual confirmation",resource:{label:"Android large screens",href:"https://developer.android.com/guide/topics/large-screens"}}
};

function renderChecklist(){
  nav.innerHTML='<div class="nav-label">IN THIS CHECKLIST</div>'+sections.map((section,index)=>`<a class="nav-link" href="#section-${index}" data-section="${index}"><span class="nav-index">${String(index+1).padStart(2,"0")}</span><span>${section.title}</span><span class="nav-progress" id="nav-count-${index}">0/${section.items.length}</span></a>`).join("");
  checklist.innerHTML=sections.map((section,sectionIndex)=>{
    const items=section.items.map((item,itemIndex)=>{
      const id=`${sectionIndex}-${itemIndex}`;
      const mode=checkModes[id]||{label:"Manual confirmation"};
      const checked=state.checks[id]?"checked":"";
      const resource=mode.resource?`<a class="check-resource" href="${mode.resource.href}" target="_blank" rel="noopener noreferrer">${mode.resource.label} ↗</a>`:"";
      return `<label class="check-row" for="check-${id}"><input class="check-control" id="check-${id}" type="checkbox" data-check="${id}" ${checked}><span class="check-label">${item[0]}${item[1]?`<span class="check-detail">${item[1]}</span>`:""}<span class="check-mode">${mode.label}</span></span>${resource}</label>`;
    }).join("");
    return `<section class="section" id="section-${sectionIndex}" data-section="${sectionIndex}"><div class="section-heading"><span class="section-index">${String(sectionIndex+1).padStart(2,"0")}</span><h2>${section.title}</h2>${section.tag?`<span class="check-tag">${section.tag}</span>`:""}<span class="section-count" id="section-count-${sectionIndex}"></span></div><p class="section-description">${section.description}</p>${items}</section>`;
  }).join("");
  document.querySelectorAll("[data-check]").forEach(box=>{
    box.closest(".check-row").classList.toggle("is-checked",box.checked);
    box.addEventListener("change",()=>{state.checks[box.dataset.check]=box.checked;box.closest(".check-row").classList.toggle("is-checked",box.checked);saveState();updateProgress()});
  });
  wireWebsiteScanner();
  updateVisibility();
  observeChecklistSections();
}

const activeScanPolls=new Set();
let sectionObserver=null;
function offerFreshScan(panel,projectId,scanId,message){renderScanReport(panel,null);const currentPanel=()=>activeProjectId===projectId?document.querySelector("#scan-panel"):panel;const status=currentPanel()?.querySelector("#scan-status"),button=currentPanel()?.querySelector("#scan-button");if(status)status.textContent=message;if(!button)return;button.disabled=false;button.type="button";button.textContent="Start a fresh scan";button.onclick=event=>{event.preventDefault();const project=projects.find(item=>item.id===projectId);if(!project||project.data.websiteScan?.id!==scanId)return;const input=currentPanel()?.querySelector("#website-url");runWebsiteScan(currentPanel(),input?.value.trim()||project.data.websiteUrl,projectId)}}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]))}
function clearWebsiteConfirmations(){const sectionIndex=sections.findIndex(section=>section.title==="Website");if(sectionIndex<0)return;sections[sectionIndex].items.forEach((_,itemIndex)=>{const id=`${sectionIndex}-${itemIndex}`;delete state.checks[id];const box=document.querySelector(`[data-check="${id}"]`);if(box){box.checked=false;box.closest(".check-row").classList.remove("is-checked")}});updateProgress()}
function wireWebsiteScanner(){
  const panel=document.querySelector("#scan-panel");
  if(!panel)return;
  panel.innerHTML='<div class="scan-panel-heading"><div><span class="eyebrow">AUTOMATED CHECKS</span><h3>Check this release</h3><p>One public page scan adds findings to the relevant checklist items. Review them before confirming each item.</p></div></div><form class="scan-form" id="scan-form"><label for="website-url">WEBSITE URL<input id="website-url" name="url" type="url" inputmode="url" placeholder="https://example.com" autocomplete="url" required maxlength="2048"></label><button class="scan-button" id="scan-button" type="submit">Run website checks</button></form><p class="scan-privacy">The local service stores the URL and report until their 24-hour access window expires. A cleanup job removes expired records later. Your project copy stays in this browser and exports. Do not use signed links, private URLs, or embedded credentials.</p><p class="scan-status" id="scan-status" role="status" aria-live="polite"></p><div class="scan-results" id="scan-results"></div>';
  const projectId=activeProjectId;
  const input=panel.querySelector("#website-url");
  const scanButton=panel.querySelector("#scan-button");
  input.value=state.websiteUrl||"";
  websiteScanServiceReady=false;
  const healthCheckId=++websiteHealthCheckId;
  scanButton.disabled=true;
  if(location.protocol==="file:"){
    input.disabled=true;
    panel.querySelector("#scan-status").textContent="Website scans need the local Laravel service. Start it with the steps in backend/README.md, then open http://127.0.0.1:8000. Export projects here and import them on that address to move browser-saved data.";
  }else{
    panel.querySelector("#scan-status").textContent="Checking for the release checklist scan service…";
    fetch("/api/v1/health",{headers:{Accept:"application/json"}})
      .then(response=>response.ok?response.json():null)
      .then(health=>{
        if(healthCheckId!==websiteHealthCheckId||activeProjectId!==projectId)return;
        if(health?.service==="release-checklist-api"&&health.scan_api===true){
          websiteScanServiceReady=true;scanButton.disabled=false;panel.querySelector("#scan-status").textContent="";
          if(state.websiteScan?.id&&state.websiteScan?.token&&!state.websiteReport)pollWebsiteScan(panel,state.websiteScan,projectId);
        }else panel.querySelector("#scan-status").textContent="Website scanning is available only when this app is served by its Laravel backend. See backend/README.md for the local setup.";
      })
      .catch(()=>{
        if(healthCheckId!==websiteHealthCheckId||activeProjectId!==projectId)return;
        websiteScanServiceReady=false;scanButton.disabled=true;
        panel.querySelector("#scan-status").textContent="Website scanning is available only when this app is served by its Laravel backend. See backend/README.md for the local setup.";
      });
  }
  input.addEventListener("input",()=>{
    const project=projects.find(item=>item.id===projectId);
    if(!project)return;
    const candidate=input.value.trim();
    const targetChanged=!samePageTarget(state.websiteUrl,candidate);
    if(hasEmbeddedCredentials(candidate)){
      input.value=state.websiteUrl||"";
      panel.querySelector("#scan-status").textContent="Remove the username and password from this URL. The rejected value was not saved and your project was left unchanged.";
      return;
    }
    if(candidate&&!isHttpUrl(candidate)){
      panel.querySelector("#scan-status").textContent="Enter a complete HTTP or HTTPS website URL to save it.";
      return;
    }
    const sectionIndex=sections.findIndex(section=>section.title==="Website");
    const hasWebsiteConfirmations=Object.entries(state.checks).some(([key,value])=>value&&key.startsWith(`${sectionIndex}-`));
    if(targetChanged&&hasWebsiteConfirmations&&!window.confirm("Changing the website target clears its manual confirmations. Continue?")){
      input.value=state.websiteUrl||"";
      return;
    }
    if(targetChanged&&hasWebsiteConfirmations)clearWebsiteConfirmations();
    state.websiteUrl=candidate;
    if(targetChanged){
      state.websiteReport=null;state.websiteScan=null;state.websiteRequestId=makeId();saveState();renderScanReport(panel,null);
      scanButton.disabled=!websiteScanServiceReady;scanButton.type="submit";scanButton.onclick=null;scanButton.textContent="Run website checks";
      panel.querySelector("#scan-status").textContent=websiteScanServiceReady?"":"Website scanning is available only when this app is served by its Laravel backend. See backend/README.md for the local setup.";
    }else saveState();
  });
  panel.querySelector("#scan-form").addEventListener("submit",event=>{event.preventDefault();const project=projects.find(item=>item.id===projectId);if(project?.data.websiteScan?.id&&project.data.websiteUrl===input.value.trim())pollWebsiteScan(panel,project.data.websiteScan,projectId);else runWebsiteScan(panel,input.value.trim(),projectId)});
  renderScanReport(panel,state.websiteReport||null);
}
const observations={
  "0-6":["owner"], "1-6":["version"], "2-0":["http_status"], "2-5":["language"],
  "3-2":["https"], "3-4":["strict-transport-security","content-security-policy","x-content-type-options","referrer-policy"],
  "4-2":["viewport"], "4-3":["alt"], "4-5":["language","html_title"], "4-6":["viewport"],
  "5-0":["response_time"], "6-1":["redirects","https","cache-control"],
  "7-0":["http_status"], "7-1":["viewport"], "7-2":["redirects","https"],
  "7-3":["html_title","description"], "7-5":["cache-control"], "7-7":["response_time"],
  "11-1":["version"], "11-3":["http_status"]
};
function refreshEvidence(report){
  const live=document.querySelector("#scan-results")?.liveSnapshot;
  if(!report&&live&&live.id===state.websiteScan?.id)report=live.progress;
  const web=state.platforms.includes("website");
  for(const [id,keys] of Object.entries(observations)){
    const slot=document.querySelector("#check-"+id)?.closest(".check-row").querySelector(".check-mode");
    if(!slot)continue;
    const local=keys[0]==="owner"||keys[0]==="version";
    slot.textContent=local?"Release details · manual review":web?"Page scan · manual review":"Manual confirmation";
    if(local){
      const key=keys[0];
      slot.textContent+=state.fields[key]?.trim()?" · "+(key==="owner"?"Owner":"Version")+" entered":" · Add "+key+" above";
    }else if(web){
      for(const check of report?.checks||[]){
        if(!keys.includes(check.key))continue;
        const line=document.createElement("span");
        line.className="observation scan-"+check.status;
        line.textContent=(report.historical?"Imported · ":"")+check.label+" · "+check.status.replaceAll("_"," ")+" — "+check.details;
        slot.append(line);
      }
    }
  }
}
function showProgress(panel,scan,result){
  const progress=result.results||{};
  const stage=result.status==="queued"?"queued":progress.stage||"connecting";
  const checks=progress.checks||[];
  const messages={
    queued:"Waiting for the queue worker",
    connecting:"Connecting to the website",
    redirect:"Following redirects · "+progress.hops+" received",
    html:"Reading HTML · "+checks.length+" results available"
  };
  const seconds=Math.max(0,Math.floor((Date.now()-scan.startedAt)/1000));
  const status=panel.querySelector("#scan-status");
  status.textContent=messages[stage]||"Checking the page";
  const results=panel.querySelector("#scan-results");
  results.liveSnapshot={id:scan.id,progress};
  if(results.dataset.stage!==stage){
    results.dataset.stage=stage;
    results.innerHTML=`<div class="live-stage"><progress aria-label="Scan in progress"></progress><span></span></div>
      <div class="live-list">${checks.map(c=>`<div><strong>${escapeHtml(c.label)}</strong> · ${escapeHtml(c.status)}<br>${escapeHtml(c.details)}</div>`).join("")}</div>`;
    refreshEvidence(progress);
  }
  results.querySelector(".live-stage span").textContent=Number.isFinite(seconds)?seconds+"s elapsed":"Updating…";
}
function renderScanReport(panel,report){
  const results=panel.querySelector("#scan-results");if(!results)return;
  delete results.liveSnapshot;
  refreshEvidence(report);
  delete results.dataset.stage;
  if(!report?.checks?.length){results.innerHTML="";return}
  const reportUrl=stripQuery(isHttpUrl(report.final_url)?report.final_url:report.requested_url);const redactedUrl=report.requested_url_redacted===true||report.final_url_redacted===true||hasSensitiveUrlSuffix(report.target_url)||hasQueryString(report.target_url||report.requested_url)||hasQueryString(report.final_url);const targetMarkup=redactedUrl?`<code>${escapeHtml(reportUrl)}</code> · query redacted`:`<a href="${escapeHtml(reportUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(reportUrl)} ↗</a>`;
  const evidenceNote=report.historical?"Imported scan evidence is historical. Run a fresh scan before relying on it.":"An automated pass is evidence for the checks listed here; it does not mark your manual release checks complete.";
  results.innerHTML=`<details ${report.historical?"":"open"}><summary>View ${report.checks.length} results · ${report.checks.filter(c=>["warning","fail","needs_attention"].includes(c.status)).length} need attention${report.historical?" · Imported":""}</summary><div class="scan-results-heading"><h4>Scan results</h4><span>${report.checked_at_unix?new Date(Number(report.checked_at_unix)*1000).toLocaleString():"Latest run"}</span></div><p class="scan-scope">Checked ${targetMarkup}</p><div class="scan-checks">${report.checks.map(result=>`<article class="scan-result scan-${escapeHtml(result.status)}"><span class="scan-result-status">${escapeHtml(result.status.replaceAll("_"," "))}</span><div><h5>${escapeHtml(result.label)}</h5><p>${escapeHtml(result.details)}</p>${result.evidence?`<code>${escapeHtml(result.evidence)}</code>`:""}${isHttpUrl(result.guide_url)?`<a href="${escapeHtml(result.guide_url)}" target="_blank" rel="noopener noreferrer">Guide ↗</a>`:""}</div></article>`).join("")}</div><p class="scan-note">${evidenceNote}</p></details>`;
}
async function runWebsiteScan(panel,url,projectId){
  if(!websiteScanServiceReady){const status=panel?.querySelector("#scan-status");if(status)status.textContent="The Laravel scan service has not been verified on this origin. Follow backend/README.md to start it locally.";return}
  const currentPanel=()=>activeProjectId===projectId?document.querySelector("#scan-panel"):panel;
  const project=projects.find(item=>item.id===projectId);if(!project)return;
  const button=currentPanel()?.querySelector("#scan-button"),status=currentPanel()?.querySelector("#scan-status");if(!button||!status)return;
  let projectUrl=url;
  try{
    if(!isHttpUrl(url))throw new Error("Enter a complete public HTTP or HTTPS website URL.");
    const parsed=new URL(url);if(!["http:","https:"].includes(parsed.protocol)||!parsed.hostname)throw new Error("Enter a full public http or https website address.");if(parsed.username||parsed.password)throw new Error("Remove the username and password from this URL before scanning.");projectUrl=parsed.toString();if(projectUrl.length>2048)throw new Error("This project URL is longer than the 2,048-character limit after normalization.");parsed.hash="";url=parsed.toString();if(url.length>2048)throw new Error("This URL is longer than the 2,048-character scan limit after normalization.");
  }catch(error){status.textContent=error instanceof Error?error.message:"Enter a full public http or https website address.";return}
  if(hasSensitiveUrlSuffix(projectUrl)&&!window.confirm("This URL has a query string or fragment that may contain private tokens or other secrets. The local scan service will receive and temporarily store the query string; the fragment stays in this browser project. Continue only if this is safe."))return;
  const targetChanged=!samePageTarget(project.data.websiteUrl,projectUrl);
  const websiteSectionIndex=sections.findIndex(section=>section.title==="Website");
  const hasWebsiteConfirmations=Object.entries(project.data.checks||{}).some(([key,value])=>value&&key.startsWith(`${websiteSectionIndex}-`));
  if(targetChanged&&hasWebsiteConfirmations&&!window.confirm("Changing the website target clears its manual confirmations. Continue?")){status.textContent="The existing website target and confirmations were kept.";return}
  if(targetChanged&&hasWebsiteConfirmations)clearWebsiteConfirmations();
  button.type="submit";button.onclick=null;
  const requestId=makeId();project.data.websiteRequestId=requestId;project.data.websiteUrl=projectUrl;project.data.websiteReport=null;project.data.websiteScan=null;if(activeProjectId===projectId){state=project.data;saveState();renderScanReport(currentPanel(),null)}const activeButton=currentPanel()?.querySelector("#scan-button"),activeStatus=currentPanel()?.querySelector("#scan-status");if(activeButton){activeButton.disabled=true;activeButton.textContent="Queueing checks…"}if(activeStatus)activeStatus.textContent="Sending the site check to the background queue.";
  try{
    const response=await fetch("/api/v1/scans",{method:"POST",headers:{"Accept":"application/json","Content-Type":"application/json"},body:JSON.stringify({url})});
    if(!response.ok)throw new Error(response.status===429?"Too many scans. Wait a minute and try again.":response.status===422?"Enter a valid public HTTP or HTTPS website URL on port 80 or 443.":"The local scan service is unavailable. Start the Laravel and Rust services, then retry.");
    const scan=await response.json();if(!scan.id||!scan.token)throw new Error("The scan service returned an invalid response.");
    const latest=projects.find(item=>item.id===projectId);if(latest?.data.websiteRequestId!==requestId)return;latest.data={...latest.data,websiteScan:{id:scan.id,token:scan.token,targetUrl:projectUrl,startedAt:Date.now()}};saveProject(projectId,latest.data);
    if(activeProjectId===projectId)state=latest.data;
    if(latest.data.websiteScan?.id===scan.id){
      await pollWebsiteScan(currentPanel(),latest.data.websiteScan,projectId,true);
    }
  }catch(error){const latest=projects.find(item=>item.id===projectId);if(latest?.data.websiteRequestId!==requestId)return;if(activeProjectId===projectId){const currentStatus=currentPanel()?.querySelector("#scan-status"),currentButton=currentPanel()?.querySelector("#scan-button");if(currentStatus)currentStatus.textContent=error.message||"The scan could not be started.";if(currentButton){currentButton.disabled=!websiteScanServiceReady;currentButton.textContent="Run website checks"}}}
}
async function pollWebsiteScan(panel,scan,projectId,justQueued=false){
  if(!justQueued&&!websiteScanServiceReady){const status=panel?.querySelector("#scan-status");if(status)status.textContent="The Laravel scan service has not been verified on this origin. Follow backend/README.md to start it locally.";return}
  const currentPanel=()=>activeProjectId===projectId?document.querySelector("#scan-panel"):panel;
  const pollId=`${projectId}:${scan.id}`;if(activeScanPolls.has(pollId)){const currentButton=currentPanel()?.querySelector("#scan-button"),currentStatus=currentPanel()?.querySelector("#scan-status");if(currentButton){currentButton.disabled=true;currentButton.textContent="Checks running…"}if(currentStatus)currentStatus.textContent="Checking scan status…";return}activeScanPolls.add(pollId);
  const button=currentPanel()?.querySelector("#scan-button"),status=currentPanel()?.querySelector("#scan-status");if(activeProjectId===projectId&&button){button.disabled=true;button.textContent="Checks running…"}if(activeProjectId===projectId&&status)status.textContent="Checking scan status…";
  let interruptions=0;
  for(let attempt=0;attempt<90;attempt++){
    if(activeProjectId!==projectId){activeScanPolls.delete(pollId);return}
    const project=projects.find(item=>item.id===projectId);if(!project||project.data.websiteScan?.id!==scan.id){activeScanPolls.delete(pollId);return}
    try{
      let response,result;
      try{
        response=await fetch(`/api/v1/scans/${encodeURIComponent(scan.id)}`,{signal:AbortSignal.timeout(10000),headers:{"Accept":"application/json","Authorization":`Bearer ${scan.token}`}});
        if(response.status>=500)throw new Error("Scan service temporarily unavailable.");
        if(response.ok)result=await response.json();
        interruptions=0;
      }catch(error){
        if(++interruptions>3)throw error;
        if(activeProjectId===projectId&&state.websiteScan?.id===scan.id){
          currentPanel().querySelector("#scan-status").textContent="Reconnecting to this scan…";
        }
        await new Promise(resolve=>window.setTimeout(resolve,1000*2**(interruptions-1)));
        continue;
      }
      if(response.status===429){const retryAfter=Number(response.headers.get("Retry-After"));await new Promise(resolve=>window.setTimeout(resolve,Number.isFinite(retryAfter)&&retryAfter>0?retryAfter*1000:4000));continue}
      if(response.status===404||response.status===410){const latest=projects.find(item=>item.id===projectId);if(latest?.data.websiteScan?.id===scan.id){latest.data={...latest.data,websiteScan:null,websiteRequestId:null};if(activeProjectId===projectId){state=latest.data;saveState();renderScanReport(currentPanel(),null);const currentStatus=currentPanel()?.querySelector("#scan-status"),currentButton=currentPanel()?.querySelector("#scan-button");if(currentStatus)currentStatus.textContent="This scan has expired or is no longer available. Run a fresh check.";if(currentButton){currentButton.disabled=!websiteScanServiceReady;currentButton.textContent="Run website checks"}}else saveProject(projectId,latest.data)}activeScanPolls.delete(pollId);return}
      if(!response.ok)throw new Error("The scan could not be retrieved. It may have expired; run it again.");

      const latest=projects.find(item=>item.id===projectId);
      if(latest?.data.websiteScan?.id!==scan.id){activeScanPolls.delete(pollId);return}
      if(result.id!==scan.id)throw new Error("Unexpected scan ID. Please retry.");
      if(activeProjectId===projectId&&["queued","running"].includes(result.status)&&sameWebsiteTarget(scan.targetUrl,latest.data.websiteUrl)){
        showProgress(currentPanel(),scan,result);
      }
      if(result.status==="completed"){
        if(latest?.data.websiteScan?.id!==scan.id){activeScanPolls.delete(pollId);return}
        const report=result.results;
        const validReport=result.id===scan.id&&report&&isHttpUrl(report.requested_url)&&isHttpUrl(report.final_url)&&Array.isArray(report.checks)&&report.checks.length>0&&sameWebsiteTarget(stripQuery(report.requested_url),stripQuery(scan.targetUrl||""));
        if(!scan.targetUrl||!sameWebsiteTarget(scan.targetUrl,latest.data.websiteUrl)||!validReport){
          latest.data={...latest.data,websiteScan:null,websiteRequestId:null};
          if(activeProjectId===projectId){state=latest.data;saveState();renderScanReport(currentPanel(),null);const currentStatus=currentPanel()?.querySelector("#scan-status"),currentButton=currentPanel()?.querySelector("#scan-button");if(currentStatus)currentStatus.textContent="The scan response did not match its saved website target. No results were saved.";if(currentButton){currentButton.disabled=!websiteScanServiceReady;currentButton.textContent="Run website checks"}}
          else saveProject(projectId,latest.data);
          activeScanPolls.delete(pollId);return;
        }
        latest.data={...latest.data,websiteReport:{...report,target_url:scan.targetUrl},websiteScan:null,websiteRequestId:null};
        if(activeProjectId===projectId){
          state=latest.data;const saved=saveState();renderScanReport(currentPanel(),state.websiteReport);
          const currentStatus=currentPanel()?.querySelector("#scan-status"),currentButton=currentPanel()?.querySelector("#scan-button");
          if(currentStatus)currentStatus.textContent=saved?"Checks complete. Review each result and confirm the manual items yourself.":"Checks complete, but browser storage is unavailable; export or copy this report before closing.";
          if(currentButton){currentButton.disabled=!websiteScanServiceReady;currentButton.textContent="Run again"}
        }else saveProject(projectId,latest.data);
        activeScanPolls.delete(pollId);return;
      }
      if(result.status==="failed"){if(latest?.data.websiteScan?.id!==scan.id){activeScanPolls.delete(pollId);return}latest.data={...latest.data,websiteScan:null,websiteRequestId:null};if(activeProjectId===projectId){state=latest.data;saveState();renderScanReport(currentPanel(),null);const currentStatus=currentPanel()?.querySelector("#scan-status"),currentButton=currentPanel()?.querySelector("#scan-button");if(currentStatus)currentStatus.textContent=result.error||"The scanner could not complete these checks.";if(currentButton){currentButton.disabled=false;currentButton.textContent="Run again"}}else saveProject(projectId,latest.data);activeScanPolls.delete(pollId);return}
    }catch(error){const latest=projects.find(item=>item.id===projectId);if(activeProjectId===projectId&&latest?.data.websiteScan?.id===scan.id){offerFreshScan(currentPanel(),projectId,scan.id,error.message||"The scan status is temporarily unavailable.")}activeScanPolls.delete(pollId);return}
    await new Promise(resolve=>window.setTimeout(resolve,2000));
  }
  const latest=projects.find(item=>item.id===projectId);if(activeProjectId===projectId&&latest?.data.websiteScan?.id===scan.id){offerFreshScan(currentPanel(),projectId,scan.id,"The scan is still running. You can start a fresh check if it appears stuck.")}activeScanPolls.delete(pollId);
}

function isSectionSelected(section){return !section.platforms||section.platforms.some(platform=>state.platforms.includes(platform))}
function updateVisibility(){document.querySelector("#scan-panel").hidden=!state.platforms.includes("website");refreshEvidence(state.websiteReport);sections.forEach((section,index)=>{const visible=isSectionSelected(section);const sectionNode=document.querySelector(`#section-${index}`);const navNode=document.querySelector(`.nav-link[data-section="${index}"]`);if(sectionNode)sectionNode.hidden=!visible;if(navNode)navNode.hidden=!visible});const ready=state.platforms.length>0;document.querySelector("#choose-prompt").hidden=ready;document.querySelector("#release-meta").hidden=!ready;document.querySelector("#decision-section").hidden=!ready;nav.hidden=!ready;checklist.hidden=!ready;updateProgress()}

document.querySelectorAll(".type-option input").forEach(input=>{input.checked=state.platforms.includes(input.value);input.addEventListener("change",()=>{state.platforms=[...document.querySelectorAll(".type-option input:checked")].map(option=>option.value);saveState();updateVisibility()})});
renderChecklist();
fields.forEach(id=>{const el=document.getElementById(id);if(el){el.value=state.fields[id]||"";el.addEventListener("input",()=>{state.fields[id]=el.value;saveState();refreshEvidence(state.websiteReport)})}});
function updateProgress(){let total=0,done=0;sections.forEach((s,si)=>{const sectionDone=s.items.reduce((n,_,ii)=>n+(state.checks[`${si}-${ii}`]?1:0),0);document.querySelector(`#nav-count-${si}`).textContent=`${sectionDone}/${s.items.length}`;document.querySelector(`#section-count-${si}`).textContent=`${sectionDone} / ${s.items.length}`;if(isSectionSelected(s)){total+=s.items.length;done+=sectionDone}});const pct=state.platforms.length&&total?Math.round(done/total*100):0;document.querySelector("#progress-count").textContent=state.platforms.length?`${done} / ${total}`:"Choose release type";document.querySelector("#progress-percent").textContent=`${pct}%`;document.querySelector("#remaining-count").textContent=!state.platforms.length?"Selection required":done===total?"Ready for the release call":`${total-done} checks remaining`;document.querySelector("#progress-fill").style.width=`${pct}%`;document.querySelector("#progress-bar").setAttribute("aria-valuenow",pct)}

function observeChecklistSections(){if(!(typeof IntersectionObserver==="function"))return;sectionObserver?.disconnect();sectionObserver=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){document.querySelectorAll(".nav-link").forEach(link=>link.classList.toggle("active",Number(link.dataset.section)===Number(entry.target.dataset.section)))}})},{rootMargin:"-15% 0px -70% 0px"});document.querySelectorAll(".section").forEach(section=>sectionObserver.observe(section))}

const dialog=document.querySelector("#reset-dialog");document.querySelector("#reset-button").addEventListener("click",()=>dialog.showModal());document.querySelector("#cancel-reset").addEventListener("click",()=>dialog.close());document.querySelector("#confirm-reset").addEventListener("click",()=>{const project=projects.find(item=>item.id===activeProjectId),previous=state;state=blankState();project.data=state;project.updatedAt=new Date().toISOString();try{persistProjects(project.id,true);unsavedProjects.delete(project.id);restoreActiveProject();dialog.close();document.querySelector("#saved-status").textContent="Project reset"}catch{unsavedProjects.add(project.id);state=previous;project.data=previous;dialog.close();document.querySelector("#saved-status").textContent="Could not reset project"}});dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close()});
