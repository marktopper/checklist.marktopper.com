# Release evidence

## Register and local verification

The shared register joins catalogue.js and register.js. Each row has an immutable ID, a link to a manual checklist decision, a scope, an input, an evidence method, a guide, an optional rule list and a delivery ledger entry. A null rule list means no recommendation. Review local status with `node tests/register.cjs`. Inspect the machine-readable ledger with `node -p 'JSON.stringify(require("./readiness/register.js"),null,2)'`. The first 71 rows by phase are the initial release boundary. Imported counts demonstrate the importer only. A partial row does not establish a working collection tool, completed criterion or production deployment.

- Project fields are evaluated locally. A missing version makes evidence unverified. Confirmation IDs are unchanged. Pre-existing decisions and notes remain stored. A Reconfirm label identifies decisions without a matching build and scope. Review them before including them in the current total.
- A public check needs separate permission under site rules and explicit confirmation. See the [API contract](../backend/README.md). Initial HTML and owner-rendered evidence are distinct. Scan results cannot close a broader human review.
- Select an authorized [security.txt](https://www.rfc-editor.org/rfc/rfc9116.html), [HackerTXT](https://hackertxt.com/docs) or [sitemap](https://www.sitemaps.org/protocol.html) copy in Evidence. Files stay in memory and summaries stay on this device. The parser makes no publication or authorization claims. Signed statements, legal scope and actual publication require human review. Neither optional policy contributes points.
- Use the Review card screen to choose a public label, preview, copy or download. No automatic posting or live tracking. Counts are self-reported. A public signature is deferred because the browser combines local, supplied and measured results and there is no approved signing service. Downloaded cards cannot be revoked. Version snapshots and reports are private local evidence. Enabled backups include this evidence. Treat exports as private.
- A one-day freshness rule applies to measurements. Document expiry takes precedence. Version history is scoped to the selected platforms, features and website. Lab timings describe a device profile. They cannot establish [real-user INP](https://web.dev/articles/vitals).

## Owner-run reports

Run in a controlled environment with authority over every tested asset. Use synthetic data, isolate credentials, block unintended network requests and use separate profiles for each device size. Never give the sync integration access to release repositories. Keep original screenshots, HTML, paths, detailed logs and source code with their owner. This converter reads existing local files only. It never starts a crawl or browser.

```sh
node tools/browser-report.cjs path/to/browser-manifest.json > browser-summary.json
```

This example shows the manifest shape. Use actual measurements, the exact approved HTTPS target, current build and observation time in Unix milliseconds. The scope declaration records the owner's responsibility. It grants the hosted app no additional access.

```json
{
  "version": 1,
  "scopeConfirmed": true,
  "build": "2.4",
  "target": "https://sample.example/",
  "time": 1797727439000,
  "observations": [
    {"id": 44, "source": "browser", "results": ["pass","fail","unknown"]},
    {"id": 57, "source": "journey", "results": ["unknown"]}
  ],
  "axe": "local-axe.json",
  "lighthouse": ["first.json","second.json","third.json"],
  "budgets": {"66": 2500, "67": 0.1, "68": 200, "69": 1800, "70": 1000000, "71": 50}
}
```

Use [Playwright accessibility guidance](https://playwright.dev/docs/accessibility-testing) for local axe JSON and [Lighthouse](https://developer.chrome.com/docs/lighthouse/overview) JSON for comparable profile runs. Remove unused fields. A row is a single explicit criterion and one disposition per observation. Do not mix independent profiles into one series. Limit 69 is the previous comparable FCP baseline. Replace the sample budgets with your own agreed thresholds. IDs 66, 68 and 69 are milliseconds, 67 is a unitless layout score, 70 is bytes and 71 is request count. A lab result with fewer than three timing samples requires review.

Import only the resulting checklist-browser version 1 JSON via Evidence. The app checks project URL and build, validates the measurement shape and computes results locally. Each observation row uses id, source, samples, issues and unknown. Budget rows use id, source, profile, values and limit. Sources are browser, axe, lighthouse, journey or manifest. The test fixtures in [browser-report.cjs](../tests/browser-report.cjs) cover counts, ambiguity, redaction and mismatches. Missing inputs stay manual. A report can be fabricated, so review original provenance before accepting it.

### Private detail reports

Optionally add a trace file name in the manifest, for example `"trace": "trace.json"`. Use `node tools/browser-report.cjs manifest.json private-details.json > summary.json` with a new private output path. Never publish the detailed JSON. The CLI writes it with owner-only permissions. Paths, services, asset groups, layout elements, long tasks and provider totals stay there. Remove credentials, query strings, account data and private identifiers before creating the trace. All observation files must come from an owner-controlled run. Use a trusted, locally written manifest with known local filenames only.

The [fixture](../tests/browser-report.cjs) contains a sample trace. Use runtime.requiredElements and runtime.visibleElements to record nonempty expected IDs and observed visible IDs alongside renderMs and timeoutMs. Supply refreshedStatus, refreshPath and refreshVisibleElements for a direct refresh. Status and timing alone are insufficient. Include only successfully loaded pages. Record missing routes under required. Use the same build and target, a Unix millisecond observation time, a mobile, tablet or desktop profile, a list of required paths and up to 100 unique pages including the submitted page. Each page supplies its path, observed status, title and description. Optional fields include expectedPath, finalPath, ids, links, alternates, runtime, manifest, icon, socialImage, card, structured and resources. Use the [trace reader](../tools/observations.cjs) as the field reference. Supply previousOrigin in the manifest to find old links. Provider budgets live in trace.thirdPartyBudget. No destination is contacted. Supply each criterion through one source per import. Omitted criteria remain unmeasured. Use explicit unknown samples for incomplete journeys.

### Local source

Paste an authorized original HTML response in Evidence for local metadata, copy, heading and fragment review. It is parsed in a detached template. Confirm completeness yourself. Parser recovery cannot establish whether the original response was truncated. Text previews are transient. Source content is never inserted as live markup.

## Suggestions

[referrals.json](referrals.json) is a private-at-runtime authoring catalogue of candidates in the public source repository. This is not a list of active offers. All entries are disabled and no affiliate codes or partnerships are assumed. Rebuild the static client rules with `node readiness/build-rules.cjs` and check for drift with `node readiness/build-rules.cjs --check`. The current release permits only verified global static destinations after an explicit preference and a matching public finding. Keep restricted-country and unverified offers off. Never include a user-supplied value in a partner link. No promotional action changes progress, severity or access.

## Verification and rollback

Run the [Pocket notes samples](../tests/samples/README.md) to compare deliberately broken and repaired browser releases and rehearse native imports. The Rust scanner also examines card fallback, literal fragments, possible soft errors, untranslated copy, names, labels, outlines, landmarks, ARIA references, filename-like alternatives, tables, caption declarations and image dimensions in the original response. It makes no extra requests. These signals can prompt review and never prove rendered success. Extended checks are skipped on very large or deeply nested documents. Local source review uses an inert template and covers a subset of the same issues.

Run `node tests/register.cjs`, `node tests/browser-report.cjs`, `node tests/scope.cjs`, `node tests/documents.cjs`, `node tests/scan-conflict.cjs` and both backend test suites. With the local Laravel server on port 8000, Chrome and playwright-core, run the scan, evidence, cards and sync scripts in tests. Provider browser fixtures are simulated. Exercise real approved test accounts separately before release.

Use EasyPanel only. Record the current image and revision. Avoid rolling new jobs through old workers. If the deployment needs reversal, disable scan submissions at the service boundary, let active jobs stop, then restore the previous known-good deployment via EasyPanel. Do not enable a previous scanner that lacks current request restrictions. Restore service with the safer scanner fixes retained or keep scanning disabled. Verify the served UI and API contract, Guest data, sign-in and sync before reopening. The temporary job store and application sessions may reset on replacement. Never delete or overwrite provider documents. Back up browser projects before testing downgrade compatibility.

### Static layout runner

With Playwright Core and Chrome on an isolated owner workstation, run `node tools/layout.cjs browser-manifest.json fixture.html > layout.json`. Use a trusted, complete HTML fixture with inline styles and embedded test images. The runner serves that one file on a synthetic offline origin. It blocks other requests, forms, scripts and service workers. Optional manifest arrays `visible` and `keyboard` list element IDs expected in the first viewport and keyboard sequence. An optional third argument points to an existing empty private folder for six local PNGs. Never include these screenshots in a published report. The output contains aggregate observations only. The runner exercises phone, tablet, desktop, landscape, dark mode and double text size. It does not execute application journeys or establish device compatibility. Use owner-controlled, scoped journey results for those. Supply a fourth argument with a separate approved baseline folder to compare all six PNGs byte-for-byte. The runner reports the Chrome version and comparison on standard error. Any difference requires human review, including differences in encoding. Run `node tests/layout.cjs` to check the fixture and automatic screenshot cleanup.

## Rendered build worker

Run only on a trusted static export you control. The worker executes local scripts in a fresh sandboxed Chrome profile. Use a dedicated output folder with index.html and assets, without secrets or private files. It maps your exact project URL to that local entry point and resolves same-origin assets from the folder. The browser runs offline with API connections, workers, sockets and form submissions blocked. It does not reproduce a live server or authenticated state. Dynamic pages that require those services need a separate owner test.

From the repository root with Node and Chrome installed, use a temporary dependency directory or your existing project dependencies.

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --ignore-scripts playwright-core@1.66.1 axe-core@4.14.1
NODE_PATH="$deps/node_modules" node tools/rendered.cjs --owner-approved ./dist https://example.com/ 1.0 mobile > mobile.json
```

Replace the directory, URL and version. Repeat for tablet and desktop. Import each JSON file from Evidence → Import browser summary. Counts include applicable axe rules, viewport overflow, fragments, image alternatives and sizing, tables and caption declarations. An absent caption track needs human review. The console reports observed startup movement separately, a short lab sample that does not establish a field CLS score. The worker samples the initial screen after fonts and a short settling period. Review additional routes, asynchronous UI, accessibility semantics and missing resources separately. Only the URL, version, times, profile and aggregate observations enter the report. Remove the disposable dependency directory after use.
