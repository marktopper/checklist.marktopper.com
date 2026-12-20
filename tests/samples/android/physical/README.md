# Pocket on a physical Android device

This is a manual rehearsal with a disposable notes app. Both variants share the Activity compiled by the Robolectric tests in the parent directory. The physical variants select behavior by application ID. The JVM harness selects it with a test-only subclass. No installation, signing, ADB commands or device results are triggered by opening Checklist. No Android permissions, network access or external storage are required by the app.

## Prepare a build

Use JDK 17, Gradle 8.9, Android SDK Platform 35, Build Tools 34.0.0 and current Platform Tools. Use a configured development machine with approved SDK terms. Point ANDROID_HOME at the SDK. Use the Android plugin’s local debug signing and never distribute these builds. From the repository root run

```sh
cd tests/samples/android/physical
gradle --no-daemon :app:assembleBrokenDebug :app:assembleRepairedDebug
node preflight.test.cjs
node preflight.cjs
```

The preflight is independent of the build. Use a trusted local ADB server on 127.0.0.1 port 5037 with no forwarding. Stop unless the preflight says candidate. An override result means the shell has a device or server override. Start a clean local shell and repeat the check. Keep that shell and the same device connected throughout. It reads only the local ADB device listing and prints a status without identifiers. It exits unsuccessfully unless one authorized USB candidate is present. It cannot prove a device is physical or belongs to the tester. If the USB marker is missing the result is unconfirmed. Stop and verify the connection. For an absent or unauthorized device, connect one approved spare Android 8 or later phone or tablet using a data cable. Enable USB debugging and accept only your development computer’s prompt. See [Android device setup](https://developer.android.com/studio/run/device).

## Run with separate device-owner permission

Confirm a single spare device, no existing Pocket installations and permission to install and remove both debug apps. Disconnect other devices. After approval, verify that the device package manager supports `-R` to disallow replacement and check for both package IDs, including retained data.

```sh
adb -H 127.0.0.1 -P 5037 -d shell pm help | grep -F -- '-R: disallow replacement'
adb -H 127.0.0.1 -P 5037 -d shell pm list packages -u invalid.pocket.checklist.broken
adb -H 127.0.0.1 -P 5037 -d shell pm list packages -u invalid.pocket.checklist.repaired
```

Continue only if the first command confirms support and both successful package queries return empty lists. Stop on any existing package, error or uncertainty. In the same directory install with [replacement explicitly disabled](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/services/core/java/com/android/server/pm/PackageManagerShellCommand.java). Stop if either command fails. Do not retry without the flag.

```sh
adb -H 127.0.0.1 -P 5037 -d install -R app/build/outputs/apk/broken/debug/app-broken-debug.apk &&
  adb -H 127.0.0.1 -P 5037 -d install -R app/build/outputs/apk/repaired/debug/app-repaired-debug.apk
```

Open each variant by its launcher icon. Verify the header first. Use synthetic text only. Keep the keyboard closed during measurements. Start each scenario from a fresh screen, tapping Note-3 and replacing Empty with Shopping. Use the same version and device for both runs. Record the header counters before and after each action.

|Step|Broken control|Repaired expectation|
|---|---|---|
|Phone c181. Press Home, wait for the app to stop and return from Recents.|Empty replaces Shopping.|Shopping remains.|
|Tablet c195. Resize in split screen until Android recreates the activity. Check selection and draft.|Inbox and Empty after recreation.|Note-3 and Shopping survive.|
|Tablet c196. Scroll about 240 px, record the header offset, then rotate between portrait and landscape. Record the new offset before scrolling back to inspect the draft.|After recreation the offset resets and the draft clears.|The change is at most 2 px and Shopping survives.|

Record OS version, device class, version 1.1, variant, time, before and after values and any unobserved steps locally. Avoid serials, account names, screenshots of other apps and device logs. For the phone test require an increased stops count with an unchanged recreation count. For each tablet test require the recreated count to increase in both variants. A reset or unchanged counter where an increase is required, or an unexpected control result, makes that comparison inconclusive. Confirm resize and rotation separately. Use the private owner workflow only for independently confirmed measurements tied to this sample. No physical evidence is emitted by the preflight or JVM suite. Never apply these results to another release.

Afterward remove only the two apps installed during this test from Android Settings. Revoke USB debugging authorization or turn off debugging if enabled solely for the test. Keep APKs and debug keys local.

## Without a spare device

[Firebase Test Lab](https://firebase.google.com/docs/test-lab/android/get-started) offers physical Android hardware. It requires separate project approval, permission to upload the builds, a review of test recordings and retention, and [quota and billing checks](https://firebase.google.com/docs/test-lab/usage-quotas-pricing). These manual steps would need an instrumentation test or an interactive device session. A generic app exploration result does not verify them.

## Firebase Test Lab instrumentation

Use a dedicated Firebase project on Spark with no billing account. Confirm [the remaining physical-device quota](https://firebase.google.com/docs/test-lab/usage-quotas-pricing) before each matrix. Build the two app and instrumentation pairs with the same toolchain as above.

```sh
gradle --no-daemon :app:assembleBrokenDebug :app:assembleRepairedDebug \
  :app:assembleBrokenDebugAndroidTest :app:assembleRepairedDebugAndroidTest
```

In Test Lab choose an Android instrumentation test. Pair each app from the USB instructions with its own test APK under `app/build/outputs/apk/androidTest/<variant>/debug/`. Upload only these synthetic APKs. Use the same physical phone and physical tablet with matching OS versions across the two matrices. Select portrait, one locale, one execution per device and no retries, sharding, extra tests or custom storage. Budget four total executions and keep the fifth free. Stop if Spark or quota is uncertain. Do not enable billing. Test Lab retains results in the project, including device logs and potentially videos.

The same assertions run on both variants. The Home test requires the activity to stop, then relaunches the launcher task and checks that the original instance resumes with the draft. The rotation test requests the opposite orientation and checks the new activity, selection, draft and offset. A successful negative control produces two specific assertion failures, a reset draft and a lost selection, draft and scroll position. A timeout, installation issue, missing hardware or inability to observe lifecycle transitions is inconclusive. The repaired build should pass both tests. These results cover this sample only. They do not measure split-screen resizing or physical sensor motion.
