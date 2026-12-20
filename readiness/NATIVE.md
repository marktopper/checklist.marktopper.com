# Device, distribution and marketplace evidence

Use this [owner-run workflow](OWNER.md) with an approved test build, named target devices and authorized sandbox accounts. Keep binaries, crash logs, store credentials, screenshots and signing material under owner control. The hosted checklist cannot reach devices, execute installers, fetch store records or attest to signatures. An observation records the outcome of an owner test. The browser does not validate the original artifact.

## Supported matrix

Select release types first. In Settings, choose the desktop and tablet systems under **Device and desktop systems**. Exclude unsupported features under **Optional features**. Retain at least one system for a selected desktop or tablet. Regenerate the template after scope changes.

|IDs|Profile|System|Accepted environment and limitation|
|---|---|---|---|
|180–193|ios or android|ios or android respectively|physical. An emulated result is labelled and still needs a physical run.|
|194–203|tablet|ipados or android|physical. Emulated success requires hardware confirmation. Use a foldable or supported stylus for the corresponding features.|
|204|desktop|windows|artifact. Verify both installer and executable with one expected publisher.|
|205|desktop|macos|artifact. Supply a reviewed distribution policy, notarization and stapling status, and platform assessment for this build.|
|206|desktop|linux|artifact. Review package metadata and distribution-specific dependencies.|
|207–219|desktop|windows, macos or linux|vm or physical. A VM demonstrates only its configured devices. Confirm real monitors, scaling, sleep and peripherals separately.|
|220–226|ios, android or tablet|ios, android or ipados as applicable|store. Use owner exports for this submission and the intended regions.|
|227|android or tablet|android|store. Compare the worst observed ANR rate over the required device classes.|
|228|ios or tablet|ios or ipados|store. Compare hangs and launches with equivalent previous-release windows.|

The [contracts](contracts.js) specify each observation and remediation. A system is required for every applicable profile. Keep the approved device list consistent across one aggregated run. Use a complete plan on every import for that system. A more recent physical measurement supersedes an earlier simulated result for the same profile and system. A newer simulated result leaves review open. VM and hardware outcomes are shown separately. Any failure remains visible. Native claims stay out of automatic release-to-release fix comparisons.

**Manual fallback for all rows** — If a platform, version or tool is unavailable, leave that measurement missing. Use the linked checklist row to record the device, OS, build, observed behavior, limitation, responsible reviewer and follow-up date. Keep any private report references out of synchronized notes. Review the store listing and distribution policy with the responsible human. No emulator, upload receipt or screenshot establishes release acceptance.

## Collect on the owner's runner

1. Download the blank owner template for the intended build and review its scope. Set `scopeConfirmed` only with authority to use every selected fixture. Keep the template private. Use a separate read-only copy of the tools. Pin a reviewed revision.
2. Run the existing trusted device test suite. A command in a repository can execute arbitrary code. Never run untrusted branches with access to devices or signed artifacts. The following examples are for the owner's isolated test environment only. They assume an already configured build and synthetic test identities.
3. Export measured values through the owner's normal test reporter. No device ID, user details, paths, command output or binary is needed by the hosted app. For one target you can fill the template directly with the [standard converter](OWNER.md). For multiple targets use the plan and receipt below.

### Android and tablet

Run one authorized target per job. Use a clean test profile, record the test result and use the exact hardware classification from the runner. See [Android instrumented test instructions](https://developer.android.com/studio/test/command-line).

```sh
./gradlew connectedAndroidTest
```

Record cold and warm starts separately and capture the documented task before and after each lifecycle event. Exercise granted, denied and revoked states using sandbox permissions. Use a test channel for notifications. Compare the editable field, selected item and scroll anchor after resize or rotation. Keep appearance and native accessibility review with the owner.

### Apple devices

Use an approved scheme and an owner-designated test destination. See [Apple test automation](https://developer.apple.com/library/archive/documentation/DeveloperTools/Conceptual/testing_with_xcode/chapters/08-automation.html).

```sh
xcodebuild test -scheme "$TEST_SCHEME" -destination "$TEST_DESTINATION"
```

A simulator destination uses emulated. Physical runs use physical. Keep device identifiers and the result bundle local. Confirm background handling, large text, focus, split view and system gestures on supported OS versions.

### Desktop and distribution

Use a disposable image of each supported system. Start from an approved snapshot and use synthetic test files. Verify publisher and artifact results before running a test installer. Capture clean start, upgrade from a previous fixture, test-channel recovery, preservation of preferences and approved uninstall behavior on separate snapshots. Never use a user's personal installation. Keep receipts from [Windows SignTool](https://learn.microsoft.com/windows/win32/seccrypto/using-signtool-to-verify-a-file-signature), [Apple distribution checks](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution) and the [distribution's own package tools](https://www.debian.org/doc/debian-policy/). No signing, submission or publishing command is run by Checklist.

### Stores

Use owner-provided read-only exports. Confirm the submission build in the store dashboard before preparing the report. List device class and locale pairs together for screenshots. Only include identifiers used by synthetic tests. Check localized descriptions, support destinations, age ratings, country availability, in-app purchase configuration and ownership of beta feedback. Use release-specific aggregates for diagnostics and suppress small or identifying samples.

## CI example

Each target name is a private alias. Use one name per approved device and test group. The policy lists required criteria with thresholds or expected reference values. Use an empty object for a condition with no variable threshold. Keep policy under separate review. Use the same template fingerprint, version and build across inputs. The example uses a synthetic iOS launch test. The timestamp is illustrative.

```json
{
  "format":"checklist-native-plan","version":1,"scope":"replace with template scope","build":"2.4",
  "targets":[{"name":"phone-a","profile":"ios","system":"ios","environment":"physical",
    "policy":{"c180":{"coldLaunchMs":{"limit":700,"minimum":3},"warmLaunchMs":{"limit":400,"minimum":3}},
              "c181":{"taskAfterResume":"draft"}}}]
}
```

```json
{
  "format":"checklist-native-results","version":1,"scope":"replace with template scope","build":"2.4",
  "runs":[{"name":"phone-a","profile":"ios","system":"ios","environment":"physical","time":1797727439000,"build":"2.4",
    "observed":{"c180":{"coldLaunchMs":[530,610,585],"warmLaunchMs":[220,250,275],"comparableDevice":true},
                "c181":{"backgrounded":true,"resumed":true,"taskAfterResume":"draft"}}}]
}
```

```sh
set -eu
umask 077
node tools/native-report.cjs checklist-input.json plan.json receipts.json private-run.json > summary.json
```

Provide raw observed values in the receipt. The converter joins thresholds from the plan. For candidate fields supply the observed release version as a string. For p95 supply a sample array and an approved minimum of at least three. The nearest-rank estimate from a small sample is only a lab diagnostic. Set the sample size to match the owner's quality policy. For exactList the reference and observed arrays of unique labels can both be empty. Use it for explicit uninstall and storefront retention choices.

An upgrade requires a distinct previousBuild. For c226 and c228 include the distinct prior release ID in the plan as previousBuild and its observed comparison ID in the receipt. Record priorSessions and sessions. For each baseline measurement set the plan value to `{"prior": 99.8}` with the actual prior reading in the same units. Supply the current numeric reading in the receipt. The converter requires crash-free percentage at or above the prior value and hangs and launch time at or below it. Use comparable time windows and hardware. In the direct input template, prior uses actual and expected, while baselineMinPct and baselineMax use actual and prior.

Use a separate target and receipt for each matrix entry. The adapter rejects absent or duplicate targets, mismatched versions, incompatible environments and unknown field names. Missing fields are unknown. It aggregates each condition conservatively, retains the earliest observation timestamp and writes raw measurement details only to the optional new private file. Import only summary.json. Do not publish any of these files to a public CI job log. A different matrix, scope or release requires new evidence.

The repository tests exercise synthetic reports, with no live devices, VM installations or marketplace accounts. Run `node tests/native.cjs` for the matrix and `node tests/owner-ui.cjs` with local Laravel and Chrome to check separation of simulated and physical evidence.
