# Product and technical direction

## Release status model

Each release check is either automated, manually confirmed, or mixed. A completed HTTP scan is evidence for only the checks it actually ran. It never checks off a human confirmation. Results carry their timestamp, scope, evidence, and a guide or tool reference so users can judge whether a result applies to their release.

Recommended result states:

- **Pass** — the check ran and met its stated condition.
- **Needs attention** — the check found a likely issue or an absent control.
- **Manual confirmation** — a person must inspect or attest to the result.
- **Not applicable** — the user records a reason for excluding the check.
- **Could not check** — the service could not produce reliable evidence.

Never convert a missing signal into a pass. Clearly distinguish technical evidence from legal or policy compliance.

## First implementation slice

- Projects and release data are stored in the user's browser. A project can be exported to or imported from a versioned JSON file. The scan API makes submitted URLs and reports inaccessible after one hour. Scheduled cleanup every five minutes physically removes expired scan records on the next run. Expired rows remain in the database if the scheduler is stopped. It does not store project data.
- Checked-item keys currently follow checklist section and item positions. Preserve that order or add an explicit key migration before reorganizing checklist items.
- Laravel 12 owns the HTTP API, scan records, request limits, queue dispatch, retries, scan status, and retention. The local queue driver is Laravel's database queue; a separate `php artisan queue:work` process handles scans. Redis/Horizon can replace the driver when a hosted deployment needs scaling and queue dashboards.
- A separate Rust/Axum service performs small, bounded HTTP checks. Laravel calls it only from a queued job. The Rust service accepts an internal bearer token and binds to loopback in local development.
- Automated website checks currently cover reachability, HTTP status, redirects, HTTPS, selected response headers, title and viewport metadata, and the initial response time. The timing is explicitly not presented as a Core Web Vitals result.
- Accessibility, content accuracy, visual layout, account flows, browser compatibility, full-site link coverage, and whether monitoring is operational remain manual checks.

## Website scan safety boundary

An arbitrary URL is an untrusted server-side fetch request. The scanner therefore:

- accepts HTTPS on the standard port after an explicit public-read confirmation, with query strings and fragments rejected.
- rejects credentials in URLs and private, loopback, link-local, reserved, and special-purpose IP ranges;
- resolves hostnames and pins the checked connection to the validated addresses to reduce DNS rebinding risk;
- disables system proxy use and automatic redirect following;
- stops on redirects and explicitly disables HTTP retries.
- applies connection and request timeouts, a 512 KiB response-body limit, and no subresource fetching;
- returns short evidence summaries rather than storing or rendering fetched HTML; query strings and fragments are omitted from reported URL evidence.

Ordinary retrieval requires permission under site rules. The first request evaluates [crawler policy](https://www.rfc-editor.org/rfc/rfc9309.html). A missing file (404 or 410) supplies no authority. Unclear rules, refusals, rate limits and challenges stop the job. The second request reads the submitted page only. Laravel authorizes each step separately. See the [API contract](backend/README.md) for rate limits, cancellation, legacy polling and cleanup. The browser caches the last completed result for a minute, retains partial attempts separately and excludes scan data from account documents.

Before a public deployment, also enforce outbound network policy at the container/network layer, authenticate and quota scan creation, and monitor abuse. Application-level URL filtering is one layer of the boundary, not a replacement for egress controls.

## Projects, accounts, and sync

The [account sync guide](SYNC.md) covers setup, sign-in and data retention. The browser scopes saved workspaces and merge fingerprints by provider and stable account ID. Guest storage keeps the original keys. The cloud API uses encrypted cookies and OAuth user access tokens without Laravel user or session records. It relays the account document to the selected provider. Single-instance file locks serialize the compare-and-write step without writing project data to disk. The browser detects divergent project edits using a per-project digest and preserves both versions. JSON import and export remain available independently of sync.

## Guides, tools, advertising, and affiliate links

Recommendations should be triggered by an unresolved need and should explain why a tool may help. For example, an unconfirmed error-monitoring check can link to [Sentry's documentation](https://docs.sentry.io/). The first release contains ordinary documentation links, not affiliate tracking or advertising.

Only add an affiliate link after a real program and link have been supplied and verified. Label affiliate or sponsored recommendations beside the link, keep recommendations relevant to the failed check, and do not let payment influence the severity, pass state, or result ordering. Offer a neutral guide or manual alternative where possible.

## Local development

The frontend can still be previewed as static files. To use the URL scan API, run the Laravel app, its database queue worker, and the Rust scanner locally; see [`backend/README.md`](backend/README.md). Local browser project data remains available without the backend.

The Eupry Docker setup has Laravel/Redis workers and Horizon, but this public project is separate from Eupry's private applications and must use its own data, credentials, queue, and deployment configuration.

## Current documentation consulted

- [Laravel queues](https://laravel.com/php/docs/12.x/queues) and [Laravel Horizon](https://laravel.com/php/docs/12.x/horizon) describe background jobs and Redis-backed queue monitoring.
- [OWASP SSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) informed the URL-fetch boundary.
- [reqwest ClientBuilder](https://docs.rs/reqwest/latest/reqwest/struct.ClientBuilder.html) documents redirect policies and pinned hostname resolution used by the scanner.
- [Axum Router](https://docs.rs/axum/latest/axum/routing/struct.Router.html) documents the Rust service routing and state pattern.

## Public verification

A completed v2 scan with page evidence can be published by its bearer for up to one hour. Public reads never trigger scans. The server derives the URL, time and counts from its own scan record. Coverage uses scored checks divided by returned checks excluding informational authorization and non-applicable markup. On explicit opt-in, scanner-defined check names and states also persist for this publication and its daily updates. Older records lack applicability metadata and use all returned checks for coverage. No scan token, project ID, account, evidence text or user-chosen label goes in the record. The browser keeps a separate random management key per exact URL and workspace. Clearing browser data loses that key. The server derives a stable public identifier from the key and URL. Publish a new scan with the same key to replace the record. A badge changes to Past scan after 24 hours. Image proxies may cache it. DELETE with the management key removes both views. The verification page confirms a measurement, not control of the site.

On Nova use EasyPanel to mount a dedicated named volume at /srv/checklist/backend/laravel/storage/app/public-scores before deploying. Keep it attached on redeploy and rollback. Use a single application instance with the existing shared cache lock. Back up the volume before changing or migrating storage. Rollback to a revision without verification routes leaves published files dormant. Restore the routes and mount to make public links available again. Keep temporary scan data separate.

### Scheduled public scores

The scheduler checks the existing public score volume every minute and queues up to five distinct due hosts. Enabling requires the private management key, explicit publication consent and a matching X-Checklist-Rescan response header observed within an hour. Each job consumes its due time before reading robots.txt and the exact page. Only a newer complete result with the same authorization renews the schedule. Stopping or removing a score invalidates pending writes. Badge and verification page views never trigger scans.
