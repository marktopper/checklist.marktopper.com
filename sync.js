// Stateless OAuth lives in Laravel. This module only sees a public account label and ID.
const cloud = (() => {
  let config = {},
    user,
    message = "",
    timer,
    syncing = false,
    rerun = false,
    loginFailed = false,
    expired = false,
    setupStatus = 0,
    canRestore = false,
    failed = false,
    guestSelection = new Set();
  const provider = () =>
    user?.provider === "github" ? "GitHub" : "Google Drive";
  const dialog = () => $("#sync");
  const storage = (key) =>
    JSON.parse(localStorage.getItem(key) || '{"projects":[]}').projects;
  const hashesKey = () => PROJECTS_KEY + ":hashes";
  const action = (label, fn, style = "") =>
    `<button class="${style}" data-click="cloud" data-arg="${fn}">${label}</button>`;

  async function request(path, data = {}) {
    const response = await fetch("/api/cloud/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Checklist": "sync",
        Accept: "application/json",
      },
      body: JSON.stringify({ ...data, account: user?.account }),
      signal: AbortSignal.timeout(path === "session" ? 6000 : 55000),
      redirect: "error",
      cache: "no-store",
    });
    const body = await response.json();
    if (["load", "save", "create-repository"].includes(path)) {
      if (response.ok || response.status === 409) setupStatus = 0;
      else if ([403, 424].includes(response.status)) setupStatus = response.status;
    }
    if (!response.ok) {
      if (response.status === 401) expired = true;
      throw new Error(body.message || "Sync unavailable.");
    }
    return body;
  }

  async function session() {
    if (location.protocol === "file:" || navigator.onLine === false) return;
    try {
      config = await request("session");
      user = config.user;
      return user?.account;
    } catch {
      loginFailed = true;
    }
  }

  function sidebar() {
    const el = $("#account");
    if (!el) return;
    el.innerHTML = user
      ? `<div class="profile"><b aria-hidden="true">${esc(user.name[0]?.toUpperCase())}</b><span>${esc(user.name)}<small>${provider()}</small></span></div>
        <div class="sync-state ${failed ? "sync-error" : ""}" role="status">${esc(message)}</div>
        ${action("Manage sync", "open()")}`
      : `<div class="profile"><b aria-hidden="true">G</b>Guest</div>
        <div class="storage-warning" role="note">${icon("triangle-alert", 16)}<span>Saved in this browser only. Clearing site data deletes projects and settings.</span></div>
        ${action("Sign in &amp; sync", "open()", "primary")}`;
  }

  function options() {
    const option = (
      key,
      name,
      description,
    ) => `<button class="provider" ${config[key] ? "" : "disabled"} data-click="cloud-login" data-arg="${key}">
      <strong>${name}</strong><small>${config[key] ? description : "Not configured on this server"}</small></button>`;
    return `<p>Choose where to save your projects. After signing in, select which Guest projects to copy. The originals stay in this browser.</p>
      ${option("google", "Continue with Google", "Hidden app folder in your Google Drive")}
      ${option("github", "Continue with GitHub", "Your private release-checklist-data repository")}
      <p class="fine">Account projects sync when saved. Names, notes, settings and checklist progress pass through our server to your provider. Keep secrets out of notes. Scan results, scan tokens and website URL parameters stay out of sync. <a href="https://checklist.dots.to/privacy.html" target="_blank" rel="noopener">Privacy policy</a></p>
      ${action("Continue as Guest", "close()")}`;
  }

  function accountView() {
    let guest = [];
    try {
      guest = storage(GUEST_KEY);
    } catch {
      /* local storage unavailable */
    }
    const items = guest.filter(
      (p) => !projects.some((local) => local.id === p.id),
    );
    const github = user.provider === "github";
    return `<p>Signed in as <strong>${esc(user.name)}</strong> · ${provider()}</p>
      <div role="status" class="sync-state ${failed ? "sync-error" : ""}">${esc(message)}</div>
      ${
        github && canRestore && !expired
          ? action("Restore local projects to GitHub", "sync('restore')", "primary")
          : github && setupStatus && !expired
          ? `<fieldset><legend>Enable GitHub sync</legend>
        <p class="fine">Create a private <strong>release-checklist-data</strong> repository in your personal GitHub account. Saved projects will sync there. Git history retains previous versions.</p>
        ${setupStatus === 424 ? action("Create private repository &amp; sync", "createRepository()", "primary") : ""}
        <p class="fine"><a target="_blank" rel="noopener" href="https://github.com/apps/${encodeURIComponent(config.slug)}/installations/new">Install or configure the GitHub App</a> for this repository only, then choose Sync now.</p>
        <details><summary>Set up manually</summary><p class="fine"><a target="_blank" rel="noopener" href="https://github.com/new?name=release-checklist-data&amp;visibility=private">Create the repository on GitHub</a>. Select Private, add a README, then install the app as described above.</p></details></fieldset>`
          : ""
      }
      <p class="fine">Account changes sync on save. Notes are included. Scan results, tokens and website URL parameters are excluded. Sign-out leaves a separate local copy on this device for your next sign-in.</p>
      ${
        items.length
          ? `<fieldset><legend>Copy Guest projects</legend><p class="fine">Originals stay in Guest mode and won’t follow future updates.</p>
        ${items.map((p) => `<label><input type="checkbox" value="${esc(p.id)}" ${guestSelection.has(p.id) ? "checked" : ""}>${esc(p.name)}</label>`).join("")}
        ${action("Copy selected &amp; sync", "copyGuest()", "primary")}</fieldset>`
          : ""
      }
      <div class="sync-actions">${expired ? action("Sign in again", "login('" + user.provider + "')", "primary") : action("Sync now", "sync()")}${action("Sign out", "logout()")}</div>`;
  }

  function paint() {
    sidebar();
    if (!dialog().open) return;
    dialog().innerHTML = `<div class="title"><h2 id="sync-title">${user ? "Manage sync" : "Sign in &amp; sync"}</h2><button aria-label="Close" data-click="cloud-close">×</button></div>
      ${!user && message ? '<p class="sync-error">' + esc(message) + "</p>" : ""}
      ${user ? accountView() : options()}`;
    dialog()
      .querySelectorAll('input[type="checkbox"]')
      .forEach((el) => {
        el.onchange = () =>
          el.checked
            ? guestSelection.add(el.value)
            : guestSelection.delete(el.value);
      });
    if (syncing)
      dialog()
        .querySelectorAll("button:not([aria-label]),input")
        .forEach((el) => (el.disabled = true));
  }

  function open() {
    if (!dialog().open) dialog().showModal();
    paint();
  }

  function hasDraft() {
    return Array.from(
      document.querySelectorAll(
        "#view form input, #view form textarea, #view form select, #view .pref input",
      ),
    ).some((el) =>
      el.tagName === "SELECT"
        ? el.selectedIndex !== Math.max(0,Array.from(el.options).findIndex(o=>o.defaultSelected))
        : el.type === "checkbox"
        ? el.checked !== el.defaultChecked
        : el.value !== el.defaultValue,
    );
  }

  function allowNavigation() {
    if (dirty.size) {
      message = "Save your unsaved changes before switching accounts.";
      failed = true;
      paint();
      return false;
    }
    return (
      !hasDraft() ||
      confirm("Continue? Any unfinished form entries will be discarded.")
    );
  }

  async function login(provider) {
    if (!allowNavigation()) return;
    try {
      const result = await request("login", { provider });
      location.assign(result.url);
    } catch (e) {
      message = e.message;
      paint();
    }
  }

  async function logout() {
    const unsaved = dirty.size > 0;
    if (unsaved) {
      if (
        !confirm(
          "Unsaved edits and unfinished forms will be lost. Cancel to export a backup first, or continue to discard them and sign out.",
        )
      )
        return;
    } else if (!allowNavigation()) return;
    try {
      if (!unsaved && timer && !expired) await sync();
      if (
        !unsaved &&
        (failed || expired || timer || syncing) &&
        !confirm(
          "Some changes may only be saved in this browser. Sign out anyway?",
        )
      )
        return;
      clearTimeout(timer);
      await request("logout");
      try {
        localStorage.setItem(
          "checklist-logout",
          user.account + ":" + Date.now(),
        );
      } catch {
        /* Cookie was cleared even if local storage is full. */
      }
      location.replace(location.pathname);
    } catch {
      message = "Cannot confirm sign-out. Retry when connected.";
      paint();
    }
  }

  function saved() {
    if (!user || expired) return;
    message = "Saved locally · Sync pending";
    sidebar();
    clearTimeout(timer);
    timer = setTimeout(sync, 2200);
  }

  const exceedsLimit = (content) => new Blob([content]).size > 900000;

  function fits(records) {
    return (
      !user ||
      !exceedsLimit(
        JSON.stringify({ version: 1, projects: records.map(portable) }),
      )
    );
  }

  function copyGuest() {
    try {
      if (!guestSelection.size) throw new Error("Choose at least one project.");
      const selected = storage(GUEST_KEY).filter((p) =>
        guestSelection.has(p.id),
      );
      const current = storage(PROJECTS_KEY);
      const copies = selected
        .filter((p) => !current.some((c) => c.id === p.id))
        .map((p) => ({ ...portable(p), updatedAt: new Date().toISOString() }));
      const next = [...current, ...copies];
      if (!fits(next))
        throw new Error(
          "Selection exceeds the 900 KB workspace limit. Choose fewer projects.",
        );
      localStorage.setItem(
        PROJECTS_KEY,
        JSON.stringify({ version: 1, projects: next }),
      );
      guestSelection.clear();
      receiveProjects(next);
      if (!project && copies.length && !hasDraft())
        activate(projects.find((p) => p.id === copies[0].id));
      sync();
    } catch (e) {
      failed = true;
      message = e.message;
      paint();
    }
  }

  // The account workspace is a projection. Never send live scan credentials.
  function portable(p) {
    if (
      !p ||
      typeof p.name !== "string" ||
      typeof p.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(p.id) ||
      !p.data
    )
      throw new Error("Invalid project. Sync paused.");
    const data = normalizeProjectData({
      ...p.data,
      websiteScan: null,
      websiteReport: null,
      websiteReportV2: null,
      localEvidence: null,
      snapshots: null,
      websiteAttempt: null,
    });
    delete data.websiteScan;
    delete data.websiteReport;
    delete data.websiteAttempt;
    if (hasSensitiveUrlSuffix(data.websiteUrl)) {
      data.websiteUrl = stripQuery(data.websiteUrl);
      for (const key of Object.keys(data.checks))
        if (key.startsWith("7-")) delete data.checks[key];
    }
    return { id: p.id, name: p.name, data };
  }

  function decode(content) {
    if (content === null) return [];
    const file = JSON.parse(content);
    if (
      file?.version !== 1 ||
      !Array.isArray(file.projects) ||
      new Set(file.projects.map((p) => p.id)).size !== file.projects.length
    )
      throw new Error("Unsupported workspace. Sync paused.");
    return file.projects.map(portable);
  }

  async function fingerprint(p) {
    const bytes = new TextEncoder().encode(JSON.stringify(p));
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  }

  async function merge(local, remote, base) {
    const result = new Map(local.map((p) => [p.id, p]));
    let conflicts = 0;
    for (const incoming of remote) {
      const existing = result.get(incoming.id);
      const sameTarget =
        existing &&
        samePageTarget(existing.data.websiteUrl, incoming.data.websiteUrl);
      if (existing) {
        const a = await fingerprint(portable(existing)),
          b = await fingerprint(incoming);
        if (a === b || b === base[incoming.id]) continue;
        if (
          a !== base[incoming.id] ||
          (!sameTarget &&
            (existing.data.websiteScan || existing.data.websiteReport || existing.data.websiteAttempt)) ||
          hasSensitiveUrlSuffix(existing.data.websiteUrl)
        ) {
          const copy = {
            ...existing,
            id: uid(),
            name: existing.name + " (local copy)",
            // A live job belongs to exactly one project. On URL conflict only
            // the local copy still points to the address we actually checked.
            data: {...existing.data, websiteScan: sameTarget ? null : existing.data.websiteScan},
          };
          result.set(copy.id, copy);
          conflicts++;
        }
      }
      result.set(incoming.id, {
        ...incoming,
        updatedAt: new Date().toISOString(),
        data: {
          ...incoming.data,
          localEvidence: existing?.data.localEvidence,
          snapshots: existing?.data.snapshots,
          websiteAttempt: sameTarget ? existing.data.websiteAttempt : null,
          websiteReport: sameTarget
            ? (existing.data.websiteReport ?? null)
            : null,
          websiteScan: sameTarget ? (existing.data.websiteScan ?? null) : null,
        },
      });
    }
    return { records: [...result.values()], conflicts };
  }

  function checkPendingEdits() {
    if (expired) throw new Error("Signed out. Sign in again to sync.");
    if (dirty.size)
      throw new Error("Use Save now on unsaved projects before syncing.");
  }

  async function transfer(restore = false) {
    checkPendingEdits();
    const source = localStorage.getItem(PROJECTS_KEY);
    const local = JSON.parse(source || '{"projects":[]}').projects;
    const { content, revision } = await request("load");
    let base = JSON.parse(localStorage.getItem(hashesKey()) || "{}");
    canRestore = user.provider === "github" && content === null &&
      local.length > 0 && Object.keys(base).length > 0;
    if (canRestore && restore &&
        confirm("The private repository has no checklist file. Restore this account’s locally saved projects to GitHub?"))
      base = {};
    const remote = decode(content);
    if (Object.keys(base).some((id) => !remote.some((p) => p.id === id)))
      throw new Error(
        "Cloud projects were removed. Sync paused to avoid recreating them.",
      );
    const { records, conflicts } = await merge(local, remote, base);
    const shared = records
      .map(portable)
      .sort((a, b) => a.id.localeCompare(b.id));
    const next = JSON.stringify({ version: 1, projects: shared });
    if (exceedsLimit(next))
      throw new Error(
        "Combined projects exceed 900 KB. Local and cloud copies are unchanged. Export a backup, shorten large notes and retry.",
      );
    const fingerprints = async (records) =>
      Object.fromEntries(
        await Promise.all(
          records.map(async (p) => [p.id, await fingerprint(p)]),
        ),
      );
    const hashes = await fingerprints(shared);
    const downloaded = await fingerprints(remote);
    checkPendingEdits();
    if (localStorage.getItem(PROJECTS_KEY) !== source) {
      rerun = true;
      return;
    }
    // Apply incoming edits before the upload. A concurrent local save then
    // starts from the merged record and cannot be overwritten by the response.
    if (records.length && !sameValue(local, records)) {
      localStorage.setItem(
        PROJECTS_KEY,
        JSON.stringify({ version: 1, projects: records }),
      );
      receiveProjects(records);
      if (
        !project &&
        !local.length &&
        !$("#view form")?.matches(":focus-within") &&
        !Array.from(document.querySelectorAll("#view input")).some((el) =>
          el.type === "checkbox" ? el.checked : el.value,
        )
      )
        activate(projects[0]);
      localStorage.setItem(hashesKey(), JSON.stringify(downloaded));
    }
    if (
      !sameValue(
        shared,
        remote.sort((a, b) => a.id.localeCompare(b.id)),
      ) &&
      shared.length
    ) {
      const sending = localStorage.getItem(PROJECTS_KEY);
      await request("save", { content: next, revision });
      if (localStorage.getItem(PROJECTS_KEY) !== sending) rerun = true;
    }
    // A successful write is the baseline even when a later local edit is pending.
    canRestore = false;
    localStorage.setItem(hashesKey(), JSON.stringify(hashes));
    message = conflicts
      ? "Both edits kept. Review the local copy."
      : "Synced · " +
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
    failed = false;
  }

  function createRepository() {
    if (user?.provider === "github" && setupStatus === 424 && !syncing)
      return sync(true);
  }

  async function sync(create = false) {
    if (!user || expired) return;
    if (syncing) {
      rerun = true;
      return;
    }
    clearTimeout(timer);
    timer = null;
    syncing = true;
    message = create === true ? "Connecting repository…" : "Syncing…";
    failed = false;
    paint();
    try {
      const run = async () => {
        canRestore = false;
        if (create === true) {
          checkPendingEdits();
          await request("create-repository");
        }
        await transfer(create === "restore" || create === true);
      };
      if (navigator.locks)
        await navigator.locks.request(PROJECTS_KEY, run);
      else await run();
    } catch (e) {
      message = e.message || "Sync failed. Local changes are safe.";
      failed = true;
    } finally {
      syncing = false;
      paint();
      if (rerun) {
        rerun = false;
        saved();
      }
    }
  }

  function ready() {
    const hash = location.hash;
    if (["#connected", "#login-failed"].includes(hash))
      history.replaceState(null, "", location.pathname);
    if (loginFailed)
      message = "Account service unavailable. Guest mode is available.";
    if (hash === "#login-failed" || (hash === "#connected" && !user)) {
      message =
        "Sign-in was cancelled or failed. Check permissions and try again.";
      open();
    }
    if (!user) return;
    window.addEventListener("online", sync);
    window.addEventListener("storage", (e) => {
      if (
        e.key === "checklist-logout" &&
        e.newValue?.startsWith(user.account + ":")
      ) {
        expired = true;
        clearTimeout(timer);
        if (dirty.size || hasDraft()) {
          failed = true;
          message =
            "Signed out in another tab. Save unfinished work locally before reloading.";
          paint();
          return;
        }
        location.reload();
      }
    });
    if (hash === "#connected") open();
    sync();
  }
  return {
    session,
    fits,
    hasDraft,
    ready,
    saved,
    login,
    logout,
    open,
    close: () => dialog().close(),
    sidebar,
    sync,
    createRepository,
    copyGuest,
  };
})();
