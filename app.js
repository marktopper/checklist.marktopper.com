const sections = [
  {
    title: "Scope & readiness",
    description:
      "Agree on what is shipping, who owns it, and what would stop the release.",
    items: [
      ["Release scope, user impact, and known limitations are documented."],
      [
        "Acceptance criteria and release-blocking defects are agreed by product and engineering.",
      ],
      [
        "Supported browsers, operating systems, device classes, locales, and regions are listed.",
      ],
      [
        "Third-party services, SDKs, APIs, and operational owners are identified.",
      ],
      [
        "Required regulatory, contractual, marketplace, and organizational approvals are complete.",
      ],
      [
        "Release notes, support instructions, and internal communications are ready.",
      ],
      [
        "A named release owner and an on-call contact are available during rollout.",
      ],
    ],
  },
  {
    title: "Code, build & supply chain",
    description:
      "Make sure the tested artifact is the artifact you intend to ship.",
    items: [
      [
        "Release is built from the intended reviewed commit or tag using a clean, reproducible pipeline.",
      ],
      [
        "Required code review, CI checks, static analysis, and automated tests have passed.",
      ],
      [
        "Production build has no debug menus, test accounts, sample data, or development endpoints.",
      ],
      [
        "Dependencies, SDKs, plugins, and base images have been reviewed for known vulnerabilities.",
      ],
      [
        "Software bill of materials or dependency inventory is available where policy or customers require it.",
      ],
      [
        "Secrets are not embedded in source, client bundles, packages, logs, or build artifacts.",
      ],
      [
        "Signing keys, certificates, entitlements, identifiers, and version numbers are correct and access is restricted.",
      ],
      [
        "Artifacts are traceable to the build that was tested; license and attribution requirements are met.",
      ],
    ],
  },
  {
    title: "Quality & compatibility",
    description:
      "Exercise critical paths and the real devices, browsers, and upgrade paths you support.",
    items: [
      [
        "Critical user journeys pass on the release candidate, including sign-in and core tasks.",
      ],
      [
        "Validation, empty, loading, success, timeout, offline, retry, and error states work as intended.",
      ],
      [
        "Data changes, migrations, imports/exports, and version compatibility have been checked.",
      ],
      [
        "Release candidate has been tested across supported devices, OS versions, screen sizes, and browsers.",
      ],
      [
        "Upgrade from the previous production version and first-run experience have been checked.",
      ],
      [
        "Time zones, daylight saving, formats, localization, long text, and RTL layouts have been checked where supported.",
      ],
      [
        "Network loss, slow connections, low storage, interrupted operations, and background/resume behavior are checked where relevant.",
      ],
      [
        "No known release-blocking crash, data-loss, security, or accessibility defect remains.",
      ],
    ],
  },
  {
    title: "Security & privacy",
    description:
      "Review changed paths, data flows, user choices, and recovery rights.",
    items: [
      [
        "Threats and sensitive data flows have been reviewed; protected actions are authorized server-side.",
      ],
      [
        "Authentication, session expiry/revocation, password reset, MFA, and account recovery work where offered.",
      ],
      [
        "Transport uses current TLS; sensitive data is protected at rest and excluded from URLs and unnecessary logs.",
      ],
      [
        "Input validation, output encoding, access control, rate limits, and abuse protections are checked for changed paths.",
      ],
      [
        "Website security headers and browser policies are configured appropriately.",
      ],
      [
        "Local storage, deep links, app permissions, inter-process boundaries, and file handling are reviewed where applicable.",
      ],
      [
        "Production data is not used in test environments unless approved, minimized, and protected.",
      ],
      [
        "Collection and sharing match privacy notices; consent and permission prompts are contextual.",
      ],
      [
        "Retention, export, correction, and deletion flows work, including account deletion where users can create accounts.",
      ],
      [
        "Privacy policy, terms, support contact, cookie controls, and subprocessor disclosures are current and reachable.",
      ],
      ["A security contact and vulnerability-reporting process are available."],
    ],
  },
  {
    title: "Accessibility & experience",
    description:
      "Test with people and settings that reveal whether every key task is actually usable.",
    items: [
      [
        "Key workflows work with keyboard-only navigation on web/desktop and assistive technology on apps.",
      ],
      [
        "Screen-reader names, roles, values, focus order, announcements, and modal behavior are checked.",
      ],
      [
        "Text resize, zoom, contrast, non-color cues, visible focus, reduced motion, and touch target size are checked.",
      ],
      [
        "Images, charts, audio, and video have appropriate text alternatives, captions, or transcripts.",
      ],
      [
        "Forms clearly identify required fields, errors, instructions, and recovery paths.",
      ],
      [
        "Accessibility is reviewed against the product's target, such as WCAG 2.2 AA for web; manual checks supplement automation.",
      ],
      [
        "Layout and interaction work on narrow, wide, and rotated screens with supported input methods.",
      ],
    ],
  },
  {
    title: "Performance & operations",
    description:
      "Know what healthy looks like and how the team will notice trouble.",
    items: [
      [
        "Load, startup, interaction, memory, battery, and network use meet agreed budgets on representative devices.",
      ],
      [
        "Web Core Web Vitals are measured for key pages in field data where available; regressions have an owner.",
      ],
      [
        "Capacity and load tests cover expected peak use and scaling limits for changed services.",
      ],
      [
        "Timeouts, retries, queues, circuit breakers, quotas, and graceful degradation behave safely under failure.",
      ],
      [
        "Health checks, dashboards, logs, traces, crash reporting, and actionable alerts are enabled.",
      ],
      [
        "Monitoring excludes secrets and unnecessary personal data; retention and access are appropriate.",
      ],
      [
        "Backup and restore procedures are documented, and restore has been demonstrated at an appropriate interval.",
      ],
      ["Schema changes have a rollback or rehearsed forward-recovery plan."],
      [
        "Feature flags and remote configuration have safe defaults, owners, and a tested disable path where used.",
      ],
      [
        "Support and incident responders know how to identify the release and find its runbook.",
      ],
    ],
  },
  {
    title: "Environment & change",
    description:
      "Prepare production, data, and the rollout controls before the first user sees the release.",
    items: [
      [
        "Production variables, domains, API endpoints, OAuth redirects, webhooks, and allowlists are correct.",
      ],
      [
        "DNS, TLS certificates, CDN/cache rules, CORS, email delivery, and redirects are verified for changed routes.",
      ],
      [
        "Production integrations use the intended accounts and keys; sandbox credentials are not active.",
      ],
      [
        "Migrations are reviewed for runtime, locks, volume, idempotency, and recovery.",
      ],
      [
        "A current backup or snapshot and restore access are available before risky data changes.",
      ],
      [
        "Rollout strategy, blast radius, success metrics, stop conditions, and recovery steps are explicit.",
      ],
      [
        "Scheduled jobs, queues, background workers, and event consumers are ready.",
      ],
      [
        "Maintenance window and user notice are arranged if service interruption requires them.",
      ],
    ],
  },
  {
    title: "Website",
    tag: "WEB",
    platforms: ["website"],
    description: "Use when releasing a website or web app.",
    items: [
      [
        "Production pages, navigation, forms, search, authentication, and important links work in supported browsers.",
      ],
      [
        "Responsive layouts, browser back/forward, refresh, and direct deep links work.",
      ],
      [
        "HTTPS, canonical host, redirects, error pages, robots rules, sitemap, and canonical metadata are correct.",
      ],
      [
        "Search/social metadata, favicon, app icons, structured data, and production copy are final and accurate.",
      ],
      [
        "Cookie consent, analytics, advertising pixels, and tags respect user choices and applicable requirements.",
      ],
      [
        "Cache invalidation, service worker/PWA updates, offline fallback, and stale asset handling are checked if used.",
      ],
      [
        "No source maps, debug endpoints, directory listings, or unintended private files are publicly exposed.",
      ],
      [
        "Key pages are checked for indexability, broken links, and production performance.",
      ],
    ],
  },
  {
    title: "Mobile app",
    tag: "IOS · ANDROID",
    platforms: ["ios", "android"],
    description: "Use when releasing to the Apple App Store or Google Play.",
    items: [
      [
        "Production-signed package installs, launches, upgrades, and operates on supported OS versions and device types.",
      ],
      [
        "Store listing, screenshots, icons, age/content ratings, regions, pricing, release notes, and support/privacy URLs are final.",
      ],
      [
        "Store privacy and data-safety declarations match app and SDK behavior.",
      ],
      [
        "Permission declarations match actual use; denied permissions leave a reasonable path forward.",
      ],
      [
        "In-app purchases, subscriptions, restore flows, entitlements, and environment configuration are validated where used.",
      ],
      [
        "Push notifications, app links, deferred links, extensions, and background tasks work where offered.",
      ],
      [
        "Crash reporting and analytics use production configuration and collect only disclosed data.",
      ],
      [
        "Review notes contain working demo access and steps; review backend services will remain available.",
      ],
      [
        "TestFlight or Play testing feedback and pre-launch reports were reviewed; material issues are resolved.",
      ],
      [
        "Store rollout is staged or phased where appropriate, with monitoring and stop criteria.",
      ],
    ],
  },
  {
    title: "Desktop app",
    tag: "DESKTOP",
    platforms: ["desktop"],
    description: "Use when releasing a Windows, macOS, or Linux application.",
    items: [
      [
        "Installer or package is signed/notarized as required and publisher identity is verified by the OS.",
      ],
      [
        "Fresh install, upgrade, uninstall, repair, and rollback work on supported OS versions and architectures.",
      ],
      [
        "File associations, protocol handlers, auto-start, network prompts, and OS permissions are intentional.",
      ],
      [
        "Auto-update verifies authenticity, handles interruption, and provides a safe recovery path.",
      ],
      [
        "App data, logs, caches, and settings use appropriate OS locations and remain protected.",
      ],
      [
        "Accessibility is checked with native screen readers, keyboard navigation, high contrast, and display scaling.",
      ],
      [
        "Offline work and reconnection are checked if users may work without a network.",
      ],
      [
        "System requirements, release notes, signing identity, and uninstall/support instructions are published.",
      ],
    ],
  },
  {
    title: "Tablet & large screens",
    tag: "TABLET",
    platforms: ["tablet"],
    description:
      "Use when tablets, foldables, or resizable layouts are supported.",
    items: [
      [
        "Layouts use large displays well and remain usable in portrait and landscape.",
      ],
      [
        "Split view, multi-window, resizable windows, external keyboard, pointer, and stylus work where supported.",
      ],
      ["Foldable hinge and device posture behavior are checked if supported."],
      [
        "Touch targets and one-handed reach remain practical on intended device sizes.",
      ],
      [
        "Store compatibility and screenshots accurately represent the tablet experience.",
      ],
    ],
  },
  {
    title: "Release & follow-up",
    description:
      "Observe the rollout, capture what happened, and clean up temporary access.",
    items: [
      [
        "Go/no-go confirms critical checks passed or accepted exceptions have a named owner.",
      ],
      [
        "Release artifact, version, and rollout settings are double-checked before publishing.",
      ],
      [
        "Support and stakeholders have release notes or internal communication as appropriate.",
      ],
      [
        "Production smoke tests pass after rollout, including sign-in and key user journeys.",
      ],
      [
        "Errors, crashes, latency, resource use, core metrics, and support reports are watched during the observation window.",
      ],
      [
        "Stop conditions trigger a pause, rollback, or mitigation with a named decision maker.",
      ],
      ["Customer reports and incidents are triaged and communicated."],
      ["Outcome, exceptions, incidents, and follow-up work are recorded."],
      [
        "Temporary flags, access grants, test data, and credentials are removed or rotated when no longer needed.",
      ],
    ],
  },
];

const STORAGE_KEY = "release-checklist-v1";
const GUEST_KEY = "release-checklist-projects-v1";
let PROJECTS_KEY = GUEST_KEY;
let ACTIVE_PROJECT_KEY = "release-checklist-active-project-v1";
// Keep the original Guest backup intact until its next save. Do not copy
// parameterized targets or grant confirmations to the shortened address.
function cleanLegacyTarget(data) {
  const hidden=hasSensitiveUrlSuffix(data.websiteUrl) || hasEmbeddedCredentials(data.websiteUrl);
  const oldReport=[data.websiteReport,data.websiteReportV2,data.websiteAttempt].some(r=>containsUrlQuery(r));
  const oldScan=hasSensitiveUrlSuffix(data.websiteScan?.targetUrl) || hasEmbeddedCredentials(data.websiteScan?.targetUrl);
  if (!hidden && !oldScan && !oldReport) return data;
  const checks={...data.checks};
  if(hidden) for(const key of Object.keys(checks)) if(key.startsWith("7-")) delete checks[key];
  const clean={...data,checks,websiteReport:null,websiteAttempt:null,websiteScan:null,
    websiteUrl:hasEmbeddedCredentials(data.websiteUrl)?"":hidden?stripQuery(data.websiteUrl):data.websiteUrl};
  delete clean.websiteReportV2;
  if(hidden) {
    clean.fields={...data.fields,"scope-revision":"redacted","target-redacted":"yes"};
    for (const key of Object.keys(clean.fields)) if(key.startsWith("scope-") && key!=="scope-revision") delete clean.fields[key];
    delete clean.localEvidence;
  }
  return clean;
}
function sanitizeWebsiteFields(data) {
  const safe = {
    ...blankState(),
    ...(data && typeof data === "object" && !Array.isArray(data) ? data : {}),
  };
  if (hasEmbeddedCredentials(safe.websiteUrl)) safe.websiteUrl = "";
  if (
    hasEmbeddedCredentials(safe.websiteReport?.requested_url) ||
    hasEmbeddedCredentials(safe.websiteReport?.final_url)
  )
    safe.websiteReport = null;
  return cleanLegacyTarget(safe);
}
function hasEmbeddedCredentials(value) {
  if (typeof value !== "string") return false;
  if (
    /^(?:https?:)?\/\/[^/?#]*@/i.test(value) ||
    /^https?:[^/?#]*@/i.test(value)
  )
    return true;
  try {
    const parsed = new URL(value);
    return Boolean(parsed.username || parsed.password);
  } catch {
    return false;
  }
}
function containsCredentialUrl(value) {
  if (typeof value !== "string") return false;
  return (value.match(/https?:\/\/[^\s"'<>]+/gi) || []).some(
    hasEmbeddedCredentials,
  );
}
function hasQueryString(value) {
  try {
    return Boolean(new URL(value).search);
  } catch {
    return false;
  }
}
function hasSensitiveUrlSuffix(value) {
  if (typeof value === "string" && /[?#]/.test(value)) return true;
  try {
    const url = new URL(value);
    return Boolean(url.search || url.hash);
  } catch {
    return false;
  }
}
function containsUrlQuery(value) {
  if (typeof value === "string") {
    const urls = value.match(/https?:\/\/[^\s"'<>]+/gi) || [];
    return urls.some(hasSensitiveUrlSuffix);
  }
  if (Array.isArray(value)) return value.some(containsUrlQuery);
  if (value && typeof value === "object")
    return Object.values(value).some(containsUrlQuery);
  return false;
}
function isHttpUrl(value) {
  if (
    typeof value !== "string" ||
    value.length > 2048 ||
    !/^https?:\/\//i.test(value)
  )
    return false;
  try {
    const parsed = new URL(value);
    return (
      ["http:", "https:"].includes(parsed.protocol) &&
      Boolean(parsed.hostname) &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}
function scanTargetKey(value) {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    return url.href;
  } catch {
    return null;
  }
}
function stripQuery(value) {
  try {
    const url = new URL(value);
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return value;
  }
}
function sameWebsiteTarget(left, right) {
  const a = scanTargetKey(left),
    b = scanTargetKey(right);
  return a !== null && a === b;
}
function samePageTarget(left, right) {
  try {
    const a = new URL(left),
      b = new URL(right);
    a.username = b.username = "";
    a.password = b.password = "";
    return a.href === b.href;
  } catch {
    return left === right;
  }
}
function normalizeReport(report, withPrior = true) {
  if (report == null) return null;
  if (
    !report ||
    typeof report !== "object" ||
    !Array.isArray(report.checks) ||
    report.checks.length > 256 ||
    !isHttpUrl(report.requested_url) ||
    !isHttpUrl(report.final_url) ||
    (report.target_url != null && !isHttpUrl(report.target_url))
  )
    throw new Error("Unsupported checklist project file.");
  const statuses = new Set([
    "pass",
    "fail",
    "warning",
    "manual",
    "needs_attention",
    "not_detected", "unavailable", "skipped", "not_applicable",
  ]);
  const checks = report.checks.map((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.label !== "string" ||
      typeof item.details !== "string" ||
      !statuses.has(item.status) ||
      item.label.length > 160 ||
      item.details.length > 32768 ||
      containsCredentialUrl(item.label) ||
      containsCredentialUrl(item.details) ||
      (item.evidence != null && typeof item.evidence !== "string") ||
      (typeof item.evidence === "string" &&
        containsCredentialUrl(item.evidence)) ||
      (item.guide_url != null && !isHttpUrl(item.guide_url))
    )
      throw new Error("Unsupported checklist project file.");
    return {
      key: typeof item.key === "string" ? item.key.slice(0, 100) : "",
      label: item.label,
      details: item.details,
      status: item.status,
      evidence:
        typeof item.evidence === "string"
          ? item.evidence.slice(0, 32768)
          : null,
      guide_url: isHttpUrl(item.guide_url) ? item.guide_url : null,
    };
  });
  const partialPrior = withPrior && report.previousPartial ? normalizeReport(report.previousPartial, false) : null;
  const prior = withPrior && report.previous
    ? normalizeReport(report.previous, false) : null;
  return {
    ...(partialPrior?.partial && partialPrior.target_url && samePageTarget(partialPrior.target_url, report.target_url) &&
      samePageTarget(partialPrior.requested_url, stripQuery(partialPrior.target_url)) ? {previousPartial: partialPrior} : {}),
    ...(prior?.target_url && samePageTarget(prior.target_url, report.target_url) &&
      samePageTarget(prior.requested_url, stripQuery(prior.target_url)) ? {previous: prior} : {}),
    requested_url: stripQuery(report.requested_url),
    final_url: stripQuery(report.final_url),
    ...(typeof report.target_url === "string"
      ? { target_url: report.target_url }
      : {}),
    requested_url_redacted: report.requested_url_redacted === true,
    final_url_redacted: report.final_url_redacted === true,
    checked_at_unix: report.checked_at_unix != null && Number.isFinite(Number(report.checked_at_unix))
      ? Number(report.checked_at_unix)
      : null,
    checks,
    historical: report.historical === true,
    version: report.version === 2 ? 2 : 1,
    partial: report.partial === true,
    outcome: typeof report.outcome === "string" && !containsCredentialUrl(report.outcome) ? report.outcome.slice(0, 200) : "",
    reserved: ["robots", "page"].includes(report.reserved) ? report.reserved : null,
    binding: typeof report.binding === "string" ? report.binding.slice(0,512) : null,
    build: typeof report.build === "string" ? report.build.slice(0, 100) : null,
    requests: Array.isArray(report.requests) ? report.requests.filter((v) => ["robots", "page"].includes(v)).slice(0, 2) : [],
  };
}
function normalizeProjectData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new Error("Unsupported checklist project file.");
  const validPlatforms = new Set([
    "website",
    "ios",
    "android",
    "desktop",
    "tablet",
  ]);
  if (
    !Array.isArray(data.platforms) ||
    data.platforms.some((value) => !validPlatforms.has(value))
  )
    throw new Error("Unsupported checklist project file.");
  const allowedChecks = new Set(
    sections.flatMap((section, si) =>
      section.items.map((_, ii) => `${si}-${ii}`),
    ),
  );
  if (
    !data.checks ||
    typeof data.checks !== "object" ||
    Array.isArray(data.checks) ||
    Object.entries(data.checks).some(
      ([key, value]) => !allowedChecks.has(key) || typeof value !== "boolean",
    )
  )
    throw new Error("Unsupported checklist project file.");
  if (
    data.fields != null &&
    (!data.fields ||
      typeof data.fields !== "object" ||
      Array.isArray(data.fields) ||
      Object.values(data.fields).some((value) => typeof value !== "string"))
  )
    throw new Error("Unsupported checklist project file.");
  if (
    data.websiteUrl != null &&
    (typeof data.websiteUrl !== "string" ||
      data.websiteUrl.length > 2048 ||
      hasEmbeddedCredentials(data.websiteUrl) ||
      (data.websiteUrl !== "" && !isHttpUrl(data.websiteUrl)))
  )
    throw new Error(
      "Imported website URLs must be valid HTTP or HTTPS addresses without credentials.",
    );
  const websiteUrl = typeof data.websiteUrl === "string" ? data.websiteUrl : "";
  let websiteReport = normalizeReport(data.websiteReportV2 ?? data.websiteReport);
  let websiteAttempt = normalizeReport(data.websiteAttempt);
  if (websiteAttempt && (!websiteAttempt.partial || !websiteAttempt.target_url ||
      !samePageTarget(websiteAttempt.target_url, websiteUrl) ||
      !samePageTarget(websiteAttempt.requested_url, stripQuery(websiteUrl)))) websiteAttempt = null;
  const reportMismatch = Boolean(
    websiteReport &&
    (!websiteReport.target_url ||
      scanTargetKey(websiteReport.target_url) !== scanTargetKey(websiteUrl) ||
      scanTargetKey(stripQuery(websiteReport.target_url)) !==
        scanTargetKey(websiteReport.requested_url)),
  );
  if (reportMismatch) websiteReport = null;
  const checks = { ...data.checks };
  if (reportMismatch) {
    const websiteIndex = sections.findIndex(
      (section) => section.title === "Website",
    );
    sections[websiteIndex].items.forEach(
      (_, index) => delete checks[`${websiteIndex}-${index}`],
    );
  }
  return {
    ...sanitizeWebsiteFields({
      ...blankState(),
      platforms: data.platforms,
      checks,
      fields: data.fields || {},
      websiteUrl,
      websiteReport,
      websiteAttempt,
      ...(data.snapshots ? {snapshots:reviewCards.clean(data.snapshots)} : {}),
      ...(data.localEvidence ? {localEvidence:releaseEvidence.clean(data.localEvidence)} : {}),
      websiteScan: null,
    }),
    ...Object.fromEntries(
      ["auto", "reports", "queries", "includeQuery", "expand", "promotions"]
        .filter((key) => typeof data[key] === "boolean")
        .map((key) => [key, data[key]]),
    ),
    websiteScan: null,
  };
}
const checkModes = {
  "1-3": {
    label: "Manual confirmation",
    resource: {
      label: "Dependabot guide",
      href: "https://docs.github.com/en/code-security/getting-started/dependabot-quickstart-guide",
    },
  },
  "3-2": {
    label: "Manual confirmation",
    resource: {
      label: "OWASP TLS guide",
      href: "https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html",
    },
  },
  "4-5": {
    label: "Manual confirmation",
    resource: {
      label: "WCAG quick reference",
      href: "https://www.w3.org/WAI/WCAG22/quickref/",
    },
  },
  "5-1": {
    label: "Manual confirmation",
    resource: {
      label: "Web Vitals guide",
      href: "https://web.dev/articles/vitals",
    },
  },
  "5-4": {
    label: "Manual confirmation",
    resource: { label: "Monitoring guidance", href: "https://sre.google/sre-book/monitoring-distributed-systems/" },
  },
  "7-1": {
    label: "Manual confirmation",
    resource: {
      label: "Responsive design guide",
      href: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Responsive_Design",
    },
  },
  "7-2": {
    label: "Partial URL scan + manual review",
    resource: {
      label: "OWASP security headers",
      href: "https://owasp.org/www-project-secure-headers/",
    },
  },
  "7-3": {
    label: "Partial scan + content review",
    resource: {
      label: "Metadata guide",
      href: "https://developers.google.com/search/docs/appearance/title-link",
    },
  },
  "7-6": {
    label: "Manual confirmation",
    resource: {
      label: "OWASP testing guide",
      href: "https://owasp.org/www-project-web-security-testing-guide/",
    },
  },
  "8-0": {
    label: "Manual confirmation",
    resource: {
      label: "Apple app signing",
      href: "https://developer.apple.com/support/code-signing/",
    },
  },
  "8-1": {
    label: "Manual confirmation",
    resource: {
      label: "Google Play release guide",
      href: "https://support.google.com/googleplay/android-developer/answer/9859348",
    },
  },
  "9-0": {
    label: "Manual confirmation",
    resource: {
      label: "Windows app signing",
      href: "https://learn.microsoft.com/en-us/windows/msix/package/signing-package-overview",
    },
  },
  "9-1": {
    label: "Manual confirmation",
    resource: {
      label: "Apple notarization",
      href: "https://developer.apple.com/documentation/security/notarizing_macos_software_before_distribution",
    },
  },
  "10-1": {
    label: "Manual confirmation",
    resource: {
      label: "Android large screens",
      href: "https://developer.android.com/guide/topics/large-screens",
    },
  },
};
const observations = {
  "0-6": ["owner"],
  "1-6": ["version"],
  "2-0": ["http_status"],
  "2-5": ["language"],
  "3-2": ["https"],
  "3-4": [
    "strict-transport-security",
    "content-security-policy",
    "x-content-type-options",
    "referrer-policy",
  ],
  "4-2": ["viewport", "c005"],
  "4-1": ["c050", "c055", "c060"],
  "4-3": ["alt", "c059", "c061"],
  "4-4": ["c051"],
  "4-5": ["language", "html_title", "c034", "c053", "c054"],
  "4-6": ["viewport"],
  "5-0": ["response_time", "c073"],
  "6-1": ["redirects", "https", "cache-control"],
  "7-0": ["http_status", "c023", "c030"],
  "7-1": ["viewport"],
  "7-2": ["redirects", "https", "c001", "c002", "c015"],
  "7-3": ["html_title", "description", "c003", "c006", "c008", "c009", "c011", "c012"],
  "7-5": ["cache-control"],
  "7-7": ["response_time"],
  "11-1": ["version"],
  "11-3": ["http_status"],
};
const icons = {
  house:
    '\n  <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />\n  <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />\n',
  "square-check-big":
    '\n  <path d="M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.344" />\n  <path d="m9 11 3 3L22 4" />\n',
  radio:
    '\n  <path d="M16.247 7.761a6 6 0 0 1 0 8.478" />\n  <path d="M19.075 4.933a10 10 0 0 1 0 14.134" />\n  <path d="M4.925 19.067a10 10 0 0 1 0-14.134" />\n  <path d="M7.753 16.239a6 6 0 0 1 0-8.478" />\n  <circle cx="12" cy="12" r="2" />\n',
  settings:
    '\n  <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />\n  <circle cx="12" cy="12" r="3" />\n',
  orbit:
    '\n  <path d="M20.341 6.484A10 10 0 0 1 10.266 21.85" />\n  <path d="M3.659 17.516A10 10 0 0 1 13.74 2.152" />\n  <circle cx="12" cy="12" r="3" />\n  <circle cx="19" cy="5" r="2" />\n  <circle cx="5" cy="19" r="2" />\n',
  "chevrons-up-down":
    '\n  <path d="m7 15 5 5 5-5" />\n  <path d="m7 9 5-5 5 5" />\n',
  "circle-help":
    '\n  <circle cx="12" cy="12" r="10" />\n  <path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5" />\n  <path d="M12 17h.01" />\n',
  "cloud-check":
    '\n  <path d="m17 15-5.5 5.5L9 18" />\n  <path d="M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327" />\n',
  globe:
    '\n  <circle cx="12" cy="12" r="10" />\n  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />\n  <path d="M2 12h20" />\n',
  laptop:
    '\n  <path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z" />\n  <path d="M20.054 15.987H3.946" />\n',
  smartphone:
    '\n  <rect x="6" y="2" width="12" height="20" rx="2" ry="2" />\n  <path d="M12 18h.01" />\n',
  monitor:
    '\n  <rect width="20" height="14" x="2" y="3" rx="2" />\n  <line x1="8" x2="16" y1="21" y2="21" />\n  <line x1="12" x2="12" y1="17" y2="21" />\n',
  tablet:
    '\n  <rect width="16" height="20" x="4" y="2" rx="2" ry="2" />\n  <line x1="12" x2="12.01" y1="18" y2="18" />\n',
  check: '\n  <path d="M20 6 9 17l-5-5" />\n',
  download:
    '\n  <path d="M12 15V3" />\n  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />\n  <path d="m7 10 5 5 5-5" />\n',
  upload:
    '\n  <path d="M12 3v12" />\n  <path d="m17 8-5-5-5 5" />\n  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />\n',
  play: '\n  <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />\n',
  target:
    '\n  <circle cx="12" cy="12" r="10" />\n  <circle cx="12" cy="12" r="6" />\n  <circle cx="12" cy="12" r="2" />\n',
  "code-xml":
    '\n  <path d="m18 16 4-4-4-4" />\n  <path d="m6 8-4 4 4 4" />\n  <path d="m14.5 4-5 16" />\n',
  "flask-conical":
    '\n  <path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2" />\n  <path d="M6.453 15h11.094" />\n  <path d="M8.5 2h7" />\n',
  shield:
    '\n  <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />\n',
  accessibility:
    '\n  <path d="M13.76 17.5a5 5 0 0 0-6.88-6" />\n  <path d="M18 19v-5.78a1 1 0 0 0-1.196-.98L13 13" />\n  <path d="M4.24 14.5a5 5 0 0 0 6.88 6" />\n  <path d="m5 8 2.527-2.527a1 1 0 0 1 1.091-.215l4.802 2a.5.5 0 0 1 .215.753L11.14 11.5" />\n  <circle cx="16" cy="4" r="1" fill="currentColor" />\n',
  gauge:
    '\n  <path d="m12 14 4-4" />\n  <path d="M3.34 19a10 10 0 1 1 17.32 0" />\n',
  server:
    '\n  <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />\n  <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />\n  <line x1="6" x2="6.01" y1="6" y2="6" />\n  <line x1="6" x2="6.01" y1="18" y2="18" />\n',
  rocket:
    '\n  <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />\n  <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09" />\n  <path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z" />\n  <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05" />\n',
  "chevron-right": '\n  <path d="m9 18 6-6-6-6" />\n',
  "chevron-down": '\n  <path d="m6 9 6 6 6-6" />\n',
  "triangle-alert":
    '\n  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />\n  <path d="M12 9v4" />\n  <path d="M12 17h.01" />\n',
  hand: '\n  <path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />\n  <path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2" />\n  <path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8" />\n  <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />\n',
  search:
    '\n  <path d="m21 21-4.34-4.34" />\n  <circle cx="11" cy="11" r="8" />\n',
  plus: '\n  <path d="M5 12h14" />\n  <path d="M12 5v14" />\n',
  calendar:
    '\n  <path d="M8 2v3" />\n  <path d="M16 2v3" />\n  <rect x="3" y="3" width="18" height="18" rx="2" />\n  <path d="M3 9h18" />\n',
  clock: '\n  <circle cx="12" cy="12" r="10" />\n  <path d="M12 6v6l4 2" />\n',
  tag: '\n  <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />\n  <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />\n',
  "circle-check":
    '\n  <circle cx="12" cy="12" r="10" />\n  <path d="m16 9-5.5 5.5L8 12" />\n',
  camera:
    '\n  <path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" />\n  <circle cx="12" cy="13" r="3" />\n',
  activity:
    '\n  <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />\n',
  layers:
    '\n  <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />\n  <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />\n  <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />\n',
  link: '\n  <path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13" />\n  <path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11" />\n  <path d="m9 15 6-6" />\n',
  pencil:
    '\n  <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />\n  <path d="m15 5 4 4" />\n',
  "external-link":
    '\n  <path d="M15 3h6v6" />\n  <path d="M10 14 21 3" />\n  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />\n',
  circle: '\n  <circle cx="12" cy="12" r="10" />\n',
  user: '\n  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />\n  <circle cx="12" cy="7" r="4" />\n',
};
const $ = (q) => document.querySelector(q),
  esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"),
  icon = (k, size = 21) =>
    `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[k] || icons.check}</svg>`;
const types = {
    website: "Website",
    ios: "iOS",
    android: "Android",
    desktop: "Desktop",
    tablet: "Tablet",
  },
  pages = ["Overview", "Checklist", "Live scan", "Settings"],
  symbols = [
    "target",
    "code-xml",
    "flask-conical",
    "shield",
    "accessibility",
    "gauge",
    "server",
    "globe",
    "smartphone",
    "monitor",
    "tablet",
    "rocket",
  ];
const blankState = () => ({ fields: {}, checks: {}, platforms: [] }),
  uid = () =>
    crypto.randomUUID?.() ??
    Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
let projects = [], project, state = blankState(), page = 4,
  tab = 0,
  mode = "All",
  category = "",
  query = "",
  selected = "",
  expandedCheck = "",
  filter = "All",
  closed = new Set(),
  draft,
  settingsSnapshot,
  noticeTimer;
const generalValues = () => structuredClone([state.fields, state.platforms, state.websiteUrl]);
const web = () => state.platforms.includes("website"),
  dirty = new Set(),
  runs = new Map(),
  polling = new Set();
function notify(message) {
  $("#notice").textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("#notice").textContent = ""), 4500);
}
function sameValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}
function mergeProjectData(base, local, remote) {
  const merged = { ...remote };
  const targetChanged =
    !sameValue(local?.websiteUrl, base?.websiteUrl) ||
    !sameValue(remote?.websiteUrl, base?.websiteUrl);
  const scanKeys = [
    "websiteUrl",
    "websiteRequestId",
    "websiteScan",
    "websiteReport",
    "websiteAttempt",
    ...(targetChanged ? ["localEvidence"] : []),
  ];
  const localScanChanged = scanKeys.some(
    (key) => !sameValue(local?.[key], base?.[key]),
  );
  const remoteScanChanged = scanKeys.some(
    (key) => !sameValue(remote?.[key], base?.[key]),
  );
  const localTargetChanged = !sameValue(local?.websiteUrl, base?.websiteUrl);
  if (localTargetChanged || (localScanChanged && !remoteScanChanged)) {
    for (const key of scanKeys) {
      if (Object.prototype.hasOwnProperty.call(local || {}, key))
        merged[key] = local[key];
      else delete merged[key];
    }
  }
  const scanKeySet = new Set(scanKeys);
  for (const key of new Set([
    ...Object.keys(base || {}),
    ...Object.keys(local || {}),
  ])) {
    if (scanKeySet.has(key)) continue;
    if (key === "checks" || key === "fields" || key === "localEvidence") {
      const basePart = base?.[key] || {},
        localPart = local?.[key] || {},
        mergedPart = { ...(remote?.[key] || {}) };
      for (const itemKey of new Set([
        ...Object.keys(basePart),
        ...Object.keys(localPart),
      ])) {
        if (sameValue(localPart[itemKey], basePart[itemKey])) continue;
        if (Object.prototype.hasOwnProperty.call(localPart, itemKey))
          mergedPart[itemKey] = localPart[itemKey];
        else delete mergedPart[itemKey];
      }
      merged[key] = mergedPart;
      continue;
    }
    if (!sameValue(local?.[key], base?.[key])) {
      if (Object.prototype.hasOwnProperty.call(local || {}, key))
        merged[key] = local[key];
      else delete merged[key];
    }
  }
  if (targetChanged) {
    const websiteIndex = sections.findIndex(
      (section) => section.title === "Website",
    );
    merged.checks = { ...(merged.checks || {}) };
    for (let index = 0; index < sections[websiteIndex].items.length; index++) {
      const checkKey = `${websiteIndex}-${index}`,
        winner = localTargetChanged ? local?.checks : remote?.checks;
      if (Object.prototype.hasOwnProperty.call(winner || {}, checkKey))
        merged.checks[checkKey] = winner[checkKey];
      else delete merged.checks[checkKey];
    }
  }
  return merged;
}

const baselines = new Map();
function reconcile(p, remote) {
  const base = baselines.get(p.id);
  if (!base || sameValue(remote, base)) return;
  const next = mergeProjectData(base.data, p.data, remote.data);
  if (
    !sameValue(next.websiteScan, p.data.websiteScan) ||
    next.websiteUrl !== p.data.websiteUrl
  )
    runs.delete(p.id);
  else next.websiteScan = p.data.websiteScan;
  for (const key of Object.keys(p.data)) {
    if (!Object.hasOwn(next, key)) delete p.data[key];
  }
  Object.assign(p.data, next);
  if (p.name === base.name) p.name = remote.name;
  p.updatedAt = remote.updatedAt;
  baselines.set(p.id, structuredClone(remote));
}
window.addEventListener("storage", (event) => {
  if (event.key === PROJECTS_KEY && event.newValue)
    receiveProjects(JSON.parse(read(PROJECTS_KEY))?.projects || []);
});
function receiveProjects(incoming) {
  for (const remote of incoming) {
    remote.data=cleanLegacyTarget(remote.data);
    const p = projects.find((x) => x.id === remote.id);
    if (!p) {
      projects.push(remote);
      baselines.set(remote.id, structuredClone(remote));
      continue;
    }
    if (dirty.has(p.id) || (p.data.websiteScan && !p.data.websiteScan.id))
      continue;
    reconcile(p, remote);
  }
  const focused = document.activeElement;
  renderShell();
  if (page === 3 && !cloud.hasDraft()) {
    render();
  } else if (page === 3) {
    for (const el of document.querySelectorAll(".pref input")) {
      if (el.checked !== el.defaultChecked) continue;
      const value = state[el.id] ?? ["auto", "reports", "expand"].includes(el.id);
      el.defaultChecked = el.checked = value;
    }
    if (!sameValue(settingsSnapshot, generalValues())) notify("Project details changed in another session. Review before saving.");
  } else if (page === 1 && focused.matches("input,textarea,select")) {
    // Redraw the confirmations and their actions together, even during editing.
    const editing = focused.matches("#detail textarea");
    const previous = selected;
    drawList();
    const editor = $("#detail textarea");
    if (editing && editor && previous === selected) {
      if (focused.value !== editor.value) notify("Note updated from another session.");
      editor.focus({preventScroll: true});
      editor.setSelectionRange(focused.selectionStart, focused.selectionEnd);
      editor.scrollTop = focused.scrollTop;
    }
  } else if (page === 0 || page === 2) {
    refreshScanView();
  } else if (page === 6) {
    reviewCards.draw();
  } else if (page === 5) {
    releaseEvidence.update();
  } else if (page === 1) {
    render();
  }
  if (project) resume(project);
}
// Another tab can download and acknowledge an edit while this tab has
// unsaved manual changes. Detect overlap against this tab's original record.
function diverged(base, local, other) {
  if (!base || !other) return false;
  const changedBoth = (a, b, c) =>
    !sameValue(a, b) && !sameValue(a, c) && !sameValue(b, c);
  if (changedBoth(base.name, local.name, other.name)) return true;

  // A URL and its confirmations form one unit when either target changes.
  if (!samePageTarget(local.data.websiteUrl, other.data.websiteUrl)) {
    const site = (p) => [
      p.data.websiteUrl,
      p.data.websiteScan,
      p.data.websiteReport,
      p.data.websiteAttempt,
      p.data.localEvidence,
      ...sections[7].items.map((_, i) => [
        p.data.checks["7-" + i],
        p.data.fields["note-7-" + i],
      ]),
    ];
    if (changedBoth(site(base), site(local), site(other))) return true;
  }
  const keys = new Set([...Object.keys(base.data), ...Object.keys(local.data)]);
  for (const key of keys) {
    const a = base.data[key], b = local.data[key], c = other.data[key];
    if (key === "fields" || key === "checks") {
      for (const field of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
        if (changedBoth(a?.[field], b?.[field], c?.[field])) return true;
      }
    } else if (changedBoth(a, b, c)) return true;
  }
  return false;
}
function persist(p = project, force = false) {
  dirty.add(p.id);
  if (force || p.data.auto !== false)
    try {
      const saved =
        JSON.parse(localStorage.getItem(PROJECTS_KEY))?.projects || [];
      for(const row of saved) row.data=cleanLegacyTarget(row.data);
      const prior = saved.find((x) => x.id === p.id);
      const refresh = p === project && prior && !sameValue(baselines.get(p.id), prior);
      const updatedAt = new Date().toISOString();
      let incomingCopy;
      if (diverged(baselines.get(p.id), p, prior)) {
        incomingCopy = {
          ...prior, id: uid(), updatedAt,
          name: prior.name + " (other session)",
          data: {...prior.data, websiteScan:
            prior.data.websiteScan?.id && p.data.websiteScan?.id !== prior.data.websiteScan.id
              ? prior.data.websiteScan : null},
        };
        saved.push(incomingCopy);
      } else if (prior) reconcile(p, prior);
      const record = structuredClone({ ...p, updatedAt });
      if (!record.data.websiteScan?.id) record.data.websiteScan = null;
      localStorage.setItem(
        PROJECTS_KEY,
        JSON.stringify({
          version: 1,
          projects: [...saved.filter((x) => x.id !== p.id), record],
        }),
      );
      baselines.set(p.id, record);
      p.updatedAt = updatedAt;
      dirty.delete(p.id);
      if (incomingCopy) {
        projects.push(incomingCopy);
        baselines.set(incomingCopy.id, structuredClone(incomingCopy));
        $("aside .picker select").innerHTML = projectOptions();
        notify("Both edits kept. Review the other session’s copy.");
      }
      cloud.saved();
      if (refresh) receiveProjects([record]);
    } catch (e) {
      notify(e.message || "Storage unavailable");
    }
  statusBar();
}
function statusBar() {
  if ($("#saved"))
    $("#saved").textContent =
      page === 4
        ? "New release"
        : dirty.has(project?.id)
          ? "Unsaved · Save now"
          : "Saved locally";
}
function activate(p) {
  project = p;
  state = p.data;
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, p.id);
  } catch {}
  go(0);
  resume(p);
}
function go(n) {
  page = !project || n === 4 ? 4 : state.platforms.length ? n : 3;
  tab = 0;
  mode = filter = "All";
  category = query = selected = expandedCheck = "";
  closed.clear();
  draft = n === 4 ? blankState() : structuredClone(state);
  render();
  window.scrollTo(0, 0);
}
const groups = (data = state) =>
  sections
    .map((s, i) => ({ ...s, i }))
    .filter(
      (s) =>
        data.platforms.length &&
        (!s.platforms || s.platforms.some((t) => data.platforms.includes(t))),
    );
const rows = (data = state) =>
  groups(data).flatMap((s) =>
    s.items.map(([text], j) => ({
      id: s.i + "-" + j,
      text,
      s,
      auto:
        !!observations[s.i + "-" + j] &&
        (data.platforms.includes("website") ||
          ["owner", "version"].includes(observations[s.i + "-" + j][0])),
    })),
  );
const currentCheck = id => scopeChecks.isCurrent(state,id);
const count = (rs) => rs.filter((r) => currentCheck(r.id)).length,
  bar = (n, total) =>
    `<div class="bar"><i style="width:${(100 * n) / (total || 1)}%"></i></div>`;
function projectLabel(p) {
  const version = p.data.fields.version;
  return /^Scan [0-9-]+ [0-9:]+ UTC$/.test(version) ? p.name + " · " + version : p.name;
}
function projectOptions() {
  return `${page === 4 ? "<option disabled selected>New release</option>" : ""}${projects.map((p) => `<option value="${p.id}" ${project === p && page !== 4 ? "selected" : ""}>${esc(projectLabel(p))}</option>`).join("")}<option value="+">＋ New release</option>`;
}
function renderShell() {
  const available = project && state.platforms.length;
  const destination = (i, label, symbol, style = "") =>
    `<button class="${style} ${page === i ? "active" : ""}" ${page === i ? 'aria-current="page"' : ""} data-click="go" data-arg="${i}" ${available || i === 4 ? "" : "disabled"}>${icon(symbol)}${label}</button>`;
  const review = destination(6, "Review card", "tag");
  const help = `<button aria-label="Help" data-click="help">${icon("circle-help")}</button>`;
  document.body.classList.toggle("creating", page === 4);
  $("aside").innerHTML =
    `<div class="brand"><b aria-hidden="true"><svg viewBox="0 0 28 24" fill="currentColor" focusable="false"><path d="M3 13l5-2 1 3L17 2h5L8 22zM11 13l4-1 1 2L24 2h4L15 22z"/></svg></b>Checklist</div>
    <div class="picker ${projects.length ? "" : "empty"}">${icon("orbit", 28)}<select aria-label="Project" data-change="project">${projectOptions()}</select>${icon("chevrons-up-down", 16)}</div>
    <div class="phone-action">${page === 4 ? help : `<button aria-label="New release" data-click="go" data-arg="4">${icon("plus")}</button>`}</div>
    <nav aria-label="Release">
      ${pages.map((t, i) => destination(i,t,["house", "square-check-big", "radio", "settings"][i])).join("")}
      ${destination(5,"Evidence","layers")}
      ${destination(6,"Review card","tag","rail-action")}
      ${destination(4,"New release","plus","rail-action")}
    </nav><div id="account"></div>`;
  cloud.sidebar();
  $("header").innerHTML =
    `<div>${page === 4 ? "New release" : esc(project.name) + "　/　" + state.platforms.map((t) => types[t]).join(", ") + "　/　<b>" + esc(state.fields.version || "Draft") + "</b>"}</div>
    <span class="phone-action">${review}</span>
    <span class="phone-version">${page === 4 ? "" : esc(state.fields.version || "Draft")}</span>
    <button class="save-state" data-click="saveDirty">${icon("cloud-check")}<span id="saved"></span></button>${help}`;
  statusBar();
}
function render() {
  renderShell();
  $("#view").innerHTML = [overview, list, live, settings, () => setup(false), releaseEvidence.view, reviewCards.view][
    page
  ]();
  if ($("#f-url")) syncTypes();
  if (page === 1) drawList();
  if (page === 5) releaseEvidence.update();
  if (page === 6) reviewCards.draw();
}
function onboarding() {
  return `<div class="title"><h1>New release</h1><button data-click="import">${icon("upload",18)}Import JSON</button></div>
  ${location.protocol === "file:" ? '<p class="hint">Website scans need the Laravel server. Open the hosted Checklist or choose platforms below for an offline checklist.</p>' : `<form class="quick-site" data-submit="quickScan">
    <h2>${icon("globe",25)}Scan a website</h2>
    <p>Enter a public page to start your website checklist.</p>
    <div><input name="address" aria-label="Website URL" inputmode="url" autocomplete="url" spellcheck="false" autocapitalize="none" required maxlength="2048" placeholder="example.com">
    <button class="primary">${icon("play",18)}Scan website</button></div>
    <small>Only scan where permitted. We check robots.txt and the exact HTTPS page. Never enter private or signed links.</small>
  </form>`}`;
}
function websitePreferences(fields) {
  const options = [
    ["indexIntent","Search visibility",["Indexable","Exclude from search"]],
    ["pageKind","Page type",["Public content","Web application","Authenticated content"]],
    ["videoIntent","Video with speech",["Expected","None"]],
  ];
  return `<details id="website-preferences"><summary>Website checks</summary>
    <p>These preferences guide your private review. They do not change the public badge. Scan public pages only.</p>
    ${options.map(([key,label,values])=>`<label class="field">${label}<select name="${key}">
      <option value="">Decide later</option>${values.map(v=>`<option ${fields[key]===v?"selected":""}>${v}</option>`).join("")}</select></label>`).join("")}
    <label class="field">Supported language tags<input name="siteLanguages" maxlength="100" placeholder="en, da, de" value="${esc(fields.siteLanguages)}"></label></details>`;
}

function projectAssessment(report) {
  const f=state.fields, rows=[];
  const observed=key=>report.checks.find(c=>c.key===key);
  const add=(name,ok,advice)=>rows.push(`<li><strong>${name} · ${ok==null?"Review":ok?"Matches":"Check"}</strong> ${advice}</li>`);
  if(f.indexIntent) {
    const rule=observed("c002")?.evidence;
    add("Search visibility",["excluded","unrestricted"].includes(rule)? (rule==="excluded")===(f.indexIntent==="Exclude from search"):null,
      "Compare robots directives with your intended audience. Crawlers may have separate rules.");
  }
  if(f.pageKind==="Authenticated content") add("Private content",null,"Keep authenticated pages out of public scans. Verify access and caching in an owner test.");
  if(f.pageKind==="Web application") add("Web application metadata",observed("c011")?.evidence==="web-application"?true:null,"Check WebApplication type, name, platform and URL in JSON-LD.");
  if(f.pageKind==="Public content") add("Public metadata",["c001","description","c006"].every(k=>observed(k)?.status==="pass"),"Review canonical, description and sharing fields.");
  if(f.siteLanguages?.trim()){
    const lang=observed("language")?.evidence;
    add("Page language",lang?f.siteLanguages.toLowerCase().split(/[,\s]+/).includes(lang):null,"Match the declared language to one of your supported tags and proofread each locale.");
  }
  if(f.videoIntent){
    const status=observed("c061")?.status;
    add("Video captions in original HTML",!status?null:status==="not_applicable"?(f.videoIntent==="None"?true:null):status==="warning"&&f.videoIntent==="Expected"?false:null,"Check rendered video, spoken content and caption accuracy.");
  }
  return `<details class="project-assessment"><summary>Project preferences · private</summary>
    ${rows.length?`<ul>${rows.join("")}</ul>`:"<p>Set search visibility, page type, languages and video expectations.</p>"}
    <button data-click="go" data-arg="3">Edit website checks</button></details>`;
}

function setup(edit) {
  if (edit) settingsSnapshot = generalValues();
  const d = edit ? state : blankState();
  draft = structuredClone(d);
  return `${edit ? "" : onboarding()}<form class="release-form" data-submit="createRelease" data-arg="${edit}">
  ${edit ? '<h2>What are you releasing?</h2><p class="platform-help">Select one or more platforms.</p>' :
    '<h2>Plan an app or custom release</h2><p class="platform-copy">Choose one or more platforms to set up a checklist without scanning.</p>'}<div class="tiles">${Object.entries(
    types,
  )
    .map(
      ([k, t], i) =>
        `<label><input type="checkbox" name="platform" value="${k}" data-change="syncTypes" ${d.platforms.includes(k) ? "checked" : ""}><span aria-hidden="true">${icon(["laptop", "smartphone", "smartphone", "monitor", "tablet"][i], 74)}${i === 2 ? '<em><svg viewBox="0 0 12 14" fill="currentColor" focusable="false"><circle cx="3" cy="7" r="2.3"/><circle cx="9" cy="7" r="2.3"/></svg></em>' : ""}</span>${t}</label>`,
    )
    .join("")}</div>
 <div class="split"><section><h2>Release details</h2>${[
   ["product", "Product name"],
   ["version", "Version"],
   ["owner", "Release owner"],
   ["date", "Target date"],
   ["url", "Website URL"],
 ]
   .map(
     ([key, title]) =>
       `<label class="field" id="f-${key}" ${key === "url" && !d.platforms.includes("website") ? "hidden" : ""}>${title}<input name="${key}" type="${key === "date" ? "date" : key === "url" ? "url" : "text"}" maxlength="${key === "url" ? 2048 : 100}" value="${esc(key === "url" ? d.websiteUrl : d.fields[key])}" placeholder="${{ product: "Project name", version: "2.4", owner: "Your name", url: "https://example.com" }[key] || ""}" ${key === "product" ? "required" : ""}></label>`,
   )
   .join("")}
 ${websitePreferences(d.fields)}
 ${edit ? ["decision", "decision-maker", "release-window"].map((k) => `<label class="field">${k.replace("-", " ")}<input name="${k}" value="${esc(d.fields[k])}"></label>`).join("") + `<label class="field">Exceptions<textarea name="exceptions">${esc(d.fields.exceptions)}</textarea></label>` + releaseEvidence.profile() : ""}</section><section class="summary"><h2>Your checklist</h2><div class="paper">${icon("square-check-big", 84)}${icon("pencil", 68)}</div><div id="counts">${summary()}</div></section></div>
 <footer><button class="primary" id="create">${edit ? "Save changes" : "Create release →"}</button>${!edit ? '<button type="button" data-click="go" data-arg="0">Cancel</button>' : ""}</footer></form>`;
}
function summary() {
  let r = rows(draft),
    auto = r.filter((x) => x.auto).length;
  return `<h3>${r.length} checks in ${groups(draft).length} categories</h3><p>${icon("circle-check")} ${auto} assisted</p><p>${icon("hand")} ${r.length - auto} manual</p>`;
}
function syncTypes() {
  draft.platforms = Array.from(
    document.querySelectorAll(".tiles input:checked"),
    (el) => el.value,
  );
  if (page === 4) {
    const custom = draft.platforms.length > 0;
    const quick = $(".quick-site");
    if (quick) quick.hidden = custom;
    $(".release-form .split").hidden = !custom;
    $(".release-form footer").hidden = !custom;
    $("#f-product input").required = custom;
    $(".platform-copy").textContent = custom && quick
      ? "Select all that apply. Clear the selection to return to the website scan."
      : "Choose one or more platforms to set up a checklist without scanning.";
  }
  $("#counts").innerHTML = summary();
  $("#f-url").hidden = !draft.platforms.includes("website");
  $("#website-preferences").hidden = $("#f-url").hidden;
  $("#f-url input").disabled = $("#f-url").hidden;

}

function valid(url) {
  return (
    isHttpUrl(url) &&
    !hasEmbeddedCredentials(url) && !hasSensitiveUrlSuffix(url) &&
    !new URL(url).port &&
    new URL(url).href.length <= 2048
  );
}
function setTarget(d, url) {
  if (url && !valid(url)) {
    notify(
      "Use a complete public HTTP or HTTPS address without credentials, custom ports, query strings or fragments.",
    );
    return false;
  }
  if (samePageTarget(d.websiteUrl || "", url)) {
    delete d.fields["target-redacted"];
    return true;
  }
  if (d.websiteScan) {
    notify("Cancel the active scan before changing the target.");
    return false;
  }
  const ids = Object.keys(d.checks).filter(
    (k) => k.startsWith("7-") && d.checks[k],
  );
  if (
    ids.length &&
    !confirm("Changing the URL clears website confirmations. Continue?")
  )
    return false;
  ids.forEach((k) => delete d.checks[k]);
  d.fields["scope-revision"] = uid();
  delete d.fields["target-redacted"];
  d.websiteUrl = url;
  d.websiteScan = d.websiteReport = d.websiteAttempt = null;
  return true;
}
function createRelease(e, edit) {
  e.preventDefault();
  if (edit && !sameValue(settingsSnapshot, generalValues())) {
    if (confirm("Project details changed in another tab. Discard this form and load the latest settings?")) go(3);
    return;
  }
  syncTypes();
  const data = new FormData(e.target),
    name = data.get("product").trim();
  if (!draft.platforms.length || !name)
    return notify("Select a release type and enter a product name.");
  if(edit && ["desktop","tablet"].some(profile=>draft.platforms.includes(profile) &&
      ownerReports.systems[profile].every(system=>data.get("exclude-"+profile+"-"+system)==="yes")))
    return notify("Include at least one system for each selected desktop or tablet platform.");
  const d = edit ? state : draft;
  if (
    !setTarget(
      d,
      draft.platforms.includes("website") ? data.get("url").trim() : "",
    )
  )
    return;
  const priorScope = scopeChecks.scope(d,false);
  d.platforms = draft.platforms;
  for (let [k, v] of data)
    if (!["platform", "url"].includes(k)) d.fields[k] = v.trim();
  if (edit) {
    if (priorScope !== scopeChecks.scope(d,false)) d.fields["scope-revision"] = uid();
    project.name = name;
    if (!d.websiteScan) runs.delete(project.id);
    persist(project, true);
    activate(project);
  } else {
    addRelease(name, d);
  }
}
function addRelease(name, data) {
  const p = { id: uid(), name, data };
  if (!cloud.fits([...projects, p])) return notify("This project would exceed the 900 KB sync limit. Use Guest mode or a smaller project.");
  projects.push(p);
  persist(p, true);
  activate(p);
  return p;
}
function openGroup(i, id = "") {
  go(1);
  category = String(i);
  selected = expandedCheck = id;
  $("#category").value = category;
  drawList();
  if (id && stackedChecks.matches) revealCheck();
}
const attention = (c) =>
  ["warning", "fail", "needs_attention"].includes(c.status);
const staleReport = (report) => !!report && (
  report.binding !== scopeChecks.confirmationScope(state) || report.historical || !report.build || report.build !== state.fields.version ||
  !Number.isSafeInteger(report.checked_at_unix) || report.checked_at_unix > Date.now()/1000 + 60 || Date.now() / 1000 - report.checked_at_unix > 86400
);
const findings = () =>
  (state.websiteScan ? runs.get(project.id)?.checks : (state.websiteAttempt || state.websiteReport)?.checks) || [];
function retainedFindings() {
  const active = state.websiteScan;
  const report = active || state.websiteAttempt || state.websiteReport;
  const stale = staleReport(active ? {...active,checked_at_unix:runs.get(project.id)?.latest?.checked_at_unix} : report);
  const latest = findings().map((c) => ({...c, build:report?.build || "",
    observedAt:active ? runs.get(project.id)?.latest?.checked_at_unix : report?.checked_at_unix,
    label:(stale ? "Historical · " : "") + c.label, stale}));
  if (!state.websiteAttempt && !state.websiteScan) return latest;
  const visible = [...latest];
  const seen = new Set(visible.map(item => item.key + "|" + item.status));
  for (const prior of [state.websiteAttempt, state.websiteAttempt?.previous, state.websiteReport]) {
    for (const c of prior?.checks || []) {
      const key = c.key + "|" + c.status;
      if (seen.has(key)) continue;
      seen.add(key);
      visible.push({...c, build:prior.build || "", observedAt:prior.checked_at_unix, label: "Previous scan · " + c.label, stale: true});
    }
  }
  return visible;
}
const evidence = (r) => {
  const keys = observations[r.id] || [];
  const key = keys[0];
  if (key === "owner" || key === "version") {
    const value = state.fields[key]?.trim();
    return [{ local: true, label: key === "owner" ? "Release owner" : "Version",
      status: value ? "Provided" : "Missing", details: value || "Add this in General settings." }];
  }
  return web() ? retainedFindings().filter((c) => keys.includes(c.key)) : [];
};
function refreshScanView() {
  const prior = $(".scan input");
  const focused = prior && document.activeElement === prior;
  const edited = prior && prior.value !== prior.defaultValue;
  render();
  const next = $(".scan input");
  if (!next) return;
  if (edited) {
    next.defaultValue = prior.defaultValue;
    next.value = prior.value;
  }
  if (focused) next.focus({preventScroll: true});
}
function submitScan(input) {
  const current = state.websiteUrl || "";
  const requested = input.value.trim();
  if (input.defaultValue !== current && requested !== current &&
      !confirm("The project URL changed in another session. Replace it with this draft and run a scan?")) {
    input.defaultValue = input.value = current;
    return;
  }
  start(requested);
}
function scanForm() {
  return `<form class="scan" data-submit="submitScan">${icon("globe")}<input aria-label="Website URL" name="targetUrl" type="url" required placeholder="https://example.com" value="${esc(state.websiteUrl)}"><button class="primary">${icon("play")}${state.websiteScan ? "View scan" : "Run scan"}</button>${state.websiteReport ? "<small>" + (staleReport(state.websiteReport) ? "Historical · " : "Last completed scan · ") + esc(new Date(state.websiteReport.checked_at_unix * 1000).toLocaleString()) + "</small>" : ""}</form><small>Check a public HTTPS page only where ordinary automated reads are permitted. Requests are limited to /robots.txt and this exact page. No redirects, scripts or linked resources.</small>`;
}
function overview() {
  const rs = rows(),
    n = count(rs),
    pct = Math.round((100 * n) / rs.length) || 0,
    results = releaseEvidence.results(),
    seen = new Set(results.map(r=>r.item.id)),
    issues = [
      ...results.filter(attention).map(r=>({evidenceId:r.item.id,label:r.item.label})),
      ...(web() ? retainedFindings().filter(c=>attention(c) && (c.stale || (!seen.has(c.key) && !/^c\d{3}$/.test(c.key)))) : []),
    ];
  return `<div class="title"><h1>Release overview</h1><button data-click="backup">${icon("download")}Export</button></div>${web() ? scanForm() : ""}
 ${web() && state.fields["target-redacted"]==="yes"?"<p class='warn'>Private URL components were removed. Review the public address in Settings and reconfirm website decisions.</p>":""}
 ${web() && state.websiteAttempt && !state.websiteScan ? '<p class="warn">Last attempt incomplete. Earlier results may be stale. <button data-click="go" data-arg="2">Review attempt</button></p>' : ""}
 <div class="evidence-link"><div>${icon("layers")}<b>Release evidence</b><small>Check release details and review local reports.</small></div><button data-click="go" data-arg="5">View evidence →</button></div>
 <div class="split overview-sections"><section><h2>Categories</h2>${groups()
   .map((s) => {
     const g = rs.filter((r) => r.s.i === s.i);
     return `<button class="group" data-click="group" data-arg="${s.i}">${icon(symbols[s.i])}<b>${esc(s.title)}</b>${bar(count(g), g.length)}<span>${count(g)}/${g.length}</span>${icon("chevron-right", 17)}</button>`;
   })
   .join("")}</section>
 <div><section class="score"><div class="ring" style="--pct:${pct}%"><b>${pct}%</b></div>${n} of ${rs.length} confirmed</section><section><h2>Needs attention</h2>${
   issues
     .map((c) => {
       if (c.evidenceId) return `<button class="issue" data-click="releaseEvidence-openItem" data-arg="${c.evidenceId}">${icon("triangle-alert")}${esc(c.label)}</button>`;
       const r = rs.find((r) => observations[r.id]?.includes(c.key));
       return `<button class="issue" data-click="${r ? 'group':'go'}" data-arg="${r ? r.s.i : 2}" data-anchor="${r?.id || ''}">${icon("triangle-alert")}${esc(c.label)}</button>`;
     })
     .join("") ||
   "<p>" +
     (web() && (state.websiteAttempt || state.websiteScan) ? "Scan incomplete." : web() && !state.websiteReport
       ? "Run a scan to see findings."
       : "No current warnings in the available evidence. Review missing evidence separately.") +
     "</p>"
 }<button class="issue" data-click="go" data-arg="1">${icon("hand")}${rs.length - n} checks remaining</button></section></div></div>`;
}
function list() {
  return `<div class="title"><h1>Release checklist</h1><div id="progress"></div></div><div class="split work"><div><div class="filters"><input type="search" aria-label="Search checks" placeholder="Search checks" data-input="search"><select aria-label="Category" id="category" data-change="category"></select>${["Manual", "Automated"].map((m) => `<button data-mode="${m}" data-click="mode">${m}</button>`).join("")}</div><div id="items"></div></div><section id="detail"></section></div>`;
}
const stackedChecks = matchMedia("(max-width: 980px)");
stackedChecks.addEventListener("change", () => {
  if (page !== 1) return;
  const editor = $("#detail textarea");
  const editing = editor && editor === document.activeElement;
  if (editing) expandedCheck = selected;
  drawList();
  if (editing && $("#detail textarea")) {
    $("#detail textarea").focus();
    $("#detail textarea").setSelectionRange(editor.selectionStart, editor.selectionEnd);
  }
});
function revealCheck() {
  const button = $(".row.chosen button");
  button?.focus({preventScroll:true});
  button?.scrollIntoView({block:"start"});
}
function selectCheck(id) {
  expandedCheck = stackedChecks.matches && expandedCheck === id ? "" : id;
  selected = id;
  drawList();
  if (stackedChecks.matches && expandedCheck) revealCheck();
  else $(`[data-check="${id}"]`)?.focus({preventScroll:true});
}
function checkRow(r) {
  const stacked = stackedChecks.matches;
  const active = (stacked ? expandedCheck : selected) === r.id;
  const label = r.id === "5-4" ? "Set up error monitoring" : r.text;
  const modeLabel = r.auto ? "Scan + review" : "Manual";
  return `<div class="row ${active ? "chosen" : ""}">
    <label class="confirm-target"><input type="checkbox" aria-label="Confirm ${esc(r.text)}" ${currentCheck(r.id) ? "checked" : ""} data-change="toggleCheck" data-arg="${r.id}"></label>
    <button data-check="${r.id}" ${stacked ? `aria-expanded="${active}"` : ""} data-click="selectCheck" data-arg="${r.id}">
      <span>${esc(label)}</span><small class="${r.auto ? "mixed" : ""}">${icon(r.auto ? "monitor" : "hand", 15)}${state.checks[r.id] && !currentCheck(r.id) ? "Reconfirm · " : ""}${modeLabel}</small>
      ${stacked ? icon(active ? "chevron-down" : "chevron-right",18) : "⋯"}
    </button></div>`;
}
function drawList() {
  const available = groups();
  if (!available.some(s => String(s.i) === category)) category = "";
  const picker = $("#category");
  picker.innerHTML = `<option value="">All categories</option>${available.map(s => `<option value="${s.i}">${s.title}</option>`).join("")}`;
  picker.value = category;
  $(".filters input[type=search]").value = query;
  const rs = rows(),
    visible = rs.filter(
      (r) =>
        (!category || String(r.s.i) === category) &&
        (mode === "All" || r.auto === (mode === "Automated")) &&
        r.text.toLowerCase().includes(query.toLowerCase()),
    );
  $("#progress").innerHTML =
    count(rs) + " / " + rs.length + " confirmed" + bar(count(rs), rs.length);
  document
    .querySelectorAll("[data-mode]")
    .forEach((b) => b.classList.toggle("active", mode === b.dataset.mode));
  let current = visible.find((r) => r.id === selected) || visible[0];
  selected = current?.id;
  // Keep the editor outside the list while replacing the rows.
  const detail = $("#detail");
  if (detail.closest("#items")) $(".work").append(detail);
  if (!current || selected !== expandedCheck || closed.has(current.s.i)) expandedCheck = "";
  $("#items").innerHTML =
    groups()
      .map((s) => {
        const g = visible.filter((r) => r.s.i === s.i);
        if (!g.length) return "";
        return `<section class="bucket"><button class="heading" data-click="collapse" data-arg="${s.i}">${icon("chevron-" + (closed.has(s.i) ? "right" : "down"))}${s.title}<span>${count(g)} / ${g.length}</span></button>${closed.has(s.i) ? "" : g.map(checkRow).join("")}</section>`;
      })
      .join("") || "No checks match your filters.";
  detail.hidden = stackedChecks.matches && !expandedCheck;
  if (stackedChecks.matches && expandedCheck) $(".row.chosen").after(detail);
  const r = current,
    tool = checkModes[selected]?.resource;
  $("#detail").innerHTML = !r
    ? "Choose a check"
    : `<h2>${r.id === "5-4" ? "Set up error monitoring" : r.s.title}</h2><small>${icon(r.auto ? "monitor" : "hand", 16)}${state.checks[r.id] && !currentCheck(r.id) ? "Reconfirm · " : ""}${r.auto ? "Scan + review" : "Manual"}</small><p class="${r.id === "5-4" ? "" : "repeated-label"}">${esc(r.text)}</p>
 ${evidence(r)
   .map(
     (c) =>
       `<p class="hint">${!c.local && state.websiteReport?.historical ? "Imported · " : ""}${esc(c.label)} · ${esc(c.status)}<br>${esc(c.details)}</p>`,
   )
   .join("")}
 ${r.id === "5-4" ? "<h3>Steps</h3><ol><li>Connect your app to an error monitoring service.</li><li>Trigger a test error and verify the team receives an alert.</li></ol>" : ""}
 ${tool && !currentCheck(selected) ? `<h3>Free guide</h3><a class="resource" target="_blank" rel="noopener noreferrer" href="${tool.href}">${tool.label} ↗</a>` : ""}
 <h3>Evidence / notes</h3><textarea aria-label="Evidence" placeholder="Add a link or note" data-input="note">${esc(state.fields["note-" + selected])}</textarea><button class="primary" data-click="toggleSelected">${icon("check")}${currentCheck(selected) ? "Reopen check" : "Confirm check"}</button>`;
}
function toggleCheck(id) {
  state.checks[id] = !currentCheck(id);
  if (state.checks[id]) {
    state.fields["confirmed-"+id] = state.fields.version || "";
    state.fields["scope-"+id] = scopeChecks.decisionScope(state);
  } else {
    delete state.fields["confirmed-"+id];
    delete state.fields["scope-"+id];
  }
  const fromEditor = $("#detail").contains(document.activeElement);
  selected = id;
  persist();
  drawList();
  if (fromEditor) $("#detail button")?.focus({preventScroll:true});
  else $(`[data-check="${id}"]`)?.closest(".row").querySelector("input").focus({preventScroll:true});
}

function settings() {
  return (
    `<h1>Project settings</h1><div class="tabs">${["General", "Scanning", "Data & privacy"].map((t, i) => `<button class="${tab === i ? "on" : ""}" data-click="tab" data-arg="${i}">${t}</button>`).join("")}</div>` +
    (tab === 0
      ? setup(true)
      : `
<div class="split"><div><section><h2>${tab === 1 ? "Website scans" : "Browser storage"}</h2>${(tab ===
        1
          ? [
              [
                "expand",
                "Open results after scanning",
                "Show the complete report automatically.",
              ],
            ]
          : [
              [
                "auto",
                "Save progress automatically",
                "Save changes on this device. When off, click Save now in the header.",
              ],
              [
                "promotions",
                "Allow optional promotions",
                "Off by default. Only eligible public findings can show a verified offer after you confirm a need. This never changes scoring.",
              ],
              [
                "reports",
                "Include scan reports in exports",
                "Keep historical results in JSON backups.",
              ],

            ]
        )
          .map(
            ([k, l, h]) =>
              `<label class="pref"><span><b>${l}</b><p>${h}</p></span><input type="checkbox" id="${k}" ${(state[k] ?? ["auto", "reports", "expand"].includes(k)) ? "checked" : ""}></label>`,
          )
          .join("")}</section>
${tab === 2 ? `<section><h2>Project files</h2><p>Back up your project or move it to another device using a JSON file.</p><footer><button data-click="backup">${icon("download")}Export JSON</button><button data-click="import">${icon("upload")}Import JSON</button></footer><button class="danger" data-click="resetProject">Reset project</button></section>${publicScores.management()}` : "<p>Scans inspect one public page. Avoid private and signed URLs. Server results expire after one hour. Local copies stay on this device.</p>"}</div>
<section class="device"><h2>Saved on this device</h2>${icon("laptop", 108)}<p>${icon("orbit")}${esc(project.name)}</p><p>${icon("globe")}${state.platforms.map((t) => types[t]).join(", ")}</p><p>${icon("tag")}${esc(state.fields.version)}</p><p>${icon("clock")}${dirty.has(project.id) ? "Unsaved changes" : esc(new Date(project.updatedAt).toLocaleString())}</p><p class="warn">Clearing site data removes your saved projects from this browser.</p></section></div><footer><button class="primary" data-click="saveSettings">Save changes</button></footer>`)
  );
}
function saveSettings() {
  document
    .querySelectorAll(".pref input")
    .forEach((el) => {
      if (el.checked !== el.defaultChecked) state[el.id] = el.checked;
    });
  persist(project, true);
  render();
  if (!dirty.has(project.id)) notify("Settings saved");
}
function resetProject() {
  if (state.websiteScan) return notify("Cancel the scan before resetting this project.");
  if (
    confirm("Clear checks, scan, notes and release details for this project?")
  ) {
    const wasDirty = dirty.has(project.id);
    const cleared = {
      ...blankState(),
      platforms: state.platforms,
      fields: { product: project.name },
    };
    const replacement = { ...project, data: cleared };
    persist(replacement, true);
    if (dirty.has(project.id)) {
      if (!wasDirty) dirty.delete(project.id);
      statusBar();
      return;
    }
    Object.assign(project, replacement);
    state = project.data;
    runs.delete(project.id);
    go(0);
  }
}
function compatibleExport(data) {
  const full = data.websiteReport;
  if (!full || (full.checks.length <= 30 && full.checks.every(c =>
    ["pass","fail","manual","warning","needs_attention"].includes(c.status)))) return data;
  const legacy = {...full, checks:full.checks.slice(0,30).map((c) =>
    ["pass","fail","manual","warning","needs_attention"].includes(c.status) ? c : {...c, status:"manual"})};
  delete legacy.previous;
  delete legacy.previousPartial;
  return {...data, websiteReport:legacy, websiteReportV2:full};
}
function backup() {
  const data = normalizeProjectData(state);
  if ((hasSensitiveUrlSuffix(data.websiteUrl) || containsUrlQuery(data.websiteReport) || containsUrlQuery(data.websiteAttempt))) {
    data.websiteUrl = stripQuery(data.websiteUrl);
    data.websiteReport = data.websiteAttempt = null;
    for (const k of Object.keys(data.checks))
      if (k.startsWith("7-")) delete data.checks[k];
    notify(
      "Export excludes URL parameters, related evidence and website confirmations.",
    );
  }
  if (state.reports === false) {
    data.websiteReport = data.websiteAttempt = null;
    delete data.snapshots;
  }
  if (state.reports === false || ((hasSensitiveUrlSuffix(state.websiteUrl) || containsUrlQuery(data.localEvidence)))) delete data.localEvidence;
  if (
    (hasSensitiveUrlSuffix(data.websiteUrl) || containsUrlQuery(data)) &&
    !confirm("This file may contain private URL parameters. Export it?")
  )
    return;
  const encode = (record) => new Blob([JSON.stringify({
    format: "release-checklist-project", version: 1, project: {name:project.name, data:record},
  })], {type:"application/json"});
  const compatible = compatibleExport(data);
  let file = encode(compatible);
  if (file.size > 2097152 && compatible.websiteReportV2) {
    file = encode({...compatible,websiteReport:null});
    if (file.size <= 2097152 && !confirm("The full report fits only in the extended export. Older readers will show the checklist without this report. Continue?")) return;
  }
  if (file.size > 2097152) return notify("Export exceeds 2 MiB.");
  let a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = "checklist.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$("#import").onchange = async (e) => {
  try {
    let file = e.target.files[0];
    if (!file) return;
    if (file.size > 2097152) throw Error();
    let j = JSON.parse(await file.text());
    if (
      j.format !== "release-checklist-project" ||
      j.version !== 1 ||
      typeof j.project.name !== "string"
    )
      throw Error();
    const data = normalizeProjectData(j.project.data);
    data.promotions = false;
    if (data.websiteReport) data.websiteReport.historical = true;
    if (data.websiteAttempt) data.websiteAttempt.historical = true;
    for (const entry of Object.values(data.localEvidence || {})) entry.imported = true;
    let p = { id: uid(), name: j.project.name.slice(0, 100), data };
    if (!cloud.fits([...projects, p])) return notify("This project would exceed the 900 KB sync limit. Use Guest mode or a smaller project.");
    projects.push(p);
    persist(p, true);
    activate(p);
  } catch {
    notify("Choose a valid checklist JSON file under 2 MiB.");
  } finally {
    e.target.value = "";
  }
};
function comparison(report, previous = report?.previous) {
  if (!previous) return "";
  const time = previous.checked_at_unix ? new Date(previous.checked_at_unix*1000).toLocaleString() : "Time unavailable";
  const changes = previous.checks.map((c) => {
    const current = report.checks.find((now) => now.key === c.key);
    if (current?.status === c.status && current.details === c.details && current.evidence === c.evidence) return "";
    return `<p>${esc(c.label)} · ${esc(c.status)} → ${esc(current?.status || "not rechecked")}<br>Previous · ${esc(c.details)} ${esc(c.evidence)}${current ? `<br>Current · ${esc(current.details)} ${esc(current.evidence)}` : ""}</p>`;
  }).join("");
  return `<details class="comparison"><summary>Previous ${previous.partial ? "partial " : ""}scan · ${esc(previous.build || "Unspecified build")} · ${esc(time)}</summary>${changes || "<p>No change in previously recorded statuses.</p>"}</details>`;
}
// Publication keys stay on this browser, separate from project exports and sync.
const publicScores = (() => {
  const store = () => PROJECTS_KEY + ":public-score:";
  const ticket = id => PROJECTS_KEY + ":publish:" + id;
  function saved() {
    try {
      return Object.keys(localStorage).filter(k=>k.startsWith(store()))
        .map(k=>JSON.parse(localStorage.getItem(k))).filter(r =>
        /^[a-f0-9]{64}$/.test(r.id) && /^[a-f0-9]{64}$/.test(r.key) && valid(r.url));
    } catch { return []; }
  }
  function remember(p, job, report) {
    try {
      sessionStorage.setItem(ticket(p.id), JSON.stringify({
        id:job.id, token:job.token, time:report.checked_at_unix, url:report.requested_url,
        expires:job.startedAt+3600000
      }));
    } catch {}
  }
  function receipt() {
    try {
      const t = JSON.parse(sessionStorage.getItem(ticket(project.id)));
      if (t && samePageTarget(t.url,state.websiteUrl) && t.time === state.websiteReport?.checked_at_unix &&
        t.expires > Date.now() && scanReadiness()) return t;
    } catch {}
    return null;
  }
  function links(r) {
    if (r.pending) return `<div class="published-score"><strong>${esc(r.url)}</strong>
      <p>Publication unconfirmed. <a href="/scores/${r.id}" target="_blank" rel="noopener noreferrer">Check public link ↗</a></p>
      <button data-click="publicScores-remove" data-arg="${r.id}">Remove public score</button></div>`;
    const page = location.origin + "/scores/" + r.id;
    const markdown = "[![Website scan](" + location.origin + "/badges/" + r.id + ".svg)](" + page + ")";
    return `<div class="published-score"><strong>${esc(r.url)}</strong>
      <p><a href="${esc(page)}" target="_blank" rel="noopener noreferrer">Verify public score ↗</a></p>
      <label>README Markdown<textarea readonly data-click="this-select">${esc(markdown)}</textarea></label>
      <details class="daily-score"><summary>Daily rescans</summary>
        <p>As site owner, add this response header to the exact page. Run a new scan, update the public score, then enable within one hour.</p>
        <code>X-Checklist-Rescan: daily=${r.id}</code>
        <p>We check robots.txt and this page once a day and publish the new totals. A failed scan or missing header pauses updates. Check the verification page for the current schedule.</p>
        <button data-click="publicScores-schedule-start" data-arg="${r.id}">Enable daily rescans</button>
        <button data-click="publicScores-schedule-stop" data-arg="${r.id}">Stop rescans</button>
        <p role="status"></p>
      </details>
      <button data-click="publicScores-copy">Copy badge</button>
      <button class="danger" data-click="publicScores-remove" data-arg="${r.id}">Remove public score</button></div>`;
  }
  function panel() {
    if (location.protocol === "file:") return "";
    const prior = saved().find(r=>samePageTarget(r.url,state.websiteUrl));
    return `<div class="publication"><h3>Verified README badge</h3>
      <p>Publish the exact page URL, scan time and totals. Anyone with the link can see them. Republish here after a new scan to update the same badge. Keep this browser’s data to manage it.</p>
      ${receipt()? `<label><input type="checkbox" name="findings"> Include check names and statuses on the public page and future daily updates</label><button data-click="publicScores-publish">${prior?"Update public score":"Publish verified score"}</button>`
        : "<p>Run a new scan and publish from this tab within one hour.</p>"}
      ${prior?links(prior):""}</div>`;
  }
  function management() {
    const list = saved();
    return list.length ? '<section><h2>Public scores</h2><p>Remove unwanted links before clearing browser data. Cached copies may remain.</p>'+list.map(links).join("")+'</section>' : "";
  }
  async function publish(button) {
    const t = receipt();
    if (!t) return notify("Run a fresh website scan in this tab.");
    const findings = button.closest(".publication").querySelector("[name=findings]").checked;
    if (!confirm("Publish this exact URL, UTC scan time, coverage and score counts"+(findings?", including individual check names and statuses on this and future daily updates":"")+" to anyone with the link?\n\n"+t.url+"\n\nThis replaces any score published here for this URL. It stays public until removed. Keep this browser’s data to manage it.")) return;
    button.disabled = true;
    const bucket = store();
    try {
      let r = saved().find(r=>r.url===t.url);
      if (!r) {
        const hex = buffer => Array.from(new Uint8Array(buffer),n=>n.toString(16).padStart(2,"0")).join("");
        const key = hex(crypto.getRandomValues(new Uint8Array(32)));
        const id = hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key+"\n"+t.url)));
        r = saved().find(entry=>entry.url===t.url) || {url:t.url,key,id,pending:true};
      }
      if (!button.isConnected || bucket!==store()) return;
      // Save removal capability before submitting, even if the response is lost.
      localStorage.setItem(bucket+r.id,JSON.stringify(r));
      const result = await api("/api/v2/scans/"+encodeURIComponent(t.id)+"/publish",{
        method:"POST", headers:{Accept:"application/json","Content-Type":"application/json",
          Authorization:"Bearer "+t.token,"X-Publication-Key":r.key},
        body:JSON.stringify({publish:true,url:t.url,time:t.time,...(findings?{findings:true}:{})})
      });
      if (result.id!==r.id) throw Error();
      if (store()!==bucket || !localStorage.getItem(bucket+r.id)) return;
      if (r.pending) localStorage.setItem(bucket+r.id,JSON.stringify({...r,pending:false}));
      if (button.isConnected && store()===bucket) {
        button.closest(".publication").outerHTML=panel();
        notify("Published. The README badge links to your verified result.");
      }
    } catch {
      if (button.isConnected && store()===bucket) button.closest(".publication").outerHTML=panel();
      notify("Publication unconfirmed. Check the public link or retry after a fresh scan. Browser storage must be available.");
    } finally { button.disabled=false; }
  }
  async function schedule(button,id,daily) {
    const record = saved().find(entry=>entry.id===id);
    if (!record) return;
    if (daily && !confirm("I control this page and authorize daily reads of robots.txt and the exact HTTPS page, with automatic publication of the score until stopped.\n\n"+record.url)) return;
    const box = button.closest(".daily-score");
    const status = box.querySelector('[role="status"]');
    const lock = value => box.querySelectorAll("button").forEach(el=>el.disabled=value);
    lock(true);
    status.textContent = "Updating schedule…";
    try {
      const result = await api("/api/v2/scores/"+id+"/schedule",{
        method:"POST", headers:{Accept:"application/json","Content-Type":"application/json",Authorization:"Bearer "+record.key},
        body:JSON.stringify({url:record.url,daily,publish:daily})
      });
      status.textContent = result.daily ? "Next scan due "+new Date(result.next*1000).toLocaleString() :
        "Stopped. A read already in progress may finish. It will not update this badge.";
    } catch (error) {
      status.textContent = error.code===422 ? "Add the header, rescan, and update the public score before enabling." :
        "Schedule change unconfirmed. Check the verification page and retry.";
    } finally {lock(false)}
  }
  async function remove(button,id) {
    const r=saved().find(entry=>entry.id===id);
    if (!r || !confirm("Remove the public page and badge for "+r.url+"? Cached copies may remain.")) return;
    const bucket=store();
    button.disabled=true;
    try {
      const result = await api("/api/v2/scores/"+id,{method:"DELETE",
        headers:{Accept:"application/json","Content-Type":"application/json",Authorization:"Bearer "+r.key},
        body:JSON.stringify({url:r.url})});
      if (result.removed!==true) throw Error();
      if (store()!==bucket) return;
      localStorage.removeItem(bucket+id);
      button.closest(".published-score")?.remove();
      for (const p of projects) {
        if (samePageTarget(p.data.websiteUrl,r.url)) sessionStorage.removeItem(ticket(p.id));
      }
      if (page===2 && samePageTarget(state.websiteUrl,r.url) && $(".publication"))
        $(".publication").outerHTML=panel();
      notify("Public score removed.");
    } catch { notify("Removal unconfirmed. Try again."); }
    finally {button.disabled=false;}
  }
  async function copy(button) {
    const field=button.closest(".published-score").querySelector("textarea");
    try {await navigator.clipboard.writeText(field.value);notify("Badge copied.");}
    catch {field.focus();field.select();notify("Copy the selected Markdown.");}
  }
  return {remember,receipt,panel,management,publish,remove,copy,schedule};
})();
function scanReadiness() {
  const report = state.websiteReport;
  if (!web() || state.websiteScan || state.websiteAttempt || !report || report.partial ||
      report.version !== 2 || staleReport(report) || !report.requests.includes("page") ||
      !samePageTarget(report.target_url, state.websiteUrl)) return null;
  const checks = report.checks;
  const passed = checks.filter(c => c.status === "pass").length;
  const fixes = checks.filter(attention);
  const total = passed + fixes.length;
  if (!total || checks.some(c => c.key === "source" && c.status === "unavailable")) return null;
  return {
    coverage: Math.round(100 * total / checks.filter(c=>c.key!=="daily_rescan" && c.status!=="not_applicable").length),
    percent: Math.floor(100 * passed / total), passed, total, excluded: checks.length - total,
    date: new Date(report.checked_at_unix * 1000).toISOString().slice(0,10)
  };
}
function priorityFor(check, item) {
  if (check.key === "http_status" || check.status === "fail" || item?.severity === "blocker") return 0;
  if (["language","alt","viewport","html_title","content-security-policy","strict-transport-security",
       "x-content-type-options","referrer-policy","cache-control","c023","c030","c034"].includes(check.key)) return 1;
  return 2;
}
function scanSummary(report) {
  if (!report || report.partial || staleReport(report)) return "";
  const score = scanReadiness();
  const fixes = report.checks.flatMap((check, index) => {
    if (!attention(check)) return [];
    const item = readinessRegister.items.find(r => r.id === check.key);
    return [{check, index, rank:priorityFor(check,item), advice:item?.remediation || check.details}];
  }).sort((a,b) => a.rank-b.rank);
  const unavailable = '<p class="hint">No score available. A current scan with usable page results is required.</p>';
  if (!score && !fixes.length) return unavailable;
  const top = fixes.slice(0,3).map(({check,index,rank,advice}) =>
    `<li><button data-click="showFinding" data-arg="${index}"><span><small>${["Fix first","High priority","Normal priority"][rank]}</small>
    <b>${esc(check.label)}</b>${esc(advice)}</span>${icon("chevron-right",18)}</button></li>`).join("");
  return `<section class="scan-summary">
    ${score ? `<div class="scan-grade"><div class="ring" style="--pct:${score.percent}%"><b>${score.percent}%</b></div>
      <div><h2>Website readiness</h2><strong>${score.passed} of ${score.total} scored checks passed</strong>
      <p>${score.coverage}% automated coverage of applicable response checks · Warnings and failures count against the score. ${score.excluded} other results excluded. Manual review still required.</p></div>
      <button class="primary" data-click="previewScore">${icon("tag",18)}Share score</button></div>` : unavailable}
    ${top ? `<h2>Prioritized fixes</h2><p>Page errors and blockers come first, followed by core page and browser checks. Select a fix to see the finding.</p>
    <ol>${top}</ol>${fixes.length>3 ? `<button data-click="attention">View all ${fixes.length} issues</button>` : ""}` :
    "<p>No automated warnings or failures. Review the remaining checks before release.</p>"}
    ${score ? hostedBrowser.panel() : ""}
    ${projectAssessment(report)}
    ${score ? publicScores.panel() : ""}
  </section>`;
}
function showFinding(index) {
  filter = "All";
  render();
  const finding = document.querySelectorAll("#findings details")[index];
  if (!finding) return;
  finding.open = true;
  finding.querySelector("summary").focus({preventScroll:true});
  finding.scrollIntoView({block:"start"});
}
function previewScore() {
  go(6);
  const option = $("#card-score");
  if (option) option.click();
  else notify("Run a fresh website scan to share the score.");
}
function live() {
  if (!web())
    return '<h1>Live scan</h1><p>Choose Website in General settings to check a public URL.</p><button data-click="go" data-arg="3">Project settings</button>';
  const run = runs.get(project.id) || {},
    busy = state.websiteScan,
    report = busy ? null : state.websiteAttempt || state.websiteReport,
    checks = findings(),
    stage = busy
      ? ({ queued: 0, connecting: 1, robots: 1, policy: 1, page: 2, headers: 2, html: 2 }[run.stage] ?? 0)
      : report
        ? report.partial ? 2 : 4
        : -1;
  const kind = (c) =>
    c.key==="daily_rescan" ? "Info" : c.status==="not_applicable" ? "N/A" : c.status==="not_detected" ? "Not detected" : attention(c) ? "Attention" : c.status === "pass" ? "Passed" : c.status === "unavailable" ? "Unavailable" : "Manual";
  return `<div class="title"><h1>${busy ? "Scanning website" : report ? "Scan report" : "Live scan"}</h1>${busy ? '<strong id="elapsed"></strong>' : ""}</div>
 ${busy ? `<p>${icon("link")}${esc(stripQuery(state.websiteUrl))} <button data-click="stopTracking">Cancel scan</button></p>` : scanForm()}
 ${run.error ? `<p class="warn">${esc(run.error)} <button data-click="retry">Retry</button> ${busy ? '<button data-click="detachScan">Stop tracking locally</button>' : ""}</p>` : ""}
 ${comparison(report)}${report?.previousPartial ? comparison(report, report.previousPartial) : ""}
 ${report?.partial && !run.error && report.outcome ? `<p class="warn">${esc(report.outcome)}</p>` : ""}
 ${report?.reserved ? `<p>${report.reserved === "robots" ? "/robots.txt" : "Submitted page"} · Read reserved, dispatch and response unconfirmed.</p>` : ""}
 ${report?.partial ? `<p class="warn">Partial results only. The scan stopped before completion. ${report.checked_at_unix ? esc(new Date(report.checked_at_unix * 1000).toLocaleString()) : ""}</p>${state.websiteReport && state.websiteReport !== report ? `<details><summary>Previous completed scan · ${esc(new Date(state.websiteReport.checked_at_unix * 1000).toLocaleString())}</summary>${state.websiteReport.checks.map((c) => `<p>${esc(c.label)} · ${esc(c.status)} · ${esc(c.details)}</p>`).join("")}</details>` : ""}` : ""}
 ${staleReport(report) ? "<p class='warn'>Historical evidence · Imported, older than 24 hours or missing a matching version. Check again for the current build.</p>" : ""}
 ${report ? `<p>Build · ${esc(report.build || "Unspecified")} · Original response only</p>` : ""}
 ${
   stage < 0
     ? "<p>Enter a public website to check its response, headers and HTML. Never submit signed or private links.</p>"
     : `
 ${report?.partial ? "" : `<div class="bar"><i class="${busy ? "moving" : ""}" style="width:${Math.min(100, stage * 25 + 15)}%"></i></div><div class="steps">${["Queue", "Connection", "Page analysis", "Report"].map((t, i) => `<div>${i < stage ? icon("circle-check", 30) : i === stage ? '<i class="spin"></i>' : icon("circle", 30)}<b>${t}<small>${i < stage ? "Completed" : i === stage ? "In progress" : "Pending"}</small></b></div>`).join("")}</div>`}
 ${scanSummary(report)}
 <div class="split"><section id="findings"><h2>${busy ? "Live findings" : "Findings"}</h2><div class="filters">${["All", "Passed", "Attention", "Manual", "Unavailable", "Not detected", "N/A", "Info"].filter(f=>!["Not detected","N/A","Info"].includes(f) || checks.some(c=>kind(c)===f)).map((f) => `<button class="${filter === f ? "primary" : ""}" data-click="filter" data-arg="${f}">${f} (${checks.filter((c) => f === "All" || kind(c) === f).length})</button>`).join("")}</div>
 ${
   checks
     .filter((c) => filter === "All" || kind(c) === filter)
     .map(
       (c) =>
         `<details><summary>${esc(c.label)}<strong class="${kind(c)}">${kind(c)}</strong></summary><p>${esc(c.status.replaceAll("_", " "))} · ${esc(c.details)} ${esc(c.evidence)}</p>${isHttpUrl(c.guide_url) ? `<a href="${esc(c.guide_url)}" target="_blank" rel="noopener noreferrer">Guide ↗</a>` : ""}</details>`,
     )
     .join("") || (busy ? "Waiting for results…" : "No matching results")
 }</section>
 <section><h2>Activity</h2>${(report?.requests || run.requests || []).map((r) => `<p>GET response received · ${r === "robots" ? "/robots.txt" : "submitted page"}</p>`).join("")}${(run.log || report?.activity || []).map((l) => `<p class="event">${icon("circle-check")} ${esc(l)}</p>`).join("") || "No activity recorded"}</section></div>`
 }`;
}
setInterval(() => {
  if ($("#elapsed") && state.websiteScan)
    $("#elapsed").textContent =
      Math.floor((Date.now() - state.websiteScan.startedAt) / 1000) + "s";
}, 500);
function log(run, label) {
  run.log.unshift(new Date().toLocaleTimeString() + " · " + label);
}
function redraw(p) {
  if (p === project && page === 6) reviewCards.draw();
  if (p === project && page === 5) releaseEvidence.update();
  if (p === project && page === 1) {
    const note = $("#detail textarea"),
      focus = note === document.activeElement,
      pos = note?.selectionStart;
    drawList();
    if (focus) {
      const next = $("#detail textarea");
      next?.focus({ preventScroll: true });
      next?.setSelectionRange(pos, pos);
    }
  }
  if (
    p === project &&
    (page === 2 || (page === 0 && !$("#view").contains(document.activeElement)))
  )
    refreshScanView();
}
async function api(url, options = {}) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
    ...options,
  });
  if (!res.ok)
    throw Object.assign(Error("Scan service returned " + res.status), {
      code: res.status,
    });
  return res.json();
}
function scanAddress(url) {
  if (!valid(url) || !/^https:\/\/[a-zA-Z0-9.-]+(?::443)?(?:\/[a-zA-Z0-9._/-]*)?$/.test(url) ||
      /\/\.{1,2}(?:\/|$)|\/\//.test(url.slice(8)) || !new URL(url).hostname.includes(".") ||
      ["/robots.txt", "/hacker.txt", "/.well-known/security.txt"].includes(new URL(url).pathname))
    return notify("Use a public HTTPS page without private paths, credentials, query strings, fragments or encoded characters.");
  return new URL(url).href;
}
function permitScan(url) {
  return confirm("Only proceed if this site permits these automated public reads. Never submit private or signed addresses.\n\n1. " +
      new URL(url).origin + "/robots.txt\n2. " + url +
      "\n\nNo redirects or linked resources. The service keeps the URL and findings for one hour plus cleanup time. Check now?");
}
function quickScan(value) {
  const raw = value.trim();
  const url = scanAddress(/^https:\/\//i.test(raw) ? "https://" + raw.slice(8) : "https://" + raw);
  if (!url) return;
  if (Array.from(document.querySelectorAll(".release-form .field input")).some(el => el.value) &&
      !confirm("Discard the custom release details and start a website checklist?")) return;
  if (!permitScan(url)) return;
  const name = new URL(url).hostname.slice(0,100);
  const data = blankState();
  data.platforms = ["website"];
  data.fields.product = name;
  data.fields.version = "Scan " + new Date().toISOString().slice(0,19).replace("T"," ") + " UTC";
  if (setTarget(data, url) && addRelease(name, data)) queueScan(url);
}
async function start(url) {
  if (state.websiteScan) {
    go(2);
    return;
  }
  url = scanAddress(url);
  if (!url) return;
  const previous = state.websiteReport;
  if (!state.websiteAttempt && previous && previous.binding===scopeChecks.confirmationScope(state) && !previous.partial && !previous.historical && previous.build === (state.fields.version || "") &&
      samePageTarget(previous.target_url, url) && Date.now() / 1000 - previous.checked_at_unix < 60) {
    go(2);
    return notify("Showing the last minute’s report. Wait one minute before checking again.");
  }
  if (!permitScan(url) || !setTarget(state, url)) return;
  return queueScan(url);
}
async function queueScan(url) {
  const p = project,
    d = state,
    run = { log: [], stage: "queued" },
    job = { binding: scopeChecks.confirmationScope(d), startedAt: Date.now(), targetUrl: url, build: state.fields.version || "" };
  d.websiteScan = job;
  runs.set(p.id, run);
  log(run, "Submitting");
  go(2);
  try {
    if (location.protocol === "file:") throw Error("Open the Laravel preview to scan.");
    const health = await api("/api/v1/health");
    if (health.service !== "release-checklist-api" || health.public_read_contract !== 2)
      throw Error("Public checks are unavailable on this server version. Reload Checklist before retrying.");
    if (p.data.websiteScan !== job || !samePageTarget(p.data.websiteUrl, url)) return;
    if (job.cancelRequested) {
      finishPartial(p, job, {}, "Scan cancelled before submission.");
      return;
    }
    const target = new URL(url);
    target.hash = "";
    const result = await api("/api/v2/scans", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ url: target.href, public_read: true }),
    });
    if (!result.id || !result.token) throw Error("Invalid scan response");
    Object.assign(job, { id: result.id, token: result.token });
    if (p.data.websiteScan === job) persist(p);
    if (p.data.websiteScan !== job || job.cancelRequested) {
      await cancelJob(p, job);
      return;
    }
    log(run, "Queued");
    redraw(p);
    resume(p);
  } catch (e) {
    if (p.data.websiteScan === job) finishPartial(p, job, {}, e.message);
  }
}
function finishPartial(p, job, results, message) {
  if (p.data.websiteScan !== job) return;
  const run = runs.get(p.id) || { log: [] };
  runs.set(p.id, run);
  run.error = message;
  p.data.websiteScan = null;
  if (job.targetUrl && samePageTarget(p.data.websiteUrl, job.targetUrl)) {
    const last = p.data.websiteAttempt;
    const previous = last?.checks?.length ? last : last?.previous;
    p.data.websiteAttempt = normalizeReport({
      ...results, previous, checks: results?.checks || [], partial: true, outcome: message,
      binding: job.binding, build: job.build, target_url: job.targetUrl, requested_url: job.targetUrl, final_url: job.targetUrl,
    });
  }
  persist(p);
  redraw(p);
}
async function cancelJob(p, job) {
  try {
    const r = await api("/api/v1/scans/" + encodeURIComponent(job.id), {
      method: "DELETE", headers: { Authorization: "Bearer " + job.token, Accept: "application/json", "X-Checklist-Report": "2" },
    });
    if (job !== p.data.websiteScan) return;
    if (r.id !== job.id) throw Error();
    if (r.status === "cancelled") finishPartial(p, job, r.results, "Scan cancelled. A request already in flight may finish.");
    else resume(p);
  } catch {
    if (job !== p.data.websiteScan) return;
    job.cancelRequested = false;
    const run = runs.get(p.id) || {log: []};
    run.error = "Cancellation could not be confirmed. Retry cancellation or check progress.";
    runs.set(p.id, run);
    redraw(p);
    resume(p);
  }
}
function detachScan() {
  const job = state.websiteScan;
  if (!job || !confirm("Stop tracking locally? Cancellation is unconfirmed. The service may finish the submitted requests.")) return;
  finishPartial(project, job, runs.get(project.id)?.latest, "Tracking stopped. Server cancellation was not confirmed.");
}
function stopTracking() {
  const job = state.websiteScan;
  if (!job || !confirm("Cancel this scan? A request already in flight may finish.")) return;
  job.cancelRequested = true;
  if (job.id) cancelJob(project, job);
}
function retry() {
  if (state.websiteScan?.id) {
    runs.get(project.id).error = "";
    resume(project);
    render();
  } else start(state.websiteUrl);
}
async function resume(p) {
  const d = p.data,
    job = d.websiteScan;
  if (!job?.id || polling.has(job)) return;
  if (location.protocol === "file:") {
    runs.set(p.id, {
      error: "Open the local Laravel preview to resume scans.",
    });
    return;
  }
  polling.add(job);
  const run = runs.get(p.id) || { log: [] };
  run.log ||= [];
  runs.set(p.id, run);
  let errors = 0;
  try {
    if ((await api("/api/v1/health")).service !== "release-checklist-api")
      throw Error("Scan service unavailable");
    const deadline = Date.now() + 180000;
    while (p.data.websiteScan === job && project === p) {
      if (Date.now() >= deadline) throw Error("Scan is taking longer than expected. Retry or cancel the scan to start again.");
      let r;
      try {
        r = await api("/api/v1/scans/" + encodeURIComponent(job.id), {
          headers: {
            Authorization: "Bearer " + job.token,
            "X-Checklist-Report": "2",
            Accept: "application/json",
          },
        });
        errors = 0;
      } catch (e) {
        if (p.data.websiteScan !== job) return;
        if ([404, 410].includes(e.code)) {
          finishPartial(p, job, run.latest, "Scan expired. Start another scan.");
          return;
        }
        if (++errors > 3) throw e;
        await new Promise((resolve) => setTimeout(resolve, 2000 * errors));
        continue;
      }
      if (p.data.websiteScan !== job || project !== p) return;
      if (r.id !== job.id || !samePageTarget(job.targetUrl, d.websiteUrl))
        throw Error("Scan target mismatch");
      if (r.status === "failed" || r.status === "cancelled") {
        finishPartial(p, job, r.results, r.error || "Scan cancelled.");
        return;
      }
      if (r.status === "completed") {
        const report = normalizeReport({
          ...r.results,
          binding: job.binding, build: job.build,
          target_url: job.targetUrl,
        });
        if (!report || !samePageTarget(report.requested_url, stripQuery(job.targetUrl)))
          throw Error("Scan target mismatch");
        if (report.checks.some((c) => c.key === "source" && c.status === "unavailable")) {
          finishPartial(p, job, report, "The original HTML was unavailable. Earlier HTML evidence remains historical.");
          return;
        }
        const interrupted = d.websiteAttempt?.checks?.length ? d.websiteAttempt : d.websiteAttempt?.previous;
        if (d.websiteReport) report.previous = normalizeReport(d.websiteReport, false);
        if (interrupted) report.previousPartial = normalizeReport(interrupted, false);
        log(run, "Report ready");
        report.activity = run.log;
        d.websiteAttempt = null;
        d.websiteReport = report;
        publicScores.remember(p,job,report);
        d.websiteScan = null;
        runs.delete(p.id);
        persist(p);
        if (project === p && page === 2 && d.expand === false) go(0);
        else redraw(p);
        return;
      }
      run.latest = r.results;
      const next = r.results?.stage || r.status;
      if (run.stage !== next || run.seq !== r.results?.seq) {
        run.seq = r.results?.seq;
        run.requests = r.results?.requests || [];
        run.stage = next;
        run.hops = r.results?.hops;
        log(
          run,
          {
            connecting: "Connecting",
            robots: "Checking crawler rules",
            policy: "Crawler rules reviewed",
            page: "Reading submitted page",
            headers: "Response headers recorded",
            html: "Reading HTML",
            running: "Running",
            queued: "Queued",
          }[next] || next,
        );
        run.checks = r.results?.checks || [];
        redraw(p);
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  } catch (e) {
    if (p.data.websiteScan !== job) return;
    run.error = e.message;
    redraw(p);
  } finally {
    polling.delete(job);
  }
}
async function startChecklist() {
  const account = await cloud.session();
  if (account) {
    PROJECTS_KEY += ":" + account;
    ACTIVE_PROJECT_KEY += ":" + account;
  }
  try {
    projects = JSON.parse(read(PROJECTS_KEY))?.projects || [];
    if (!account && !projects.length && read(STORAGE_KEY)) {
      const data = { ...blankState(), ...JSON.parse(read(STORAGE_KEY)) };
      projects.push({ name: data.fields.product || "My first project", id: uid(), data });
    }
  } catch {
    notify("Unable to read saved projects.");
  }
  for (const p of projects) {
    p.data=cleanLegacyTarget(p.data);
    if (!p.data.websiteScan?.id) p.data.websiteScan = null;
    baselines.set(p.id, structuredClone(p));
  }
  project = projects.find((p) => p.id === read(ACTIVE_PROJECT_KEY)) || projects[0];
  state = project?.data || blankState();
  if (project && !project.updatedAt) persist(project, true);
  go(project ? 0 : 4);
  if (project) resume(project);
  cloud.ready();
}
startChecklist();

// Delegate actions for dynamically rendered controls without executing markup.
function handleControl(event) {
  const control = event.target.closest?.('[data-'+event.type+']');
  if (!control || (event.type === "toggle" && event.target !== control)) return;
  if (event.type === "submit") event.preventDefault();
  dispatchControl.call(control, event, control.dataset[event.type], control.dataset.arg);
}
function dispatchControl(event, action, arg) {
  switch (action) {
    case "help": $('dialog').showModal(); break;
    case "project": this.value==='+'?go(4):activate(projects.find(p=>p.id===this.value)); break;
    case "saveDirty": if(page!==4&&dirty.has(project.id))persist(project,true); break;
    case "import": $('#import').click(); break;
    case "quickScan": quickScan(this.elements.address.value); break;
    case "createRelease": createRelease(event,arg === "true"); break;
    case "syncTypes": syncTypes(); break;
    case "hosted-setup": hostedBrowser.setup(); break;
    case "hosted-resume": hostedBrowser.resume(); break;
    case "hosted-start": hostedBrowser.start(); break;
    case "hosted-cancel": hostedBrowser.cancel(); break;
    case "hosted-save": hostedBrowser.save(); break;
    case "submitScan": submitScan(this.elements.targetUrl); break;
    case "backup": backup(); break;
    case "releaseEvidence-openItem": releaseEvidence.openItem(arg); break;
    case "search": query=this.value; drawList(); break;
    case "category": category=this.value; drawList(); break;
    case "mode": mode=mode===this.dataset.mode?'All':this.dataset.mode; drawList(); break;
    case "toggleCheck": toggleCheck(arg); break;
    case "selectCheck": selectCheck(arg); break;
    case "collapse": closed.has(Number(arg))?closed.delete(Number(arg)):closed.add(Number(arg)); drawList(); break;
    case "note": state.fields['note-'+selected]=this.value; persist(); break;
    case "toggleSelected": toggleCheck(selected); break;
    case "tab": tab=Number(arg); render(); break;
    case "resetProject": resetProject(); break;
    case "saveSettings": saveSettings(); break;
    case "publicScores-remove": publicScores.remove(this,arg); break;
    case "this-select": this.select(); break;
    case "publicScores-schedule-start": publicScores.schedule(this,arg,true); break;
    case "publicScores-schedule-stop": publicScores.schedule(this,arg,false); break;
    case "publicScores-copy": publicScores.copy(this); break;
    case "publicScores-publish": publicScores.publish(this); break;
    case "showFinding": showFinding(Number(arg)); break;
    case "previewScore": previewScore(); break;
    case "attention": filter='Attention'; render(); document.getElementById('findings').scrollIntoView(); break;
    case "stopTracking": stopTracking(); break;
    case "retry": retry(); break;
    case "detachScan": detachScan(); break;
    case "filter": filter=arg; render(); break;
    case "cloud-login": cloud.login(arg); break;
    case "cloud-close": cloud.close(); break;
    case "closeDialog": this.closest('dialog').close(); break;
    case "reviewCards-save": reviewCards.save(); break;
    case "reviewCards-draw": reviewCards.draw(); break;
    case "reviewCards-copy": reviewCards.copy(); break;
    case "reviewCards-download": reviewCards.download(false); break;
    case "reviewCards-downloadAlt": reviewCards.download(true); break;
    case "clearPreview": if(!this.open){this.querySelector('form').reset(); this.querySelector('pre').textContent=''}; break;
    case "releaseEvidence-source": releaseEvidence.source(this); break;
    case "releaseEvidence-importReport": releaseEvidence.importReport(this); break;
    case "releaseEvidence-review": releaseEvidence.review(this); break;
    case "releaseEvidence-fileMode": releaseEvidence.fileMode(this.form); break;
    case "releaseEvidence-update": releaseEvidence.update(); break;
    case "ownerReports-download": ownerReports.download(); break;
    case "ownerReports-load": ownerReports.load(this); break;
    case "ownerReports-remind": ownerReports.remind(); break;
    case "ownerReports-remindAlt": ownerReports.remind(true); break;
    case "go": go(Number(arg)); break;
    case "group": openGroup(Number(arg),this.dataset.anchor || undefined); break;
    case "recommend": recommendations.choose(arg,this.dataset.choice); break;

    case "cloud":
      switch (arg) {
        case "open()": cloud.open(); break;
        case "close()": cloud.close(); break;
        case "sync()": cloud.sync(); break;
        case "sync('restore')": cloud.sync("restore"); break;
        case "createRepository()": cloud.createRepository(); break;
        case "copyGuest()": cloud.copyGuest(); break;
        case "logout()": cloud.logout(); break;
        case "login('github')": cloud.login("github"); break;
        case "login('google')": cloud.login("google"); break;
      }
  }
}
for (const type of ["click","change","input","submit","toggle"])
  document.addEventListener(type, handleControl, type === "toggle");
