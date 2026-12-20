// The same catalogue drives the offline UI and the delivery ledger. A parent
// is a link to a manual decision. It never gives that decision extra points.
const readinessRegister = ((rows) => {
  const contracts=typeof module==="undefined"?reportContracts:require("./contracts.js");
  const sources = {
    scope: "https://sre.google/sre-book/reliable-product-launches/",
    search: "https://developers.google.com/search/docs",
    markup: "https://html.spec.whatwg.org/",
    browser: "https://playwright.dev/docs/test-assertions",
    accessibility: "https://www.w3.org/WAI/WCAG22/quickref/",
    speed: "https://web.dev/articles/vitals",
    delivery: "https://docs.github.com/actions",
    operations: "https://sre.google/sre-book/monitoring-distributed-systems/",
    mobile: "https://developer.android.com/docs/quality-guidelines/core-app-quality",
    ios: "https://developer.apple.com/app-store/review/guidelines/",
    tablet: "https://developer.android.com/develop/ui/compose/layouts/adaptive",
    desktop: "https://learn.microsoft.com/en-us/windows/msix/",
    pwa: "https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps",
    social: "https://ogp.me/",
  };
  const guides = {
    c001: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls",
    c002: "https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag",
    c003: "https://www.w3.org/International/questions/qa-html-encoding-declarations",
    c004: "https://www.w3.org/International/articles/language-tags/",
    updates:"https://ubuntu.com/security/notices",
    changed:"https://docs.github.com/actions",
    deploy:"https://docs.github.com/actions",
    domain:"https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Web_mechanics/What_is_a_domain_name",
    c010:"https://html.spec.whatwg.org/multipage/links.html#rel-icon",
    c016:"https://www.sitemaps.org/protocol.html", c017:"https://www.sitemaps.org/protocol.html",
    c018:"https://www.sitemaps.org/protocol.html", c020:"https://developers.google.com/search/docs/specialty/international/localized-versions",
    browsers:"https://playwright.dev/docs/browsers",visual:"https://playwright.dev/docs/test-snapshots",
    badge:"https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API",
    c011: "https://schema.org/", c015: "https://www.rfc-editor.org/rfc/rfc9309.html",
    c095: "https://keepachangelog.com/",
    securitytxt: "https://www.rfc-editor.org/rfc/rfc9116.html",
    hackertxt: "https://hackertxt.com/",
    php: "https://phpunit.de/", js: "https://vitest.dev/",
    agents: "https://agents.md/", skills: "https://agentskills.io/",
    backports: "https://www.debian.org/security/", c103: "https://cyclonedx.org/",
    c204:"https://learn.microsoft.com/windows/win32/seccrypto/using-signtool-to-verify-a-file-signature",
    c206:"https://www.debian.org/doc/debian-policy/",
    c205: "https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution",
  };
  const ranges = [
    [1,2,"search"],[3,4,"markup"],[5,5,"accessibility"],[6,9,"social"],[10,14,"markup"],
    [15,20,"search"],[21,21,"pwa"],[22,49,"browser"],[50,65,"accessibility"],
    [66,83,"speed"],[84,88,"pwa"],[97,110,"delivery"],[111,136,"browser"],
    [145,161,"operations"],[162,164,"speed"],[165,167,"search"],
    [168,171,"mobile"],[172,174,"ios"],[175,193,"mobile"],[194,203,"tablet"],
    [204,219,"desktop"],[220,226,"ios"],[227,227,"mobile"],[228,228,"ios"],
    [232,240,"operations"],
  ];
  const severity = new Set([37,41,92,94,97,98,99,106,107,111,113,121,126,129,146,147,204,205,208,229,230]);
  const features = {
    6:"Social cards",7:"Social cards", 8:"Social cards", 9:"Social cards", 11:"Structured data",
    16:"Sitemap",17:"Sitemap",18:"Sitemap",20:"Localization",21:"PWA",
    25:"Downloads",28:"Domain migration",31:"Sitemap",36:"Downloads",33:"Localization",34:"Localization",43:"Consent",
    49:"Dark theme",57:"Dialogs",60:"Data tables",61:"Video",112:"Accounts",
    113:"Accounts",114:"Accounts",115:"Accounts",122:"Payments",123:"Subscriptions",124:"Notifications",
    125:"Deep links",126:"Accounts",177:"Deep links",139:"Consent",161:"Analytics",185:"Notifications",
    197:"Foldable",202:"Stylus",203:"Drag and drop",210:"Automatic updates",211:"Automatic updates",213:"File associations",214:"Protocol handlers",
    224:"Purchases",233:"Feature flags",agents:"AI assistance",skills:"AI assistance",
  };
  const fixes = {
    "c001": "Remove duplicate canonical tags and use one absolute preferred release URL in the source head.",
    "c002": "Align generic and crawler-specific meta directives with the response header and intended audience. Restrict private content independently.",
    "c003": "Save the document as UTF-8 and declare the same encoding early in the head and in Content-Type.",
    "c004": "Set html lang to the primary content language and mark changes of language on individual elements.",
    "c005": "Remove user-scalable=no and restrictive scale limits. Check zoom at 200% on each supported device.",
    "c006": "Populate og:title, og:description, og:image and og:url in the initial response. Review the text together.",
    "c007": "Export a decodable preview image at the required dimensions and update the social metadata to its final URL.",
    "c008": "Generate the social and canonical URLs from the same preferred page address.",
    "c009": "Set the appropriate card type and provide its required metadata. Check each fallback against the intended title, image and description.",
    "c010": "Point the icon link at a valid image with a matching MIME type and size declaration.",
    "c011": "Fix malformed JSON, choose a schema matching the content and complete the required properties in the source template.",
    "c012": "Replace draft markers and sample links in the template and translations. Proofread the final rendered text.",
    "c013": "Publish the approved privacy notice with a clearly labelled link to a page accessible while signed out.",
    "c014": "Add a visible help link and confirm that the published destination gives visitors a working support route.",
    "c015": "Review the applicable crawler group and path rules with the site owner. Respect restrictions and use a local copy if access is unclear.",
    "c016": "Regenerate UTF-8 XML using the sitemap namespace and correct root. Confirm publication from owner records.",
    "c017": "Add the preferred production URL to the intended sitemap when the page belongs in search.",
    "c018": "Deduplicate sitemap entries and replace preview hosts and obsolete URLs with approved production addresses.",
    "c019": "Link directly to the final successful canonical page. Verify the destination against the owner route report.",
    "c020": "Correct language tags and include reciprocal references on every translated page.",
    "c021": "Correct manifest syntax and package its declared start page and icons with the release.",
    "c022": "Use the source and destination list in the local report to correct internal links or restore the intended routes.",
    "c023": "Give each target a stable unique ID and update matching fragment links, including case and escaping.",
    "c024": "Restore missing images or update their source and responsive candidates in the affected component.",
    "c025": "Replace empty or mislabeled downloads and align the advertised file type with the published artifact.",
    "c026": "Write distinctive titles and descriptions for each duplicate group in the private route report.",
    "c027": "Match routing rules to the approved URL map and link directly to final destinations.",
    "c028": "Replace hardcoded links and environment defaults referring to the retired host.",
    "c029": "Restore required routes in the build output and include them in the owner journey suite.",
    "c037": "Review the first new stack trace privately, correct the initialization error and compare against the same baseline.",
    "c038": "Align asset paths with the build manifest and publish all referenced chunks before switching HTML.",
    "c039": "Group failures by service in the private trace. Correct the integration or handle the expected error state gracefully.",
    "c040": "Make the server and first client renders deterministic. Delay browser-only changes until hydration completes.",
    "c041": "Restore essential content on first render and provide a recovery state when loading exceeds the timeout.",
    "c042": "Configure direct navigation to each supported client route and verify refresh in a clean browser context.",
    "c043": "Keep all consent choices reachable and restore focus and scrolling after dismissal. Test each choice with synthetic data.",
    "c044": "Remove fixed minimum widths, allow text wrapping and constrain media to the content column.",
    "c045": "Reflow primary actions into the viewport and keep them reachable at the smallest supported width.",
    "c046": "Reserve space for sticky elements or reposition them so they never cover the main action.",
    "c047": "Use relative type sizes and flexible containers. Verify that long labels wrap at double text size.",
    "c048": "Replace orientation-dependent fixed heights with responsive sizing and preserve task state on rotation.",
    "c049": "Pair foregrounds, backgrounds and icons for both themes. Compare the same screen in light and dark modes.",
    "c050": "Give each interactive element a meaningful visible label or accessible name and check the accessibility tree.",
    "c051": "Associate labels using matching for and id values and connect instructions and errors to each input.",
    "c052": "Adjust text and background colors together. Inspect gradients, images and uncertain cases manually.",
    "c053": "Give the page a descriptive primary heading and nest section headings according to content structure.",
    "c054": "Add a main landmark and distinguish repeated navigation regions with descriptive names.",
    "c055": "Prefer native controls, remove unsupported attributes and restore valid references to existing element IDs.",
    "c056": "Use native focusable controls in logical DOM order and traverse the whole journey with Tab and Shift+Tab.",
    "c057": "Move focus inside a modal on opening and return it to the triggering control on dismissal.",
    "c058": "Enlarge each actionable area or add sufficient separation. Review applicable target-size exceptions.",
    "c066": "Prioritize the main content resource and avoid lazy loading the primary above-the-fold image.",
    "c067": "Reserve dimensions for late content and avoid inserting banners above existing text. Inspect the largest shifts privately.",
    "c068": "Break long main-thread tasks into smaller units and defer nonessential startup work.",
    "c069": "Remove render-blocking imports and prioritize the minimal styles needed for first paint.",
    "c070": "Use the private size breakdown to reduce the largest transferred assets and remove unused code.",
    "c071": "Remove redundant requests and load nonessential components only when used.",
    "c072": "Generate responsive variants and supply sizes that match the rendered image width and pixel density.",
    "c073": "Set intrinsic width and height or reserve a matching aspect ratio before image load.",
    "c074": "Enable response compression for large compressible text and check transferred sizes on the same profile.",
    "c075": "Separate revalidation of HTML from long-lived caching of immutable fingerprinted assets.",
    "c076": "Subset fonts, drop unused weights and ensure a readable fallback appears during loading.",
    "c077": "Remove or defer high-cost external scripts and compare transfer and execution totals with the provider budget.",
    "c089": "Choose a target date between the agreed rollout start and end dates in Settings.",
    "c090": "Assign distinct primary and backup contacts and confirm availability during rollout.",
    "c091": "Enter the minimum supported versions for each selected platform and compare with the device test plan.",
    "c092": "Review each required checklist row and attach a short note describing current evidence for the selected build.",
    "c093": "Reopen the flagged decisions, verify that the evidence still applies and confirm them for the current scope.",
    "c094": "Record the exception rationale, responsible reviewer and future review date. Resolve expired exceptions before release.",
    "c095": "Add the exact version and describe observable changes, known issues and user actions in the release notes.",
    "c096": "Compare changed features, platforms and address with the last review. Update the test matrix and reconfirm decisions.",
    "securitytxt": "Read RFC 9116, add valid contact and expiry fields and check any canonical address against the intended publication URL.",
    "hackertxt": "If publishing a voluntary policy, review the format and scope with the responsible team. Never act on its directives here.",
    "domain": "Choose a stable public launch address, check that you control it and record it in Settings.",
    "directory": "Decide with the owner whether to request discovery after release. Keep private projects unlisted.",
    "browsers": "List supported browser versions and record a test result for each in the owner test matrix.",
    "visual": "Compare matching viewport screenshots side by side locally and review differences before accepting a new baseline.",
    "badge": "Preview the review card, remove private labels and inspect every visible field before sharing."
};
  const page = new Set([1,2,3,5,6,8,11,12,15]);
  const markup = new Set([9,23,30,34,50,51,53,54,55,59,60,61,73]);
  const impact = {
    0: "An unclear release decision can leave a blocker without an owner.",
    1: "A build can be difficult to reproduce or trace.",
    2: "Customers could lose access to a key journey.",
    3: "Users may be unable to understand or control what happens to their data.",
    4: "Some users may be unable to complete a task.",
    5: "Degraded service may go unnoticed.",
    6: "Rollout or recovery could be delayed.",
    7: "Visitors may see the wrong page or miss published content.",
    8: "Customers may receive a build that does not work on a supported device.",
    9: "Customers may be unable to install or update the release.",
    10: "Controls may become unreachable on a large or resized screen.",
    11: "A regression could reach more users before the team responds.",
  };
  function register([id,phase,platform,section,input,anchor,label,expected,recommendations]) {
    const n = /^c\d{3}$/.test(id) ? Number(id.slice(1)) : 0;
    const guideGroup = ranges.find(([lo,hi]) => n >= lo && n <= hi)?.[2] || "scope";
    const category = Number(anchor.split("-")[0]);
    const feature = features[n || id] || (n >= 84 && n <= 88 ? "PWA" : "Core");
    const isPublic = page.has(n);
    const report = phase==="First" && n>0 && n<=77 && !isPublic && !(n>=16 && n<=18);
    const scope = n>=89 && n<=96;
    const file = (n>=16 && n<=18) || ["securitytxt","hackertxt"].includes(id);
    const authority = isPublic ? "Explicit confirmation of permitted public reads" :
      scope || file || input === "Local evidence" ? "Local only" :
      "Owner-controlled evidence with verified scope";
    const supplied=new Set([1,2,3,5,6,8,9,11,12,23,30,34,50,51,53,55,59,60,61]).has(n);
    const layout=new Set([4,12,23,24,44,45,46,47,48,49,53,54,56,58,72,73]).has(n);
    const trace=new Set([7,9,10,11,13,14,19,20,21,22,23,24,25,26,27,28,29,37,38,39,40,41,42,43,57,72,73,74,75,76,77]).has(n);
    const methods=[isPublic && "Public response",supplied && "Supplied HTML",scope && "Project fields",file && "Local file",
      layout && "Static layout",trace && "Owner trace",report && "Owner summary",
      (n>=50 && n<=55 || n===58) && "axe",n>=66 && n<=71 && "Lighthouse",
      id==="badge" && "Review card",id==="visual" && "Owner PNG comparison"].filter(Boolean);
    const extra=phase==="First" && !n && !file;
    const result = {
      id, phase, platform, section, input, anchor, label, expected, recommendations,
      authority, feature, guide: guides[id] || sources[guideGroup],
      severity: severity.has(n) ? "blocker" : ["securitytxt","hackertxt","domain","directory","badge"].includes(id) ? "info" : "review",
      impact: impact[category],
      remediation: fixes[id] ? fixes[id]+" "+(scope?"Save the project and review the updated evidence.":file?"Review a fresh local copy.":isPublic?"Recheck the corrected source within the approved scope.":"Repeat the same owner review on this build.") : "Compare the current release with this requirement — " + expected +
        ". Correct the difference at its source and repeat the same observation on the candidate build.",
      method: methods.join(" / ") || (extra?"Manual decision":"Pending"),
      uncertainty: isPublic ? "One initial response. Runtime and other pages remain unverified." :
        "No inference from missing evidence. Confirm scope and build with the owner.",
      fixture: extra ? id==="badge"?"tests/cards.cjs":id==="visual"?"tests/layout.cjs":"tests/register.cjs" : isPublic ? n === 15 ? "backend/website-auditor/src/policy.rs" :
        "backend/website-auditor/src/html.rs" : scope ? "tests/scope.cjs" :
        file ? n ? "tests/evidence.cjs" : "tests/documents.cjs" : report ? "tests/browser-report.cjs" : null,
      delivery: extra ? methods.length?"partial":"manual" : isPublic || scope || file || report ? "partial" : "deferred",
      reason: extra ? methods.length?"Owner review of local results required":"Owner decision only" : phase !== "First" ? "Earlier phase gate pending" :
        isPublic ? "Local scanner only. Production verification pending." :
        report ? "Owner summary import. Collection and platform verification pending." : scope || file ? "Local summaries only. Manual verification still required." : "Evidence adapter pending",
      test: extra ? methods.length?"Local fixture. No user publication.":"Manual. Mapping checked only." : isPublic ? "Local response observed. Full criterion not yet verified." : scope || file ? "Offline fixtures passed" : report ? "Importer fixture only. No live measurement claim." : "Not run",
    };
    if (phase!=="First") {
      const rule=contracts.next[id] || contracts.later[id];
      if(!rule) throw Error("No owner contract for "+id);
      Object.assign(result,{
        method:input+" · local report",fixture:phase==="Next"?"tests/owner.cjs":"tests/native.cjs",delivery:"partial",
        authority:"Owner-controlled release reports only",
        remediation:rule.fix+" Recheck the same profile and import an updated summary.",
        reason:"Offline report comparison. No hosted provider access or independent verification.",
        test:"Synthetic contract and importer fixtures only."
      });
    } else if(phase==="First" && (isPublic || scope)) {
      result.delivery="shipped";
      result.reason=isPublic?"Public response and local fixtures. Additional owner evidence may be required.":"Project fields and human review.";
      result.test=isPublic?"Production homepage queue checked at cf4e126.":"Local project fixtures passed.";
    }
    if(supplied && phase==="Next") {
      result.method="Supplied HTML / "+result.method;
      result.authority="Local source or scoped owner report";
      result.test="Local HTML warning and correction tests. Rendered behavior needs owner evidence.";
      result.fixture="tests/evidence.cjs";
    }
    if(markup.has(n)){
      result.markupHint=true;
      result.method="Original response hint / "+result.method;
      result.authority="Permitted public read, local copy or scoped owner report";
      result.reason="Original HTML can flag issues. Confirm the rendered behavior separately.";
      result.test="Rust markup fixtures. "+result.test;
    }
    return Object.freeze(result);
  }
  return Object.freeze({version: 1, items: Object.freeze(rows.map(register))});
})(typeof module === "undefined" ? readinessRows : require("./catalogue.js"));
if (typeof module !== "undefined") module.exports = readinessRegister;
