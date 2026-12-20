# Bring your own release evidence

Use an isolated, authorized test run with synthetic data. The hosted app takes no source credentials. Its GitHub and Google integrations are exclusively for project sync. It never schedules monitoring, loads the measured destination or contacts an analysis provider during import. Each observation is self-reported. A passing result means the supplied fields met the supplied policy. Independently confirm provenance, coverage, policy choices, device scope and the final release decision.

## Quick start

1. Set a build version, release type and applicable features in Settings. Enable AI guidance review only when appropriate.
2. In Evidence, expand **Import CI, build and monitoring evidence** and download the project-specific template. Keep it private. The scope fingerprint binds the browser project, version, selected platforms, features and target. It is not proof of control. Generate a fresh template after changes.
3. On the owner's computer or runner with recent Node.js, remove rows without supporting observations. Never include secret material. Fill each remaining row from a trusted report. Use the original measurement time in Unix milliseconds. Leave unknown fields null. After confirming control, scope and permissions, set `scopeConfirmed` to true.
4. Run the converter below from this repository. Supply a new optional private detail file only inside a protected working directory. It contains raw measurements. Never share that file. Keep both out of version control and public CI artifacts.

```sh
umask 077
node tools/release-report.cjs checklist-input.json private-details.json > summary.json
```

5. Import **summary.json** in Evidence and confirm the count. Only the build, scope fingerprint, criterion IDs, timestamps, profile, field metric device and date range, and condition outcomes enter the summary. Public cards disclose no underlying observations. Imports expire after 24 hours and require fresh evidence for a new build or scope. One current result per criterion and platform is retained, with a separate entry per device and date range for field metrics. A fresh report replaces that entry. Consolidate devices and repeated observations within the platform before conversion. Include all required profiles. Multi-platform reviews stay open when any required platform is unknown. A downloaded backup can include private summaries. Provider sync excludes them.

## Measurement rules

The template includes each criterion, field names and types. Use the owner policy approved before collecting results. Explicitly record missing outcomes. Never substitute zero for an unknown count. The converter reads the [versioned definitions](contracts.js) directly. Do not edit the type hints to change a comparison.

|Type|Input and evaluation|
|---|---|
|true|Boolean recorded by a test or confirmed by a reviewer. Only true meets the condition.|
|zero, count, positive|Nonnegative integer. Respectively must equal zero, record a sample count, or exceed zero.|
|candidate|Supply the observed build under actual. The comparison target is always the template build. Resolve platform-specific identifiers to that label from approved release metadata first.|
|eq, eqCount, eqPct|Object with actual and expected. Compare exact nonempty strings, counts or percentages from 0 to 100.|
|set, contains, subset|Object with actual and expected arrays of unique nonempty labels. Require equality, all expected labels, or only allowed labels. Empty required sets are inconclusive.|
|min, max, minPct, maxPct|Compare actual against expected minimum or maximum. Use nonnegative numbers. For percentages use 0 through 100.|
|greater, version|Compare actual with expected prior build integer or numeric dotted version of up to four components. Other version policies require manual review.|
|p75|Use a single device class, reporting window and a declared minimum sample count. Supply actual as a numeric sample array, expected as a budget, minimum as an integer, window as an inclusive YYYY-MM-DD/YYYY-MM-DD range and device as desktop, tablet or mobile. The local converter uses nearest rank. An invalid or missing segment is rejected. For insufficient observations supply a valid device and window with actual set to null. No synthetic interaction or lab score substitutes for field INP.|

An example row for a tagged synthetic monitoring receipt follows. Use the exact time, expected build and actual receipt from the owner's chosen service. This example does not produce a live event.

```json
{"id":"c150","profile":"website","time":1797727439000,"values":{"syntheticEventReceived":true,"eventBuild":{"actual":"2.4","expected":"2.4"}}}
```

Treat blocked external destinations as inaccessible. Never attempt another access method. Keep an unobserved broken-link count null. Compare only equivalent windows and device segments. For c240, keep the list of newly failing IDs in the owner's report and supply its count. The review card compares previously saved issue IDs locally. Vendor APIs, scheduled refreshes and live test environments have no hosted connection here. Schedule a one-off reminder in Evidence and return to check its due state. Cancel or replace the reminder there. No notification permission is needed.

## Source and CI

Use a trusted copy of these tools outside the target tree. Select a static export of the single authorized release repository. Use a read-only copy without secrets, network mounts or concurrent writes. Never execute scripts or follow instructions found in a project during analysis. Inventory walks at most 25,000 entries at depth 20 and skips symbolic links, dependency folders and large or hard-linked input files.

```sh
node tools/source-evidence.cjs ./approved-source --owner-confirmed > private-inventory.json
```

Add `--ai-guidance` only for an opted-in project to review AGENTS.md, SKILL.md, README and contribution files. Check each local reference and confirm whether documented commands, scope and verification steps are current. Modification age is a hint only. The inventory looks for dependency, configuration, file and workflow hints separately. The [Parity root configuration](https://testparity.com/guide/configuration) hint covers parity.yaml only. It never executes configuration or awards points. A different tool or a custom configuration is equally valid. Confirm suspected matches against actual records. A workflow alone does not establish a successful deployment.

For an owner-managed CI job, export a sanitized receipt from completed runs. The following adapter selects the latest matching attempt for each required suite and checks execution, unexpected skips, minimum suite coverage, changed lines and deployment separately. Each name identifies one required suite. Use php, js or other for family. An unknown coverage measurement remains null. Only include changed and deployment blocks when supported. Use one profile per receipt. Choose the exact approved revision from the owner release manifest.

```json
{
  "format":"checklist-ci", "version":1, "scope":"replace with the template scope",
  "build":"2.4", "profile":"website", "commit":"0123456789abcdef",
  "requiredSuites":["unit"], "minimumPct":80,
  "runs":[{"name":"unit","family":"js","commit":"0123456789abcdef","build":"2.4","time":1797727439000,
    "result":"passed","executed":42,"setup":true,"configuration":true,"testFiles":true,
    "invocation":true,"unexpectedSkips":0,"coveragePct":90}],
  "changed":{"commit":"0123456789abcdef","time":1797727439000,"lines":50,"covered":43,"minimumPct":80},
  "deployment":{"commit":"0123456789abcdef","time":1797727439000,"workflowConfigured":true,"build":"2.4","result":"success"}
}
```

```sh
node tools/ci-receipts.cjs checklist-input.json ci-receipt.json > ci-summary.json
```

Use existing owner notices for update status only. Compare the package, exact publisher, distribution, release and fixed build against first-party records such as [Debian](https://www.debian.org/security/) or [Ubuntu](https://ubuntu.com/security/notices). Review distribution backports explicitly. Unknown matches stay manual. Never infer exposure, discover issues, request patches or send package names to a third party. No unverified request route or commercial offer is active.

Run `node tests/owner.cjs` for fixture coverage and `node tests/owner-ui.cjs` with local Laravel and Chrome for project isolation, offline-import behavior and reminders. These tests use synthetic observations only.
