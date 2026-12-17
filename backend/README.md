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

- `POST /api/v1/scans` accepts `{ "url": "https://example.com" }`, is rate limited by client IP, queues work, and returns a random scan ID plus a one-time bearer token.
- `GET /api/v1/scans/{id}` requires that bearer token and returns `queued`, `running`, `completed`, or `failed` status. Results become inaccessible after 24 hours. An hourly scheduler removes expired records, so physical deletion follows on the next scheduler run; if the scheduler is stopped, expired rows can remain until it resumes.

The service only scans public HTTP(S) hosts on ports 80/443. It does not crawl pages or run JavaScript. Do not expose the development bind address, local token, or API to the public internet.
