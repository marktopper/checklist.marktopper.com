// The same catalogue drives the offline UI and the delivery ledger. A parent
// is a link to a manual decision. It never gives that decision extra points.
const readinessRegister = ((rows) => {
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
    c011: "https://schema.org/", c015: "https://www.rfc-editor.org/rfc/rfc9309.html",
    c095: "https://keepachangelog.com/",
    securitytxt: "https://www.rfc-editor.org/rfc/rfc9116.html",
    hackertxt: "https://hackertxt.com/",
    php: "https://phpunit.de/", js: "https://vitest.dev/",
    agents: "https://agents.md/", skills: "https://agentskills.io/",
    backports: "https://www.debian.org/security/", c103: "https://cyclonedx.org/",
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
    7:"Social cards", 8:"Social cards", 9:"Social cards", 11:"Structured data",
    16:"Sitemap",17:"Sitemap",18:"Sitemap",20:"Localization",21:"PWA",
    25:"Downloads",28:"Domain migration",33:"Localization",34:"Localization",43:"Consent",
    49:"Dark theme",57:"Dialogs",60:"Data tables",61:"Video",112:"Accounts",
    113:"Accounts",114:"Accounts",122:"Payments",123:"Subscriptions",124:"Notifications",
    125:"Deep links",126:"Accounts",139:"Consent",161:"Analytics",185:"Notifications",
    197:"Foldable",202:"Stylus",213:"File associations",214:"Protocol handlers",
    224:"Purchases",233:"Feature flags",agents:"AI assistance",skills:"AI assistance",
  };
  const page = new Set([1,2,3,5,6,8,11,12,15]);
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
    const result = {
      id, phase, platform, section, input, anchor, label, expected, recommendations,
      authority, feature, guide: guides[id] || sources[guideGroup],
      severity: severity.has(n) ? "blocker" : ["securitytxt","hackertxt","domain","directory","badge"].includes(id) ? "info" : "review",
      impact: impact[category],
      remediation: "Compare the current release with this requirement — " + expected +
        ". Correct the difference at its source and repeat the same observation on the candidate build.",
      method: isPublic ? "Original response" : scope ? "Project fields" : file ? "Local file" : report ? "Owner-run observations" : "Pending",
      uncertainty: isPublic ? "One initial response. Runtime and other pages remain unverified." :
        "No inference from missing evidence. Confirm scope and build with the owner.",
      fixture: isPublic ? n === 15 ? "backend/website-auditor/src/policy.rs" :
        "backend/website-auditor/src/html.rs" : scope ? "tests/scope.cjs" :
        file ? n ? "tests/evidence.cjs" : "tests/documents.cjs" : report ? "tests/browser-report.cjs" : null,
      delivery: isPublic || scope || file || report ? "partial" : "deferred",
      reason: phase !== "First" ? "Earlier phase gate pending" :
        isPublic ? "Local scanner only. Production verification pending." :
        report ? "Owner summary import. Collection and platform verification pending." : scope || file ? "Local summaries only. Manual verification still required." : "Evidence adapter pending",
      test: isPublic ? "Local response observed. Full criterion not yet verified." : scope || file ? "Offline fixtures passed" : report ? "Importer fixture only. No live measurement claim." : "Not run",
    };
    return Object.freeze(result);
  }
  return Object.freeze({version: 1, items: Object.freeze(rows.map(register))});
})(typeof module === "undefined" ? readinessRows : require("./catalogue.js"));
if (typeof module !== "undefined") module.exports = readinessRegister;
