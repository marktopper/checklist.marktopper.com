# Optional account sync

Guest mode works without either provider. Open the app through Laravel at the exact origin in APP_URL. A standalone HTML file supports Guest mode only. A disabled sign-in button means the server lacks configuration or the account API is unavailable.

## Google Drive

1. In [Google Cloud](https://console.cloud.google.com/), enable the Drive API for the project, configure Google Auth Platform branding and audience, and add test users while the app is in testing.
2. Create an OAuth client of type **Web application**. Register the exact redirect URI for the environment.
   - Production `https://checklist.dots.to/api/cloud/callback/google`
   - Development `http://127.0.0.1:8000/api/cloud/callback/google`
3. Configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. The requested scopes are `openid`, `profile` and `https://www.googleapis.com/auth/drive.appdata`. No email, Google Docs or general Drive access is requested.

The [hidden app data folder](https://developers.google.com/workspace/drive/api/guides/appdata) holds a single checklist-v1.json file. Removing the app from Drive can erase that folder. Each Google Cloud app has its own storage. To test safely, use a separate development registration and account.

## GitHub

1. Register a [GitHub App](https://github.com/settings/apps/new) with a homepage matching the environment. Allow installation by other accounts for public use. Enable expiring user access tokens. Disable webhooks and leave authorization during installation off. Sign-in uses its own [web authorization flow](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app).
2. Grant **Contents** read and write and the required read-only metadata permission. Grant **Repository creation** read and write for the optional setup button. Existing installations must approve the new permission. Leave Administration disabled. Use a separate development app.
   - Production callback `https://checklist.dots.to/api/cloud/callback/github`
   - Development callback `http://127.0.0.1:8000/api/cloud/callback/github`
3. Configure GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and GITHUB_APP_SLUG. The slug is the last component of the app's public GitHub URL.
4. Sign in and click **Create private repository & sync** in **Manage sync**. If GitHub needs installation approval, follow the link. Alternatively, use the manual setup option to create a personal, private, non-fork repository named `release-checklist-data` with an initial README. Install the app only on that repository. Return and choose **Sync now**. The app writes `checklist-v1.json` on the default branch via the [Contents API](https://docs.github.com/en/rest/repos/contents). Leave that file under app control. Git commits include earlier versions. Anyone with repository access can read them.

## Server setup

Supply settings as server-side environment variables. Keep real credentials out of source control, frontend assets, build arguments and logs. See [the environment example](backend/laravel/.env.example). Reload Laravel after configuration changes. Production requires HTTPS and APP_URL set to the canonical origin. Restrict proxies to that origin, never cache /api/cloud, and omit OAuth callback query strings, cookies, headers and request bodies from logs. Use one application replica. The included Apache configuration supports the larger sync request body.

Laravel handles the authorization code exchange with state and PKCE. The browser holds an encrypted, HTTP-only, SameSite=Lax cookie scoped to /api/cloud, marked Secure on HTTPS. The app keeps no refresh token. Sign in again when access expires, after a container restart with a new APP_KEY, or after signing out. Sign-out clears the local cookie. Revoke the grant at the provider to disconnect the app there.

## Saving and recovery

- Choose **Sign in & sync** and select Guest projects to copy. Original Guest projects stay separate. Browser storage is origin-specific. For projects on another origin, export JSON there and import it in this app.
- Signing in loads the provider workspace. Each provider account has its own browser cache. Saved changes sync after a short delay, on reconnect and through **Sync now**. With autosave off, use **Save now** first. An offline reload starts Guest mode if the account cannot be checked.
- The sync document contains names, project details, settings, manual progress and free-text notes. Scan tokens, reports, website URL parameters and fragments are excluded. Website confirmations for parameterized targets are omitted. Notes go through unchanged. Never put secrets in notes or names.
- Data passes through Laravel and the provider in plaintext inside TLS. The application database stores no accounts, OAuth sessions or project documents. The separate website scanner still queues submitted URLs and stores temporary reports, available up to one hour. Avoid confidential scan targets.
- Sign-out leaves the account cache in localStorage. Anyone with access to the browser profile can inspect it. Use a private browser profile on shared machines. Before clearing site data, export unsynced and Guest projects.
- The sync document has a 900,000-byte limit. Conflicting edits to one project produce a separate local copy that also syncs. Writes compare the last read revision under a single-instance lock and use the GitHub file SHA when updating GitHub. Simultaneous browser storage writes can still race. Recheck a failed sync with **Sync now**. If the cloud file is removed or inconsistent, export projects before attempting recovery. Use a clean browser profile to inspect the provider copy and re-import backups as needed.

## Verification

Run the following from the repository root with the local app running. The browser test requires Chrome and playwright-core on the Node module path.

```sh
(cd backend/laravel && php artisan test)
node tests/sync.cjs
```

These tests simulate provider responses. Before enabling real users, verify both callbacks with test accounts, copy one Guest project, restore it in a second browser profile, sign out, and verify that the Guest original is unchanged.
