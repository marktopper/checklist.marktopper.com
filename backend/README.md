# Local backend

The backend is optional for browser-saved project checklists. Start it to run the queued public-website checks.

## Requirements

- PHP 8.4.1+ and Composer
- Rust stable and Cargo

## Prepare Laravel

```sh
cd backend/laravel
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
```

The generated `APP_KEY` stays in the ignored local `.env` file. Use a securely managed key when deploying.

Browser storage is scoped to its origin. If you have an older project open as a `file://` page and are moving to the Laravel `http://127.0.0.1:8000` preview, export the project from the old page first, then import that JSON on the Laravel page.

## Run the services

When updating an existing checkout, stop the queue worker and Rust auditor together. Start the rebuilt auditor first, then restart the worker. They exchange newline-delimited JSON progress events and must run matching versions.

Use four terminals from the repository root. The shared `local-checklist-only` bearer value is for loopback development only; never use it in a hosted environment.

Terminal 1, Laravel API and UI:

```sh
cd backend/laravel
WEBSITE_AUDITOR_URL=http://127.0.0.1:8081 WEBSITE_AUDITOR_TOKEN=local-checklist-only php artisan serve --host=127.0.0.1 --port=8000
```

Terminal 2, Laravel database queue worker:

```sh
cd backend/laravel
WEBSITE_AUDITOR_URL=http://127.0.0.1:8081 WEBSITE_AUDITOR_TOKEN=local-checklist-only php artisan queue:work database --tries=2 --timeout=35
```

Terminal 3, Rust site auditor:

```sh
WEBSITE_AUDITOR_TOKEN=local-checklist-only WEBSITE_AUDITOR_BIND=127.0.0.1:8081 cargo run --manifest-path backend/website-auditor/Cargo.toml
```

Terminal 4, scan-result cleanup scheduler:

```sh
cd backend/laravel
php artisan schedule:work
```

Open `http://127.0.0.1:8000`. The Laravel routes serve the root checklist files, and the browser calls the same-origin scan API. Stop each process with Ctrl-C. SQLite, Cargo build output, and Laravel vendor files are local generated state and are ignored by Git.

## API contract

- Only after reviewing both requests and confirming site rules, submit an HTTPS public page via `POST /api/v2/scans` with `{"url":"https://sample.example/about","public_read":true}`. Older clients must reload to confirm this step. Limits are five submissions per IP, three per hostname and 30 total each minute. Use the private bearer token from the response to poll or cancel. Do not log it.
- `GET /api/v1/scans/{id}` returns queued, running, completed, cancelled or failed. Request `X-Checklist-Report: 2` to see the full report including partial batches, reserved read stages and missing evidence states. Legacy clients receive at most 30 findings, manual for unsupported states and failed for cancelled jobs.
- `DELETE /api/v1/scans/{id}` cancels unfinished work. A previously dispatched request may finish. Laravel conditionally authorizes each step before sending it to the internal worker. Each step streams version 2 events with increasing sequence numbers, a final count and up to 24 checks per batch. A failed stage retains earlier results. An interrupted worker cannot replay public reads. The user must confirm a fresh attempt.
- The worker reads `/robots.txt` and at most one submitted page. No subresources or redirects. Only use ordinary, permitted, nonsensitive HTTPS paths containing ASCII letters, numbers, slashes, dots, underscores or hyphens. Leave query strings, credentials, private paths and fragments out. Reports expire in one hour. Scheduled cleanup runs every five minutes and resumes when the scheduler restarts.
- Keep the internal Rust service, credentials and development preview private. Run `php artisan test` in Laravel and `cargo test --locked` in website-auditor. With playwright-core installed and local Chrome available, run `node tests/scan.cjs` and `node tests/sync.cjs` from the repository root against port 8000. Browser fixtures simulate scans and provider APIs.
