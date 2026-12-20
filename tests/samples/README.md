# Pocket notes release rehearsal

These tests use disposable sample builds and isolated Guest projects. No customer site, real account, production scan or marketplace is involved. Keep the samples out of production images. Use an Apple Silicon Mac with Chrome, local Laravel dependencies and Node installed. Start the development server from backend/laravel with `php artisan serve --host=127.0.0.1 --port=8000 --no-reload`.

From the repository root in another terminal, run the browser checks. The dependency folder is disposable.

```sh
lab=$(mktemp -d)
npm install --prefix "$lab" --ignore-scripts --no-fund --no-audit playwright-core@1.66.1 axe-core@4.14.1
export NODE_PATH="$lab/node_modules"
node tests/samples/checklist.cjs
```

With Xcode, CoreSimulator, iOS 26.2 and a logged-in macOS display session, include native apps by running `node tests/samples/checklist.cjs --apple`. The two Apple samples can also be run separately with `node tests/samples/mac.cjs` and `node tests/samples/apple.cjs`. Remove the dedicated dependency directory when done.

- **Chrome** loads only fixed in-memory responses on notebook.invalid. Scripted actions use synthetic notes. A four-page journal has a working version and a deliberately broken version. Each runs in a new offline context at widths of 390, 768 and 1440 pixels. The broken version must fail c023, c026, c037, c039, c051, c064, c111 and c120. Only the two narrower widths must also fail the overflow check c044. The repaired version must pass those checks. Each run also verifies the saved note after reload. The import rehearsal deliberately replaces results for the same sample version so the UI must reflect corrections. Mobile and tablet viewport results are web evidence only. The owner summary represents one website profile, so later submissions replace earlier observations for that profile.
- **UIKit** builds an unsigned-for-distribution test app and installs it only into two newly created simulator instances. An iPhone 16 measures safe-area geometry and center hit testing on two controls. An iPad A16 changes orientation with a selected note, unsaved draft and scrolled list. The code checks c187, c195 and c196. Rotation exercises window resizing. It leaves split view, multitasking and physical hardware unverified. Each new simulator is shut down and deleted by its own identifier in a finally block. A forcibly terminated process can leave a Pocket-checklist-pocket-* device behind. Check ownership before removing such a device.
- **AppKit** runs a temporary local ARM64 executable twice. The second launch restores the draft and clamps a synthetic, displaced window into the visible display bounds. The checks cover architecture and frame geometry for c207 and c215 on this Mac. The window stays hidden. Installation and visible window reopening are recorded as unknown even in a macOS-only report. Signing, menu behavior, monitor removal and visual usability require separate tests.
- **Checklist** downloads a fresh template, generates summaries in memory, confirms the imports through the UI and checks the resulting statuses. Its browser context rejects external traffic and scan requests. No report is sent to a provider. The test data must never be used to approve another release.

## Reusing the page reader

Set the optional `linkRoles` configuration to a map of approved absolute HTTPS addresses without queries or fragments. Use `support` and `privacy` as values. The test maps the help and policy destinations explicitly. Only supply public, nonsensitive labels to this isolated page. Same-page shortcuts stay internal. Marked downloads have their own category and require separate evidence of bytes and media type. No skipped destination is opened. Every skipped destination belongs to one group, including ordinary external links. Fragment counts overlap those groups.

The reader records skipped link counts on each page. A previous-origin comparison remains inconclusive if destinations were skipped and no match was found. Screen reader announcements require an additional owner observation. The image semantics result stays manual without it.

[page-evidence.cjs](../../tools/page-evidence.cjs) reads an existing Playwright page in a scoped owner test. Call `inspectPage(page, {scopeConfirmed:true, build, target, url, status})` only after independently establishing control, scope and a successful navigation. Pass the approved clean HTTPS target and exact current URL plus the actual HTTP status. See [the sample](web.cjs) for use with the [browser converter](../../tools/browser-report.cjs). The reader neither opens a destination nor triggers a navigation. The owner remains responsible for blocking external requests in the test context.

Keep the returned page metadata, fragments and links private. It excludes other origins and query-bearing destinations. Review skipped counts, custom routes and link roles before using it. Supply observed status codes only from the approved run. Never assume a link works because it is present. Use separate observations for protected pages, redirects and ambiguous routes. Only import the sanitized summaries. A structural image hint cannot assess the meaning of alternative text.

## Android and Linux

Use the same loopback server and Node dependencies as above. Set JAVA_HOME to a JDK 17 home and install Maven 3.9 and unzip. The Maven step downloads Android 15, Robolectric and JUnit dependencies from Maven Central and Google. Only the Java test stage runs offline. Use a disposable Maven cache if desired. Docker Desktop must be running locally with its desktop-linux context and support for linux/amd64. The three pinned images must already be present. To prepare them separately on a clean machine, run the following from the repository root.

```sh
node -e 'console.log(Object.values(require("./tests/samples/platforms.cjs").images).join("\n"))' |
  while read -r image; do docker --context desktop-linux pull --platform linux/amd64 "$image"; done
```

Run `node tests/samples/checklist.cjs --platforms` for the Android and Linux Guest import rehearsal. Run `node tests/samples/platforms.cjs --android` or `node tests/samples/platforms.cjs --linux` for individual tests without Chrome or a web server.

- **Android** runs an Activity under Robolectric at API 35. A phone stops and resumes a draft. A tablet switches from 800 × 1200 to 1200 × 800 at mdpi with explicit activity recreation. The broken sample loses its selection, draft and scroll position. The repaired sample restores them. These are JVM simulations of lifecycle and view behavior. Hardware, installed APKs, live split-screen resizing and OS-driven rotation still require separate testing.
- **Linux** builds disposable Debian packages in three offline amd64 containers without host mounts. It checks metadata and a single unversioned dependency on Debian 12, Debian 13 and Ubuntu 22.04. A deliberately broken candidate declares an absent runtime. A repaired candidate upgrades the installed 1.0 package to 1.1 and preserves a synthetic draft. The script tests relaunch and purge, then Docker removes the container. Run through the Node launcher only. The sample is a CLI package. Graphical sessions, desktop VMs, other architectures and other package formats are outside this run.
- **Guest** imports both variants in sequence. Broken results must fail c181, c195, c196 and c206. Android passes stay manual pending physical confirmation. Only the Linux packaging criterion can pass on this evidence. No reports or app binaries are published.

For a later physical Android session see [the USB preflight and manual test procedure](android/physical/README.md). The JVM suite exercises the same Activity without generating device evidence.

## Windows Guest verification

Run the [Windows rehearsal](windows/README.md) first. Use a fresh successful run. Copy just the JSON array following POCKET_WINDOWS= in the job log to a private temporary file. From the repository root with the same server and Node dependencies as above, run `node tests/samples/checklist.cjs --windows /path/to/receipt.json`. This creates an isolated Windows-only Guest project. It checks the actual sample reports in order, including a failed upgrade followed by a passing upgrade. Signing must remain manual. The receipt is for this disposable sample only. The import checks freshness and expected measurements, but it does not authenticate the file or prove it came from a particular machine.
