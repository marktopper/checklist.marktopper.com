// Rule key, measured fields and local remediation. No raw owner input is retained.
const reportContracts = (() => {
  function parse(text) {
    return Object.fromEntries(text.trim().split("\n").map(line=>{
      const [definition,fix]=line.split("|");
      const [key,...fields]=definition.split(" ");
      const id=/^\d+$/.test(key)?"c"+key.padStart(3,"0"):key;
      return [id,{fix,fields:Object.fromEntries(fields.map(field=>{
        const [name,type="true"]=field.replace("=0",":zero").split(":");
        return [name,type];
      }))}];
    }));
  }
  const next=parse(`30 pageLoaded missingPageMarkers=0|Replace the error template or restore the intended route and correct its response status.
31 sitemapCompared unlinkedEntries=0|Add contextual links to orphaned pages or remove intentionally unlisted entries from discovery.
32 destinationsSelected inaccessible=0 brokenLinks=0|Correct confirmed broken links. Record refusal separately and leave blocked destinations unverified.
33 localizedRoutes:set|Complete missing translations and restore the localized route map.
34 visibleKeys=0 fallbackStrings=0|Populate missing message keys and verify locale fallback with a native speaker.
35 templatePolicies:set templateTerms:set|Restore approved links across every sampled template.
36 installerVersions:set|Rebuild the download index from the approved version manifest.
59 filenameAlternatives=0 announcedDecorations=0|Rewrite alternatives for meaning and hide decorative images from assistive technology.
60 tablesWithHeaders:set invalidAssociations=0|Associate every data cell with the correct row and column headers.
61 captionedVideos:set|Publish reviewed synchronized caption tracks in each supported language.
62 reducedMotionEnabled fullMotionEffects=0|Remove nonessential motion under the reduced-motion preference.
63 skipFocusTarget:eq|Move focus to the main landmark when the skip link is used.
64 visibleErrorTargets:set unassociatedErrors=0|Associate each input with a visible description of its validation error.
65 screenshots:set missingFocusIndicators=0|Restore a visible focus style and compare local keyboard screenshots manually.
78 comparableProfile warmLoadMs:max coldLoadMs:positive|Review revalidation and cache reuse on a second load with the same profile.
79 firstRenderBlockedMs:max blockingResources:count|Inspect the private rendering trace and defer unnecessary dependencies.
80 heroVisible unnecessaryLazyLoad=0|Prioritize the primary image and remove lazy loading when above the fold.
81 comparableBuild desktopMs:max mobileMs:max|Reduce blocking work on the slower device until both targets are met.
82 interactions:set labDelayMs:max|Split work around the slowest synthetic interaction and retest on the same profile.
83 comparableProfile priorBuildRecorded regressionPercent:max|Compare traces with the prior build and remove the largest new cost.
84 appName:eq displayMode:eq iconSizes:contains launchWithinScope|Correct the manifest fields and include the approved icon sizes.
85 registrationReady controlledPage:eq|Align the service-worker scope and activate it for the intended page.
86 offlineRoutes:set fallbackUsable|Cache the necessary shell and test access with network disabled.
87 priorShellRecorded activeShell:eq oldShellRetired|Version caches and verify that an upgrade replaces the previous shell.
88 standaloneLaunched reachableRoutes:set|Restore navigation controls required when browser controls are absent.
97 artifactCommit:eq testsCommit:eq|Build and test the same approved commit. Pin both reports to that revision.
98 checkedCommit:eq successfulJobs:contains pendingRequired=0|Repeat outstanding required jobs against the selected commit.
99 reviewedCommit:eq approvals:contains unresolvedChanges=0|Obtain the required decisions for the exact shipped revision.
100 version:version buildNumber:greater|Advance the release version and build number relative to the prior distribution.
101 flavor:eq environment:eq|Select the intended production build profile and regenerate the package.
102 independentBuilds repeatDigest:eq|Pin toolchain inputs and compare repeat build outputs under the same conditions.
103 inventoryBuild:candidate inventoryGenerated inventoryCurrent|Create an inventory tied to this artifact and check its generation date.
104 licenses:subset|Review every unapproved license and update the package or approved policy.
105 packagedNotices:contains|Include all required attribution files in the release artifact.
106 signatureVerified publisher:eq signedBuild:candidate|Use the approved signing process and regenerate the platform verification report.
107 approvedChecksum:eq artifact:eq|Verify the original release artifact and publish only the approved build.
108 testedCommit:eq successfulSuites:contains unexpectedSkips=0 coveragePct:minPct|Run missing suites and resolve skips or regressions against the agreed minimum.
109 retryRecoveries=0|Review first-attempt failures even when the final run passes.
110 compressedBytes:max installedBytes:max|Remove unused resources and compare both package and installed sizes.
111 cleanProfile usefulScreen:eq|Repair the first-launch path and remove blockers before the first useful screen.
112 sandbox onboardingSteps:set|Complete each onboarding step with an isolated test identity.
113 sandbox successfulProviders:set workspace:eq|Correct provider callbacks and verify the intended workspace for each provider.
114 signedOut guestAfterReload|Clear signed-in state and verify Guest mode after a reload.
115 cancelled usableAfterCancel|Restore a usable entry screen and retry option on cancellation.
116 restarted restoredPreferences:set|Persist settings atomically and confirm restored values after restart.
117 reconnected pendingChanges=0 restoredEdits:set|Preserve pending edits through disconnect and flush them after reconnection.
118 twoClients concurrentEdits:set|Preserve both edits and surface unresolved conflicts for review.
119 syntheticData roundTripFields:set|Repair serialization and compare restored fields against the original fixture.
120 repeatedSubmit recordsCreated:eqCount|Make retries idempotent and compare the resulting test records.
121 interrupted resumed restoredState:eq|Save operation progress and restore it when retrying.
122 sandbox receiptConfirmed entitlement:eq|Use the approved purchase sandbox and reconcile the test entitlement.
123 sandbox renewal cancellation restore|Review subscription lifecycle handling for each sandbox transition.
124 sandbox receivedNotification:eq|Check the synthetic destination and delivery receipt in the test environment.
125 signedInDestinations:set guestDestinations:set|Route links to the intended destination before and after authentication.
126 disposableAccount deletionCompleted remainingTestRecords=0|Rehearse the documented erasure workflow on disposable test data.
127 priorFixture migratedFields:set|Add migration support for all fields in the previous release fixture.
128 cleanInstall firstRunReady|Include starting data and defaults in a fresh installation.
129 rollbackRehearsed previousBuildReadable recoveredFields:set|Restore compatibility or update the rollback procedure and rehearse it.
130 midnightCases:set daylightCases:set|Review date boundaries and offset changes with fixed clock fixtures.
131 currencies:set dates:set plurals:set|Match each localized value to the approved fixture.
132 mirrored navigationReachable textReadable|Review mirrored screenshots and fix direction-sensitive layout.
133 expandedStrings clippedControls=0|Allow wrapping and flexible width for translated labels.
134 slowProfile retryVisible completionMs:max|Provide loading and retry states and remain within the slow-network budget.
135 emptyAccount emptyStates:set|Supply helpful empty states without assuming existing records.
136 datasetRows:min loadMs:max saveMs:max|Profile the reference dataset and bound memory and processing cost.
137 requestedCapabilities:subset|Remove unneeded capabilities or document the reviewed approval.
138 declaredData:contains declaredSdks:contains|Reconcile inventory and disclosures with the responsible privacy reviewer.
139 consentPlanRecorded unexpectedBeforeConsent=0 unexpectedAfterOptOut=0|Stop nonessential events until the recorded choice allows them.
140 privacyActionLinks:contains|Publish instructions for accessing, exporting and deleting data.
141 cleanupSucceeded oldestRetainedHours:max|Review the cleanup job and its approved retention window.
142 reviewedBuild:candidate controlApprovals:contains|Collect current internal control decisions for this build.
143 environmentLabels:set|Restore approved nonsecret deployment labels and verify the build configuration.
144 rehearsalComplete schema:eq rowCount:eqCount|Rehearse migrations against a disposable copy and compare counts.
145 backupSucceeded backupAgeHours:max|Run the approved backup routine and check the successful completion time.
146 restoreSucceeded recoveryMinutes:max dataLossMinutes:max|Repeat a restore exercise and compare recovery time and data loss with policy.
147 knownGoodAvailable procedureRehearsed recoveredBuild:eq|Retain the known-good artifact and validate its recovery instructions.
148 renewalConfirmed remainingDays:min|Check the renewal plan and expiry date with the certificate owner.
149 registrarConfirmed remainingDays:min|Confirm the domain support horizon with the registrar account owner.
150 syntheticEventReceived eventBuild:candidate|Send a synthetic event in the approved environment and check the receipt in the existing monitoring tool.
151 readableSource resolvedBuild:candidate|Associate release symbols with the correct build and inspect a synthetic trace.
152 reportedBuild:candidate reportedEnvironment:eq|Align monitoring release tags with the deployed build.
153 testAlertReceived receiver:eq|Rehearse alert routing to a designated test receiver.
154 windowComplete uptimePct:minPct|Investigate outages in the selected window and restore the availability target.
155 comparableWindow p95Ms:max|Compare slow operations in equivalent windows and address latency regressions.
156 comparableWindow serverErrorsPct:maxPct applicationErrorsPct:maxPct|Compare both error rates and review newly failing workflows.
157 oldestJobSeconds:max failedJobsPct:maxPct|Review worker capacity, retries and age of pending work.
158 lastRunSucceeded lastSuccessMinutes:max|Restore scheduling and verify a recent successful run.
159 capacityWindow headroomPct:minPct|Review the capacity plan before increasing rollout.
160 feedsCurrent activeIncidents=0|Review provider incident status and postpone dependent changes when needed.
161 syntheticSession receivedEvents:set duplicates=0|Compare the synthetic event sequence and remove duplicate delivery.
162 sufficientWindow fieldLcpMs:p75|Compare field loading by device and reporting window before prioritizing fixes.
163 sufficientWindow fieldInpMs:p75|Inspect actual interaction delays in a sufficient field sample.
164 sufficientWindow fieldCls:p75|Locate unstable layouts in actual device segments.
165 reportingComplete indexedPages:set|Review intended indexing and discovery with the property owner.
166 selectedCanonical:eq|Align internal links and canonical metadata with the intended page.
167 lagAccounted comparableWindow searchDropPct:maxPct|Wait for complete reporting and check unexpected visibility changes.
168 applicationId:eq|Align the package identifier with the selected store entry.
169 buildNumber:greater|Increment the store build number and confirm eligibility.
170 deploymentTarget:eq supportedSystems:set|Align minimum OS versions with the approved support policy.
171 architectures:contains|Include all required architecture slices in the release package.
172 entitlements:set|Reconcile signed entitlements with approved capabilities.
173 privacyDeclarations:contains|Update the submitted privacy manifest after reviewing SDK declarations.
174 permissionLocales:contains missingUsageStrings=0|Include clear usage descriptions in every supported locale.
175 exportedComponents:set permissions:set|Compare the merged Android manifest with the approved component and permission lists.
176 generatedPackages:contains|Generate the required device variants from the signed bundle.
177 ownedConfiguration verifiedLinkDeclarations:set|Reconcile app links with the owner-controlled association document.
178 iconVariants:contains incorrectDimensions=0|Supply correctly sized icons for each distribution channel.
179 symbolBuild:candidate symbolsPresent|Associate the matching symbol or mapping file with the final build.
229 milestone:eq openBlockers=0|Resolve blocking issues or obtain a documented release decision before rollout.
230 approvedBuild:candidate approvals:contains|Obtain the required reviewer decisions for this release.
231 freezeCalendarCurrent freezeOverlaps=0|Move the planned release outside the configured freeze periods.
232 rosterAvailable uncoveredMinutes=0|Fill coverage gaps for rollout and observation windows.
233 rolloutPct:eqPct flag:eq|Align the release flag and rollout percentage with the approved plan.
234 comparableWindow canaryErrorPct:maxPct canaryP95Ms:max|Compare canary and control metrics before expanding rollout.
235 rolloutStage:eq distributionPct:eqPct|Reconcile actual deployment distribution with the planned stage.
236 activeClients:positive versionsCounted:eqCount adoptionPct:minPct|Compare version adoption by platform before retiring older releases.
237 comparableWindow completionPct:minPct|Review affected funnel steps with the release owner.
238 comparableWindow issueCount:max unexpectedCategories=0|Review new support categories and changes in issue volume.
239 readOnlyJourneys observedRelease:candidate successfulJourneys:contains|Inspect the approved owner-run post-release smoke results.
240 comparableRelease newFailures=0|Review changed failure IDs against the previous comparable release.
241 deferredFindings:count missingOwners=0 missingDueDates=0|Assign each deferred item an owner and review date.
review reviewComplete reviewedBuild:candidate|Have the owner review the signed-off report for this release.
status routeConfirmed testReceiverReached|Maintain a tested communications route and an alternate contact.
telemetry observedBuild:candidate windowComplete|Confirm reporting for the full selected window.
funnel plannedEvents:set duplicates=0|Check event deduplication and the expected flow.
email sandbox delivered|Check a synthetic inbox receipt in a controlled environment.
feedback routeConfirmed|Confirm the feedback channel and triage owner.
changed changedLines:positive coveredPct:minPct|Add tests for changed behavior and compare coverage with the target.
deploy workflowConfigured deployedBuild:candidate deploySucceeded|Verify the deployment record separately from workflow configuration.
php setup configuration testFiles invocation latestRun passed unexpectedSkips=0 coveragePct:minPct|Review PHP suite discovery, workflow and the most recent matching test results independently.
js setup configuration testFiles invocation latestRun passed unexpectedSkips=0 coveragePct:minPct|Check JavaScript suite discovery and inspect matching CI results.
other setup configuration testFiles invocation latestRun passed unexpectedSkips=0 coveragePct:minPct|Check native or alternative test tooling and its matching run receipt.
agents instructionsPresent setupDocumented verificationDocumented contributionDocumented scopedReview referencesValid freshnessReviewed|Review the local instruction hierarchy, update commands and confirm each relative link.
skills instructionsPresent procedureDocumented verificationDocumented referencesValid freshnessReviewed|Review the selected local workflow instructions and correct obsolete steps.
updates publisher:eq distribution:eq release:eq package:eq fixedBuild:eq publisherConfirmed applied|Check the publisher notice, platform and installed maintenance build. Treat an unconfirmed fix as unknown.
backports publisher:eq distribution:eq release:eq package:eq fixedBuild:eq backportReviewed publisherConfirmed applied|Check vendor build metadata and backport status. Leave uncertain matches for the distribution maintainer.`);
  const later=parse(`180 coldLaunchMs:p95 warmLaunchMs:p95 comparableDevice|Separate cold and warm starts and reduce initialization on the reference hardware.
181 backgrounded resumed taskAfterResume:eq|Save the task before backgrounding and restore it during resume.
182 terminatedByOS relaunched recoveredState:set|Persist documented fields before process loss and restore them during startup.
183 permissionDenied fallbackReached:eq taskUsable|Provide a supported fallback after permission denial.
184 previouslyGranted revoked fallbackReached:eq taskUsable|Recheck permissions on resume and offer the restricted workflow.
185 sandbox notificationDelivered destination:eq|Map the approved test notification to the intended destination.
186 keyboardVisible fieldVisible submitReachable|Adjust scroll insets and keep the active input and submit action reachable.
187 testedInsets:contains obscuredControls=0|Apply safe area insets and check cutouts, gesture regions and system bars.
188 textScales:contains clippedLabels=0 readable|Support dynamic text sizes and reflow controls. Check legibility manually.
189 lowSpaceSimulated recoverableMessage retryUsable|Handle insufficient space without losing work and provide a recovery action.
190 comparableDevice energyMwh:max durationSeconds:positive|Reduce background work and compare energy on the same hardware and duration.
191 repetitions:positive peakMemoryBytes:max|Inspect memory growth between iterations and release unused resources.
192 journey:eq sampledFrames:positive slowFramesPct:maxPct droppedFramesPct:maxPct|Profile the slowest frames on the agreed journey and reduce work per frame.
193 nativeAuditRan inspectedControls:positive unnamedControls=0|Add meaningful native accessibility labels and verify with assistive technology.
194 minimumWindowDp:eqCount visibleActions:contains overflowCount=0|Reflow the primary journey at the minimum supported window size.
195 resized selectionBeforeAfter:eq enteredTextBeforeAfter:eq|Preserve selection and draft state when the window changes size.
196 rotated formBeforeAfter:eq scrollDeltaPx:max|Restore draft fields and the scroll anchor after rotation.
197 folded unfolded hingeOverlaps=0 actionsReachable|Move content around the hinge and test both postures.
198 layouts:contains detailId:eq|Keep selection stable when changing between single and multiple panes.
199 twoWindows firstNavigation:eq secondNavigation:eq independent|Scope navigation state to the active window.
200 shortcuts:contains keyboardTargets:contains focusOrderCorrect|Restore supported keyboard shortcuts and verify traversal order.
201 hover click contextActions:contains|Support pointer and context interactions and provide equivalent touch actions.
202 inputFixtures:contains selectionOrDrawing:eq|Check the expected stylus gesture result using the reference fixture.
203 droppedItems:set destination:eq|Accept supported item types and confirm transfer to the selected destination.
204 installerVerified executableVerified installerPublisher:eq executablePublisher:eq signedBuild:candidate|Sign the installer and executable with the approved identity and verify both artifacts.
205 distributionMethod:eq notarizationStatus:eq stapleStatus:eq assessmentAccepted signedBuild:candidate|Use the distribution-specific signing process and retain notarization and stapling results.
206 distributionVersions:contains requiredMetadata:contains unresolvedDependencies=0 packagedBuild:candidate|Complete package metadata and ensure declared dependencies resolve on the supported image.
207 installedArchitectures:contains launchedArchitectures:contains|Provide tested packages for each supported processor family.
208 cleanMachine installed firstScreen:eq installedBuild:candidate|Include prerequisites and rehearse a clean install in an isolated machine.
209 previousBuild:prior upgraded preferences:set installedBuild:candidate|Preserve preferences during migration from the supported prior build.
210 testChannel offeredBuild:candidate installedBuild:candidate relaunched|Align the approved test channel with the intended signed update and verify relaunch.
211 interrupted recovered runnableBuild:eq|Preserve a runnable version during interruption and resume the approved update.
212 removedApplication retentionChoice:eq retainedFiles:exactList|Implement the documented uninstall choice and inspect remaining synthetic files.
213 registeredTypes:contains openedTypes:contains application:eq|Register supported extensions and verify handler selection in a disposable profile.
214 registeredSchemes:contains destinations:set|Map declared schemes to the correct in-app destination using synthetic links.
215 reopened offscreenWindows=0 restoredWindows:positive|Clamp restored window positions to the available display area.
216 scaleFactors:contains clippedControls=0 menusUsable|Use scale-aware layout and inspect menus at each supported scale.
217 displayRemoved windowsReachable:positive unreachableWindows=0|Move offscreen windows onto a remaining display.
218 suspended resumed openWork:eq|Save active work before suspend and restore it after waking.
219 previouslyConfigured disconnected offlineScreen:eq|Use local startup state and provide a supported offline mode.
220 submissionBuild:candidate reviewState:eq|Confirm the current candidate in the store dashboard and resolve outstanding review steps.
221 submissionBuild:candidate screenshotSlots:contains|Fill each required device and locale combination with a current approved screenshot.
222 submissionBuild:candidate listingFields:contains descriptionsComplete supportLinksReviewed ageRatingReviewed|Complete each required localized field and obtain review of ratings and support links.
223 submissionBuild:candidate storefronts:set|Match the selected storefronts to the approved launch regions.
224 submissionBuild:candidate purchaseIds:set availableProducts:exactList|Reconcile product identifiers and availability with the approved catalogue.
225 submissionBuild:candidate feedbackReviewed unassignedBlockingItems=0|Assign each blocking beta report and schedule follow-up.
226 observedBuild:candidate previousBuild:prior comparableWindow sessions:positive priorSessions:positive crashFreePct:baselineMinPct|Compare equivalent populations and review regressions with the release owner.
227 observedBuild:candidate deviceClasses:contains sessions:positive worstAnrPct:maxPct|Inspect owner-provided Android diagnostics for each supported device class.
228 observedBuild:candidate previousBuild:prior comparableWindow sessions:positive priorSessions:positive hangRate:baselineMax launchMs:baselineMax|Compare hang and launch measurements against the prior build on equivalent devices.`);
  return {next,later,parse};
})();
if(typeof module!=="undefined") module.exports=reportContracts;
