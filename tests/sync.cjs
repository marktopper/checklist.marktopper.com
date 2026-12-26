// Run against the local Laravel app. Only the account API is simulated.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const origin = "http://127.0.0.1:8000";
const key = "release-checklist-projects-v1";

async function check(browser, provider) {
  const account = provider.repeat(8);
  const context = await browser.newContext();
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  let creates = 0, approvalPending = true, missing = true;
  let releaseUpload;
  const delayed = new Promise((resolve) => {
    releaseUpload = resolve;
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  let user = null,
    content = null,
    revision = null,
    writes = 0;
  const simulate = async (r) => {
    const action = r.request().url().split("/").pop();
    const data = r.request().postDataJSON();
    let result = {};
    if (action === "session")
      result = { user, google: true, github: true, slug: "example" };
    if (action === "login") {
      assert.equal(data.provider, provider);
      user = { provider, account, name: "Sam" };
      result.url = origin + "/?callback=1#connected";
    }
    if (action === "load" && provider === "github" && missing)
      return r.fulfill({ status: 424, json: { message: "Connect a repository" } });
    if (action === "create-repository") {
      assert.equal(provider, "github");
      assert.equal(data.account, account);
      creates++;
      missing = false;
      result = { created: true };
    }
    if (action === "load" && provider === "github" && approvalPending)
      return r.fulfill({ status: 403, json: { message: "Approval required" } });
    if (action === "load") result = { content, revision };
    if (action === "save") {
      assert.equal(data.account, account);
      assert.equal(data.revision, revision);
      content = data.content;
      revision = String(++writes);
      result = { revision };
      if (writes === 2) await delayed;
    }
    if (action === "logout") user = null;
    await r.fulfill({ json: result });
  };
  await context.route("**/api/cloud/*", simulate);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(origin);
  await p.getByText("Desktop", { exact: true }).click();
  await p.fill("[name=product]", "Alpha");
  await p.click("#create");
  await p.locator("nav button").last().click();
  await p.getByText("Tablet", { exact: true }).click();
  await p.fill("[name=product]", "Beta");
  await p.click("#create");
  const guest = await p.evaluate((k) => {
    const data = JSON.parse(localStorage.getItem(k));
    Object.assign(data.projects[0].data, {
      fields: { product: "Alpha", "note-0-1": "Reviewed" },
      checks: { "0-1": true },
      platforms: ["website", "desktop"],
      queries: true,
      reports: false,
      websiteUrl: "https://example.com/?private=1",
      websiteScan: { id: "test", token: "private-token" },
    });
    data.projects[1].data.fields["note-0-0"] = "x".repeat(901000);
    localStorage.setItem(k, JSON.stringify(data));
    return localStorage.getItem(k);
  }, key);
  await click("Sign in & sync");
  await p
    .getByText(
      provider === "github" ? "Continue with GitHub" : "Continue with Google",
      { exact: true },
    )
    .click();
  await p.locator("#sync fieldset input").first().waitFor();
  if (provider === "github") {
    const setup = p.getByRole("button", { name: "Create private repository & sync" });
    await setup.waitFor();
    assert.equal(creates, 0);
    await setup.click();
    await setup.waitFor({ state: "detached" });
    await p.getByText("Approval required", { exact: true }).last().waitFor();
    const install = p.getByRole("link", { name: "Install or configure the GitHub App" });
    await install.waitFor();
    approvalPending = false;
    await click("Sync now");
    await install.waitFor({ state: "detached" });
    assert.equal(creates, 1);
  }
  await click("Close");
  const oversized = {
    name: "Too large",
    data: {
      platforms: ["desktop"],
      checks: {},
      fields: { product: "Over", "note-0-0": "x".repeat(901000) },
    },
  };
  await p.setInputFiles("#import", {
    name: "large.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "release-checklist-project",
        version: 1,
        project: oversized,
      }),
    ),
  });
  await p.locator("#notice").filter({ hasText: "900 KB" }).waitFor();
  await p.getByText("Desktop", { exact: true }).click();
  await p.fill("[name=product]", "Draft");
  await click("Manage sync");
  assert.equal(writes, 0);
  await p.getByLabel("Alpha", { exact: true }).check();
  await p.getByLabel("Beta", { exact: true }).check();
  await click("Copy selected & sync");
  await p
    .locator("#sync .sync-state")
    .filter({ hasText: "Selection exceeds" })
    .waitFor();
  assert.equal(
    await p.evaluate((k) => localStorage.getItem(k), key + ":" + account),
    null,
  );
  assert.equal(writes, 0);
  await p.getByLabel("Beta", { exact: true }).uncheck();
  await click("Copy selected & sync");
  await p.locator("#sync .sync-state").filter({ hasText: "Synced" }).waitFor();
  assert.equal(writes, 1);
  assert(!/private-token|private=1|Beta/.test(content));
  let record = JSON.parse(content).projects[0];
  assert.equal(record.data.checks["0-1"], true);
  assert(!("updatedAt" in record));
  assert(
    await p.evaluate(
      (k) =>
        Number.isFinite(
          Date.parse(JSON.parse(localStorage.getItem(k)).projects[0].updatedAt),
        ),
      key + ":" + account,
    ),
  );
  assert.equal(record.data.fields["note-0-1"], "Reviewed");
  assert.equal(record.data.reports, false);
  const combined = await browser.newPage();
  combined.setDefaultTimeout(6000);
  await combined.route("**/api/cloud/*", simulate);
  const original = content;
  const large = {
    ...record,
    data: {
      ...record.data,
      fields: { product: "Large", "note-0-0": "x".repeat(470000) },
    },
  };
  const offline = JSON.stringify({
    version: 1,
    projects: [
      { ...large, id: "offline", updatedAt: new Date().toISOString() },
    ],
  });
  content = JSON.stringify({ version: 1, projects: [large] });
  await combined.addInitScript(
    ([k, initial]) => localStorage.setItem(k, initial),
    [key + ":" + account, offline],
  );
  await combined.goto(origin);
  await combined
    .locator("#account .sync-state")
    .filter({ hasText: "Combined projects exceed" })
    .waitFor();
  assert.equal(
    await combined.evaluate(
      (k) => localStorage.getItem(k),
      key + ":" + account,
    ),
    offline,
  );
  assert.equal(
    await combined.evaluate(
      (k) => localStorage.getItem(k),
      key + ":" + account + ":hashes",
    ),
    null,
  );
  assert.equal(writes, 1);
  await combined.close();
  content = original;
  const fresh = await browser.newContext();
  await fresh.route("**/api/cloud/*", simulate);
  const restore = await fresh.newPage();
  restore.setDefaultTimeout(6000);
  await restore.addInitScript(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.endsWith(":hashes")) {
        Storage.prototype.setItem = save;
        throw new DOMException("Metadata full", "QuotaExceededError");
      }
      return save.call(this, k, v);
    };
  });
  await restore.goto(origin);
  await restore
    .locator("#account .sync-state")
    .filter({ hasText: "Metadata full" })
    .waitFor();
  assert.equal(
    await restore.locator("[aria-label=Project] option:checked").innerText(),
    "Alpha",
  );
  await restore.evaluate(() => window.dispatchEvent(new Event("online")));
  await restore
    .locator("#account .sync-state")
    .filter({ hasText: "Synced" })
    .waitFor();
  assert.equal(
    await restore.locator("[aria-label=Project] option:checked").innerText(),
    "Alpha",
  );
  assert.equal(
    await restore.evaluate((k) => localStorage.getItem(k), key),
    null,
  );
  const previous = content;
  const site = JSON.parse(content);
  const target = restore.locator(".scan input");
  await target.focus();
  site.projects[0].data.websiteUrl = "https://new.example/";
  content = JSON.stringify(site);
  await restore.evaluate(() => window.dispatchEvent(new Event("online")));
  await restore.waitForFunction(
    () =>
      document.querySelector(".scan input").value === "https://new.example/",
  );
  await target.fill("https://draft.example/");
  content = previous;
  await restore.evaluate(() => window.dispatchEvent(new Event("online")));
  await restore
    .locator("#account .sync-state")
    .filter({ hasText: "Synced" })
    .waitFor();
  assert.equal(await target.inputValue(), "https://draft.example/");
  restore.once("dialog", (d) => d.dismiss());
  await restore.locator(".scan button").click();
  assert.equal(await target.inputValue(), "https://example.com/");
  // A full browser cache must not trap a user in the signed-in account.
  await restore.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await restore.locator("nav button").nth(1).click();
  await restore.locator(".row input").first().check();
  await restore.getByText("Manage sync", { exact: true }).click();
  const signOut = restore.getByText("Sign out", { exact: true });
  restore.once("dialog", async (d) => {
    assert.match(d.message(), /export a backup/);
    await d.dismiss();
  });
  await signOut.click();
  assert(user);
  const oldUser = user;
  restore.once("dialog", (d) => d.accept());
  await signOut.click();
  await restore
    .locator("#account .profile")
    .filter({ hasText: "Guest" })
    .waitFor();
  assert.equal(user, null);
  user = oldUser;
  await fresh.close();
  await click("Close");
  assert.equal(await p.inputValue("[name=product]"), "Draft");
  await p.selectOption("[aria-label=Project]", { label: "Alpha" });
  await p.locator("nav button").nth(1).click();
  await p.locator(".row input").first().check();
  await p.waitForRequest((r) => r.url().endsWith("/api/cloud/save"));
  await p.locator(".row input").nth(2).check();
  releaseUpload();
  await p.waitForRequest((r) => r.url().endsWith("/api/cloud/save"));
  await p
    .locator("#account .sync-state")
    .filter({ hasText: "Synced" })
    .waitFor();
  assert.equal(writes, 3);
  assert.equal(JSON.parse(content).projects.length, 1);
  assert.equal(JSON.parse(content).projects[0].data.checks["0-2"], true);
  const withNote = JSON.parse(content);
  withNote.projects[0].name = "Renamed";
  withNote.projects[0].data.checks["0-1"] = false;
  withNote.projects[0].data.fields["note-0-1"] = "Updated note";
  content = JSON.stringify(withNote);
  revision = "note";
  await p.locator(".row button").nth(1).click();
  await p.locator("#detail textarea").focus();
  await p.evaluate(() => window.dispatchEvent(new Event("online")));
  await p.waitForFunction(
    () => document.querySelector("#detail textarea").value === "Updated note",
  );
  assert.equal(await p.locator(".row input").nth(1).isChecked(), false);
  assert.equal(await p.locator("#detail button").innerText(), "Confirm check");
  assert(
    await p
      .locator("#detail textarea")
      .evaluate((el) => el === document.activeElement),
  );
  assert.match(await p.innerText("header"), /Renamed/);
  assert.equal(
    await p.locator("[aria-label=Project] option:checked").innerText(),
    "Renamed",
  );
  await click("Settings");
  await click("Data & privacy");
  assert(await p.locator("#auto").isChecked());
  // A local report survives an unrelated edit from another device.
  await p.evaluate(
    (k) => {
      const workspace = JSON.parse(localStorage.getItem(k));
      workspace.projects[0].data.websiteReport = {
        checks: [],
        historical: true,
      };
      localStorage.setItem(k, JSON.stringify(workspace));
    },
    key + ":" + account,
  );
  const updated = JSON.parse(content);
  delete updated.projects[0].data.reports;
  updated.projects[0].data.auto = false;
  updated.projects[0].data.fields.owner = "Someone else";
  content = JSON.stringify(updated);
  revision = "pref-reset";
  await click("Manage sync");
  await click("Sync now");
  await p.locator("#sync .sync-state").filter({ hasText: "Synced" }).waitFor();
  await click("Close");
  assert(
    await p.evaluate(
      (k) =>
        JSON.parse(localStorage.getItem(k)).projects[0].data.websiteReport
          .historical,
      key + ":" + account,
    ),
  );
  assert.equal(await p.locator("#auto").isChecked(), false);
  await p.locator("nav button").nth(1).click();
  // Simulate an independent remote edit before saving another local change.
  const remote = JSON.parse(content);
  remote.projects[0].name = "Edited elsewhere";
  content = JSON.stringify(remote);
  revision = "remote";
  await p.locator(".row input").first().uncheck();
  await click("Manage sync");
  await click("Sync now");
  await p
    .locator("#sync .sync-state")
    .filter({ hasText: "Use Save now" })
    .waitFor();
  await click("Close");
  assert.equal(writes, 3);
  await p.click("#saved");
  await p
    .locator("#account .sync-state")
    .filter({ hasText: "Both edits kept" })
    .waitFor();
  assert.equal(JSON.parse(content).projects.length, 2);
  assert(JSON.parse(content).projects.every((p) => !("reports" in p.data)));
  for (const width of [390, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  // Sign out while another tab has unsaved manual edits.
  const second = await context.newPage();
  second.setDefaultTimeout(6000);
  await second.goto(origin);
  await second
    .locator("#account .sync-state")
    .filter({ hasText: "Synced" })
    .waitFor();
  await second.locator("nav button").nth(1).click();
  await second.locator(".row input").nth(1).check();
  await p.locator(".row button").nth(1).click();
  await p.locator("#detail textarea").fill("Independent update");
  await p.click("#saved");
  await second.click("#saved");
  assert.equal(
    await second.inputValue("#detail textarea"),
    "Independent update",
  );
  await second
    .locator("#account .sync-state")
    .filter({ hasText: "Synced" })
    .waitFor();
  await second.locator(".row button").first().click();
  // A second tab advances the shared cloud baseline while this tab has
  // an unsaved edit to the very same note.
  await second.locator("#detail textarea").fill("Unsaved manual edit");
  const conflicting = JSON.parse(content);
  conflicting.projects.find((item) => item.id === record.id).data.fields[
    "note-0-0"
  ] = "Other device";
  content = JSON.stringify(conflicting);
  revision = "other-device";
  await click("Manage sync");
  await click("Sync now");
  await p.locator("#sync .sync-state").filter({ hasText: "Synced" }).waitFor();
  await click("Close");
  await second.click("#saved");
  await second
    .locator("#account .sync-state")
    .filter({ hasText: "Synced" })
    .waitFor();
  const notes = JSON.parse(content).projects.map(
    (item) => item.data.fields["note-0-0"],
  );
  assert(
    notes.includes("Unsaved manual edit") && notes.includes("Other device"),
  );
  await second
    .getByRole("checkbox", { name: /Confirm Production pages/ })
    .check();
  const changedSite = JSON.parse(content);
  changedSite.projects.find((item) => item.id === record.id).data.websiteUrl =
    "https://other.example/";
  content = JSON.stringify(changedSite);
  revision = "other-site";
  await click("Manage sync");
  await click("Sync now");
  await p
    .locator("#sync .sync-state")
    .filter({ hasText: "Both edits kept" })
    .waitFor();
  await click("Close");
  await second.click("#saved");
  await second
    .locator("#account .sync-state")
    .filter({ hasText: "Synced" })
    .waitFor();
  const sites = JSON.parse(content).projects.map((item) => item.data);
  assert(
    sites.some(
      (d) => d.websiteUrl === "https://example.com/" && d.checks["7-0"],
    ),
  );
  assert(
    sites.some(
      (d) => d.websiteUrl === "https://other.example/" && !d.checks["7-0"],
    ),
  );
  if (provider === "github") {
    const expected = JSON.parse(content).projects.length;
    content = revision = null;
    missing = approvalPending = true;
    await click("Manage sync");
    await click("Sync now");
    await click("Create private repository & sync");
    await p.locator("#sync .sync-state").filter({ hasText: "Approval required" }).waitFor();
    approvalPending = false;
    await click("Sync now");
    await p.getByText("Restore local projects to GitHub").waitFor();
    assert.equal(content, null);
    await click("Restore local projects to GitHub");
    await p.locator("#sync .sync-state").filter({ hasText: "Synced" }).waitFor();
    assert.equal(creates, 2);
    assert.equal(JSON.parse(content).projects.length, expected);
    await click("Close");
  }
  await second.locator(".row input").nth(2).uncheck();
  await second.locator("#saved").filter({ hasText: "Unsaved" }).waitFor();
  const before = writes;
  await p.locator(".row input").first().uncheck();
  await p.click("#saved");
  await click("Manage sync");
  await click("Sign out");
  await p.locator("#account .profile").filter({ hasText: "Guest" }).waitFor();
  assert.equal(writes, before + 1);
  await second
    .locator("#account .sync-state")
    .filter({ hasText: "Signed out in another tab" })
    .waitFor();
  assert.equal(await second.locator(".row input").nth(2).isChecked(), false);
  await second.click("#saved");
  await second.locator("#saved").filter({ hasText: "Saved locally" }).waitFor();
  await second.close();
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), guest);
  assert.equal(await p.locator("[aria-label=Project] option").count(), 3);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(provider, "passed");
}
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const provider of ["github", "google"]) await check(browser, provider);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
