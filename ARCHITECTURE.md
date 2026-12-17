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

- Projects and release data are stored in the user's browser. A project can be exported to or imported from a versioned JSON file. The scan API makes submitted URLs and reports inaccessible after 24 hours; hourly scheduled cleanup physically removes expired scan records on the next run. Expired rows remain in the database if the scheduler is stopped. It does not store project data.
- Checked-item keys currently follow checklist section and item positions. Preserve that order or add an explicit key migration before reorganizing checklist items.
- Laravel 12 owns the HTTP API, scan records, request limits, queue dispatch, retries, scan status, and retention. The local queue driver is Laravel's database queue; a separate `php artisan queue:work` process handles scans. Redis/Horizon can replace the driver when a hosted deployment needs scaling and queue dashboards.
- A separate Rust/Axum service performs small, bounded HTTP checks. Laravel calls it only from a queued job. The Rust service accepts an internal bearer token and binds to loopback in local development.
- Automated website checks currently cover reachability, HTTP status, redirects, HTTPS, selected response headers, title and viewport metadata, and the initial response time. The timing is explicitly not presented as a Core Web Vitals result.
- Accessibility, content accuracy, visual layout, account flows, browser compatibility, full-site link coverage, and whether monitoring is operational remain manual checks.

## Website scan safety boundary

An arbitrary URL is an untrusted server-side fetch request. The scanner therefore:

- accepts only HTTP and HTTPS on standard ports;
- rejects credentials in URLs and private, loopback, link-local, reserved, and special-purpose IP ranges;
- resolves hostnames and pins the checked connection to the validated addresses to reduce DNS rebinding risk;
- disables system proxy use and automatic redirect following;
- validates each redirect target as a new URL and caps the redirect count;
- applies connection and request timeouts, a 512 KiB response-body limit, and no subresource fetching;
- returns short evidence summaries rather than storing or rendering fetched HTML; query strings and fragments are omitted from reported URL evidence.

The requested URL still needs its full query string to perform the scan and is stored in the scan record until its 24-hour access window expires. The interface warns before scanning URLs with query strings and before exporting projects that contain them. Avoid signed or private URLs.

Before a public deployment, also enforce outbound network policy at the container/network layer, authenticate and quota scan creation, and monitor abuse. Application-level URL filtering is one layer of the boundary, not a replacement for egress controls.

## Projects, accounts, and sync

The initial project workflow is local-first: create/select projects, save progress in browser storage, and import/export JSON backups. Browser storage writes are synchronous but the project collection is rewritten as one localStorage value; simultaneous edits from multiple tabs can race and lose changes. For reliable multi-tab or multi-device collaboration, migrate this collection to transactional IndexedDB locally or to authenticated server-side project storage. A later account tier can add Laravel authentication and server-side project sync while preserving import/export for portability. Use Laravel's first-party session authentication for the same-origin application; add Sanctum only if a separate SPA or mobile API client needs it. On account sync, scope every query and scan to the authenticated user or organization, use explicit project authorization, and provide export and deletion paths.

The current UI does not yet include login, cloud project sync, collaborative sharing, or multi-user permissions.

## Guides, tools, advertising, and affiliate links

Recommendations should be triggered by an unresolved need and should explain why a tool may help. For example, an unconfirmed error-monitoring check can link to [Sentry's documentation](https://docs.sentry.io/). The first release contains ordinary documentation links, not affiliate tracking or advertising.

Only add an affiliate link after a real program and link have been supplied and verified. Label affiliate or sponsored recommendations beside the link, keep recommendations relevant to the failed check, and do not let payment influence the severity, pass state, or result ordering. Offer a neutral guide or manual alternative where possible.

## Local development

The frontend can still be previewed as static files. To use the URL scan API, run the Laravel app, its database queue worker, and the Rust scanner locally; see [`backend/README.md`](backend/README.md). Local browser project data remains available without the backend.

The Eupry Docker setup has Laravel/Redis workers and Horizon, but this public project is separate from Eupry's private applications and must use its own data, credentials, queue, and deployment configuration.

## Current documentation consulted

- [Laravel queues](https://laravel.com/php/docs/12.x/queues) and [Laravel Horizon](https://laravel.com/php/docs/12.x/horizon) describe background jobs and Redis-backed queue monitoring.
- [Laravel Sanctum](https://laravel.com/php/docs/12.x/sanctum) describes first-party SPA and API authentication for a future account-sync tier.
- [OWASP SSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) informed the URL-fetch boundary.
- [reqwest ClientBuilder](https://docs.rs/reqwest/latest/reqwest/struct.ClientBuilder.html) documents redirect policies and pinned hostname resolution used by the scanner.
- [Axum Router](https://docs.rs/axum/latest/axum/routing/struct.Router.html) documents the Rust service routing and state pattern.
