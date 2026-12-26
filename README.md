# Release checklist

[![Checklist website scan](https://checklist.dots.to/badges/4ad453a70b4e39dc0d154cd62fe4c1d191d89bfda0e9da64dd664f4f2896664d.svg)](https://checklist.dots.to/scores/4ad453a70b4e39dc0d154cd62fe4c1d191d89bfda0e9da64dd664f4f2896664d)

A practical, reusable checklist for releasing websites and desktop, mobile, and tablet apps to production. It covers the shared release work first, then platform-specific checks.

## Keep a website badge current

1. Scan a permitted public page on [Checklist](https://checklist.dots.to/) and choose **Publish verified score**. Copy its README Markdown.
2. As the site owner, add the exact **X-Checklist-Rescan** response header shown alongside your badge to that page only. The badge ID is public. Never put a management key in a header on your website.
3. Run a fresh scan, update the public score and choose **Enable daily rescans** within one hour. Confirm the URL and recurring publication. A badge view never starts a scan.
4. Use **Stop rescans** under Settings → Data & privacy to stop immediately. Removing the header stops subsequent scans after the next check. A failed scan pauses updates. Restore the header, scan, republish and enable again to resume. Image caches may lag.

## Interactive release planner

**Guest** stores projects only in this browser. With [optional Google Drive or GitHub sync](SYNC.md), sign in and choose which Guest projects to copy. Each provider has a separate workspace. The original Guest copies stay on this device.

Open [`index.html`](index.html) for the interactive version. Choose the release type first, then work through the sections that apply. Progress and multiple projects are saved in this browser; use **Export JSON** and **Import JSON** to move or back up a project. Manual checks stay manual even when a related automated scan passes.

For local queued website checks, run the Laravel API, its queue worker, and the Rust auditor using [`backend/README.md`](backend/README.md). The scanner checks permitted public HTTPS pages only and reports limited response/header/HTML evidence. It does not replace manual review or confirm legal, accessibility, or business requirements. See [`ARCHITECTURE.md`](ARCHITECTURE.md) for the design and security boundaries.

Use this for each release. Mark a box only when there is evidence that the item is complete. Write `N/A` with a short reason when a check does not apply. Track owners, evidence, and exceptions in your release ticket or notes. Adapt the list to your product, risk, supported platforms, and applicable laws; it is a starting point, not a substitute for a security assessment or legal advice.

## Release details

- Product / service:
- Version / build:
- Release owner:
- Target date and time zone:
- Environments / regions:
- Supported platforms and minimum versions:
- Change summary:
- Rollback or recovery plan:
- Go / no-go decision and approver:

## 1. Scope and readiness

- [ ] Release scope, user impact, and known limitations are documented.
- [ ] Acceptance criteria and release-blocking defects are agreed by product and engineering.
- [ ] Supported browsers, operating systems, device classes, locales, and regions are listed.
- [ ] Third-party services, SDKs, APIs, and operational owners are identified.
- [ ] Required regulatory, contractual, marketplace, and organizational approvals are complete.
- [ ] Release notes, support instructions, and internal stakeholder communications are ready.
- [ ] A named release owner and an on-call contact are available during rollout.

## 2. Code, build, and supply chain

- [ ] The release is built from the intended reviewed commit/tag and a clean, reproducible pipeline.
- [ ] Required code review, CI checks, static analysis, and automated tests have passed.
- [ ] The production build uses production configuration; debug menus, test accounts, sample data, and development endpoints are absent.
- [ ] Dependencies, SDKs, plugins, and base images are current enough for the product's risk; known vulnerabilities have been assessed and accepted or fixed.
- [ ] Software bill of materials or dependency inventory is available where required by policy or customers.
- [ ] Secrets are not embedded in source, client bundles, app packages, logs, or build artifacts; production credentials come from an approved secret store.
- [ ] Signing keys, certificates, entitlements, package identifiers, and version/build numbers are correct and access is restricted.
- [ ] Release artifacts are checksummed or otherwise traceable to the build that was tested.
- [ ] License, attribution, and third-party asset requirements are satisfied.

## 3. Functional quality and compatibility

- [ ] Critical user journeys pass on the release candidate, including sign-up/sign-in, primary tasks, payments or subscriptions if present, and sign-out/account deletion if present.
- [ ] Validation, empty, loading, success, timeout, offline, retry, and error states are usable and accurate.
- [ ] Data changes, upgrades, migrations, imports/exports, and backward/forward compatibility have been checked.
- [ ] The release has been tested on the supported device, OS, browser, screen-size, and input combinations, including at least one real device where relevant.
- [ ] Upgrade from the previous production version and first-run experience have been checked.
- [ ] Time zones, daylight saving, number/date formats, localization, long text, and right-to-left layouts have been checked where supported.
- [ ] Network loss, slow connections, low storage, interrupted operations, and background/resume behavior have been checked where relevant.
- [ ] No known release-blocking crash, data-loss, security, or accessibility defect remains.

## 4. Security and privacy

- [ ] Threats and sensitive data flows have been reviewed for this release; authorization is enforced server-side for protected actions and objects.
- [ ] Authentication, session expiry/revocation, password reset, MFA, and account recovery work as intended where offered.
- [ ] Transport uses current TLS; sensitive data is protected at rest and not exposed in URLs, analytics, crash reports, or logs.
- [ ] Input validation, output encoding, access control, rate limits, and abuse protections are checked for changed paths.
- [ ] Security headers and browser policies (including CSP, HSTS, and framing protections) are configured appropriately for the website.
- [ ] Mobile/desktop local storage, deep links, inter-process boundaries, permissions, and clipboard/file handling are reviewed where applicable.
- [ ] Production data is not used in test environments unless approved, minimized, and protected.
- [ ] Data collection and sharing match the privacy notice and platform declarations; consent and permission prompts are contextual and optional where possible.
- [ ] Retention, export, correction, and deletion workflows work, including account deletion where accounts can be created.
- [ ] Privacy policy, terms, support contact, cookie/consent controls (where required), and data-subprocessor disclosures are current and reachable.
- [ ] A security contact and vulnerability-reporting process are available.

## 5. Accessibility and user experience

- [ ] Key workflows are usable with keyboard-only navigation on web/desktop and with platform assistive technology on supported apps.
- [ ] Screen-reader names, roles, values, focus order, announcements, and modal behavior are checked.
- [ ] Text resize, zoom, contrast, non-color cues, visible focus, reduced motion, and touch target size are checked.
- [ ] Images, charts, audio, and video have appropriate text alternatives, captions, or transcripts.
- [ ] Forms identify required fields, errors, instructions, and recovery paths in an accessible way.
- [ ] Accessibility has been reviewed against the product's stated target (for example WCAG 2.2 AA for web, where applicable); automated scans are supplemented by manual checks.
- [ ] Layout and interaction remain understandable on narrow, wide, and rotated screens, and with touch, mouse, and keyboard where supported.

## 6. Performance, reliability, and operations

- [ ] Load, startup, interaction, memory, battery, and network usage meet agreed budgets on representative devices and connections.
- [ ] Web Core Web Vitals are measured for key pages in field data where available; regressions have an owner and disposition.
- [ ] Capacity and load tests cover expected peak usage and scaling limits for changed services.
- [ ] Timeouts, retries, queues, circuit breakers, quotas, and graceful degradation behave safely under dependency failure.
- [ ] Health checks, dashboards, logs, traces, crash/error reporting, and actionable alerts are enabled for production.
- [ ] Monitoring does not capture secrets or unnecessary personal data; retention and access are appropriate.
- [ ] Backup and restore procedures are documented and a restore has been demonstrated at an appropriate interval.
- [ ] Database/schema changes are compatible with rollback or have a rehearsed forward-recovery plan.
- [ ] Feature flags and remote configuration have safe defaults, owners, and a tested disable path where used.
- [ ] Support and incident responders know how to identify the release and find its runbook.

## 7. Data, environment, and change management

- [ ] Production environment variables, domains, API endpoints, OAuth redirect URIs, webhooks, and allowlists are correct.
- [ ] DNS, TLS certificates, CDN/cache rules, CORS, email delivery, and redirects are verified for changed routes.
- [ ] Production integrations use the intended accounts and keys; test/sandbox credentials are not active.
- [ ] Data migrations have been reviewed for duration, locks, volume, idempotency, and recovery.
- [ ] Backup/snapshot is current before any risky or irreversible data change, and restore access is available.
- [ ] Rollout strategy, blast radius, success metrics, stop conditions, and rollback/forward-fix steps are explicit.
- [ ] Scheduled jobs, queues, background workers, and event consumers are ready for the new version.
- [ ] A maintenance window and user notice are arranged if service interruption or data changes require them.

## 8. Website-specific release

- [ ] Production pages, navigation, forms, search, authentication, and all important links work on supported browsers.
- [ ] Mobile responsive behavior, print behavior (if supported), browser back/forward, refresh, and direct deep links work.
- [ ] HTTP to HTTPS, canonical host, redirects, 404/500 pages, robots directives, sitemap, and canonical metadata are correct.
- [ ] Search/social metadata, favicon/app icons, structured data, and production copy/assets are final and accurate.
- [ ] Cookie consent, analytics, advertising pixels, and tags respect user choices and applicable requirements.
- [ ] Cache invalidation, service worker/PWA update behavior, offline fallback, and stale asset handling have been checked if used.
- [ ] No source maps, debug endpoints, directory listings, or unintended private files are publicly exposed.
- [ ] Key pages have been checked for indexability, broken links, and production performance.

## 9. Mobile app-specific release (iOS / Android)

- [ ] The production-signed package installs, launches, upgrades, and operates on supported OS versions and device types.
- [ ] Store listing, screenshots, icons, age/content ratings, regions, pricing, release notes, and support/privacy URLs are final and accurate.
- [ ] Store privacy/data safety disclosures match actual SDK and app behavior.
- [ ] Required permission declarations and justifications match the app's actual use; denied permissions leave a reasonable path forward.
- [ ] In-app purchase/subscription products, restore flows, entitlement checks, and sandbox/production configuration have been validated where used.
- [ ] Push notifications, universal/app links, deferred links, share extensions, and background tasks work where offered.
- [ ] Crash reporting and analytics are configured for production without collecting more data than disclosed.
- [ ] Platform review notes include working demo credentials/instructions and required hardware or sample content; backend services will remain available for review.
- [ ] TestFlight / internal / closed testing feedback and store pre-launch reports have been reviewed and material issues resolved.
- [ ] Store release is staged or phased where appropriate, with monitoring and a stop/rollback plan.

## 10. Desktop app-specific release (Windows / macOS / Linux)

- [ ] Installer/package is signed/notarized as required and publisher identity is verified by the OS.
- [ ] Fresh install, upgrade, uninstall, repair, and rollback behave correctly on supported OS versions and CPU architectures.
- [ ] File associations, protocol handlers, auto-start, updates, firewall/network prompts, and OS permissions are intentional and documented.
- [ ] Auto-update verifies package authenticity, handles interrupted updates, and supports a safe recovery path.
- [ ] App data, logs, caches, and user settings are stored in appropriate OS locations and are not lost or exposed unexpectedly.
- [ ] Accessibility is checked with native screen readers, keyboard navigation, high contrast, and display scaling where supported.
- [ ] Offline behavior and reconnection are checked if users may work without a network.
- [ ] Installer requirements, system requirements, code-signing identity, release notes, and uninstall/support instructions are published.

## 11. Tablet and large-screen checks

- [ ] Layouts make effective use of tablet/large displays and remain usable in portrait and landscape.
- [ ] Split view, multi-window, resizable windows, external keyboard, pointer, and stylus behavior are tested where supported.
- [ ] Foldable/hinge and device posture behavior are checked if supported.
- [ ] Touch targets and one-handed reach remain practical on the intended device sizes.
- [ ] App-store device compatibility and screenshots accurately represent the tablet experience.

## 12. Release and post-release

- [ ] Final go/no-go confirms all critical checks passed or documented exceptions are accepted by the named owner.
- [ ] Release artifact/version and rollout settings are double-checked before publishing.
- [ ] Release is announced to support and stakeholders with user-facing notes where appropriate.
- [ ] Smoke tests pass against production immediately after rollout, including login and key user journeys.
- [ ] Error rate, crashes, latency, resource use, conversion/core task metrics, and support reports are watched during the agreed observation window.
- [ ] Stop conditions trigger a pause, rollback, or mitigation with a named decision maker.
- [ ] Customer reports and incidents are triaged; fixes and status updates are communicated.
- [ ] Release outcome, exceptions, incidents, and follow-up work are recorded.
- [ ] Temporary flags, access grants, test data, and credentials are removed or rotated when no longer needed.

## Go / no-go record

- Decision: `GO` / `NO-GO`
- Decision maker:
- Date and time:
- Accepted exceptions (owner, reason, expiry):
- Rollout monitoring window:
- Rollback / recovery trigger:
- Follow-up owner:

## Sources and further reading

Guidance reviewed on **2026-12-17**. Platform rules and legal obligations change; re-check the relevant current guidance for each release.

- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) — completeness, metadata, privacy, account deletion, and review requirements.
- [Apple: Provide information for a complete review](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/) — review notes, demo access, audience, and tested devices.
- [Apple: Performing accessibility testing for your app](https://developer.apple.com/documentation/accessibility/performing-accessibility-testing-for-your-app) — device matrix and assistive-technology testing.
- [Google Play: Prepare and roll out a release](https://support.google.com/googleplay/android-developer/answer/9859348) — testing tracks, release setup, and production rollout.
- [Google Play: Core app quality guidelines](https://developer.android.com/docs/quality-guidelines/core-app-quality) — stability, compatibility, performance, and production build checks.
- [Google Play: Target API level requirements](https://developer.android.com/google/play/requirements/target-sdk) — current submission target requirements; these change over time.
- [W3C: WCAG 2.2](https://www.w3.org/TR/WCAG22/) — web accessibility standard.
- [W3C: WCAG quick reference](https://www.w3.org/WAI/WCAG22/quickref/) — filterable implementation criteria.
- [web.dev: Web Vitals](https://web.dev/articles/vitals) — field performance metrics and recommended thresholds.
- [OWASP ASVS](https://asvs.owasp.org/) — security requirements for web applications and services.
- [OWASP MASVS](https://mas.owasp.org/MASVS/) — mobile security controls for storage, cryptography, authentication, networking, platform, code, resilience, and privacy.

## License

Unless stated otherwise, this checklist is available under the [Creative Commons Attribution 4.0 International license](LICENSE).

### What the verified score covers

The pass rate counts passes divided by passes, warnings and failures. Coverage counts scored checks divided by applicable checks returned for one page. Manual and inconclusive checks reduce coverage. Missing markup elements and daily authorization are excluded from that denominator. Older publications without this metadata count all returned checks until refreshed.

The header baseline requires one year of HSTS, nosniff, a restrictive referrer policy, explicit cache instructions and a restrictive script, object, base and framing policy. Other valid deployments can fall outside this conservative baseline. Metadata checks inspect declarations without fetching social images or verifying search eligibility. Use Settings → Website checks for private intent comparisons and the [rendered build worker](readiness/README.md#rendered-build-worker) for local Playwright and axe observations.

Publishing check names and statuses is optional. Republish with that option cleared to return to aggregate results only. Public scores never include project settings, private observations or the contents of the scanned page.

### Owner browser checks

On an enabled server, run a public website scan and open **Live scan → Set up browser check**. Add the generated response header on the exact page. Choose a phone, tablet or desktop viewport and approve a single offline render by Cloudflare Browser Run. Review results and select **Save to Evidence** to keep counts locally. This optional check never changes the public badge. [Setup and limitations](backend/README.md#optional-owner-browser-worker)
