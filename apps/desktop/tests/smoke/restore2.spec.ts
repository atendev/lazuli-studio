import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import { chapter } from "./chapter";
import { innerSize, scrollTo, scrollTop, settledScrollTop } from "./previewPage";
import { findOwnProcess, hasExited } from "./proc";
import {
  buildProject,
  dataDir,
  editorText,
  invokeCommand,
  openProjectByPath,
  projectsDir,
  row,
  until,
} from "./support";

// Two Project windows open together, then a quit and a relaunch that brings both back. restore.spec
// relaunches the Projects one at a time because nothing had shown that the driver can follow a second
// window. This spec asks the driver: it opens the second Project in a window of its own, reads
// `getWindowHandles`, and tells the windows apart by their titles. If the driver does not list the
// second window, or cannot switch to it, the spec skips and prints why, so the run says plainly that
// this check did not happen (the two-window restore is then a row in the release checklist, ticket
// 030). It never pretends the second window was checked.

type Rest = {
  openItem?: string;
  cursor?: number;
  scroll?: number;
  window?: { width: number; height: number };
};
type Size = { width: number; height: number };

// The two Projects differ in every saved field the check reads: the Document, how far the cursor and
// the scroll went, and the window size. The Documents hold the same text, so a cursor or scroll that
// leaks from one window to the other shows as the wrong number.
const projects = [
  {
    name: "Twin Alpha",
    doc: "Alpha Chapter",
    other: "Alpha Aside",
    pages: 3,
    extra: 300,
    size: { width: 900, height: 700 },
  },
  {
    name: "Twin Beta",
    doc: "Beta Chapter",
    other: "Beta Aside",
    pages: 5,
    extra: 900,
    size: { width: 1000, height: 650 },
  },
] as const;
type Plan = (typeof projects)[number];

const text = chapter(10_000);
const root = (plan: Plan) => join(projectsDir(), plan.name);

/** What the first quit left in state.json for each Project, by name. */
const first = new Map<string, Rest>();
/** The window handle of each Project in the session that is running, by name. */
let handles = new Map<string, string>();
/** Set when the driver cannot follow the second window. Every later test then skips. */
let blocked: string | undefined;

const statePath = () => join(dataDir(), "state.json");
const readState = (): { openProjects?: string[]; projects?: Record<string, Rest> } =>
  JSON.parse(readFileSync(statePath(), "utf8"));

/** The saved entry of one Project. Keys are the Project's path, so match the folder name. */
const entry = (plan: Plan): Rest => {
  const found = Object.entries(readState().projects ?? {}).find(([path]) =>
    path.endsWith(`/${plan.name}`),
  );
  assert.ok(found, `state.json holds ${plan.name}`);
  return found[1];
};

/** SIGTERM runs the quit flush for every window, then the app exits. */
async function quit(): Promise<void> {
  const pid = findOwnProcess("lazuli-desktop", "LAZULI_DATA_DIR", dataDir());
  process.kill(pid, "SIGTERM");
  await until("the app to exit", () => hasExited(pid), 30_000);
}

const close = (a: number, b: number, slack: number) => Math.abs(a - b) <= slack;

/**
 * Finds each Project's window among the driver's handles by switching to every handle and reading
 * its title. Returns the reason the driver cannot do this, or `undefined` once both Projects have a
 * handle. The second window needs a moment to be built, so the handles are read until both titles show.
 */
async function findWindows(): Promise<string | undefined> {
  const wanted: string[] = projects.map((plan) => plan.name);
  let seen: string[] = [];
  let failure: string | undefined;
  const found = new Map<string, string>();
  const scan = async (): Promise<boolean> => {
    found.clear();
    const all = await browser.getWindowHandles();
    seen = [];
    for (const handle of all) {
      try {
        await browser.switchToWindow(handle);
        const title = await browser.getTitle();
        seen.push(title);
        if (wanted.includes(title)) found.set(title, handle);
      } catch (error) {
        failure = `switchToWindow failed: ${String(error)}`;
        return false;
      }
    }
    return found.size === wanted.length;
  };
  try {
    await browser.waitUntil(scan, { timeout: 20_000, interval: 500 });
  } catch {
    return failure ?? `the driver lists the windows titled [${seen.join(", ")}], not both Projects`;
  }
  handles = found;
  return undefined;
}

/** Switches the driver to a Project's window. */
async function focusWindow(plan: Plan): Promise<void> {
  const handle = handles.get(plan.name);
  assert.ok(handle, `a handle for ${plan.name}`);
  await browser.switchToWindow(handle);
  assert.equal(await browser.getTitle(), plan.name, "the driver is in the window it asked for");
}

/** Opens the Document, takes the cursor and scroll somewhere of this Project's own, sets the size. */
async function arrange(plan: Plan): Promise<void> {
  await focusWindow(plan);
  await row(plan.doc).waitForExist({ timeout: 10_000 });
  await row(plan.doc).click();
  await until(`${plan.doc} in the editor`, async () => (await editorText()).length > 0);

  // One key per call: WebKitWebDriver drops the second of two identical keys sent together.
  await $('[aria-label="Document text"]').click();
  await browser.keys(["Control", "Home"]);
  for (let page = 0; page < plan.pages; page++) await browser.keys(["PageDown"]);
  const paged = (await browser.executeAsync(settledScrollTop, 3)) as number;
  await browser.execute(scrollTo, paged + plan.extra);
  const scrolled = (await browser.executeAsync(settledScrollTop, 3)) as number;
  assert.ok(scrolled > 300, `${plan.name}: the editor scrolled (${scrolled})`);

  await browser.setWindowSize(plan.size.width, plan.size.height);
  await until(`${plan.name} to take its size`, async () => {
    const now = (await browser.execute(innerSize)) as Size;
    return close(now.width, plan.size.width, 40);
  });
}

describe("two Project windows come back together after a restart in the built app", () => {
  before(function () {
    if (process.platform !== "linux") this.skip();
    for (const plan of projects) {
      buildProject(root(plan), {
        [`Manuscript/${plan.doc}.md`]: text,
        [`Manuscript/${plan.other}.md`]: `${plan.other} holds one line`,
      });
    }
  });

  beforeEach(function () {
    if (blocked) this.skip();
  });

  it("opens the second Project in a window of its own and the driver follows it", async function () {
    this.timeout(150_000);
    const [alpha, beta] = projects;
    await openProjectByPath(root(alpha), alpha.name);
    // Called from the window that holds Alpha, so the shell builds a new window for Beta.
    const opened = (await invokeCommand("project_open", { path: root(beta) })) as { kind: string };
    assert.equal(opened.kind, "openedInNewWindow", "Beta opens in a window of its own");

    const reason = await findWindows();
    if (reason) {
      blocked = reason;
      console.log(
        `TWO-WINDOW PROBE: the driver cannot follow the second Project window (${reason}). ` +
          "The two-window restore stays a release checklist row (ticket 030).",
      );
      this.skip();
    }
    console.log(`TWO-WINDOW PROBE: the driver follows both windows (${[...handles.keys()]}).`);
    assert.equal((await browser.getWindowHandles()).length, 2, "exactly two windows are open");
  });

  it("each window takes its own Document, cursor, scroll and size", async function () {
    this.timeout(180_000);
    for (const plan of projects) await arrange(plan);

    // The second window's setup must not have moved the first one's state.
    const [alpha] = projects;
    await focusWindow(alpha);
    const inner = (await browser.execute(innerSize)) as Size;
    assert.ok(close(inner.width, alpha.size.width, 40), `Alpha is ${inner.width} wide`);

    await quit();
    const open = readState().openProjects ?? [];
    assert.equal(open.length, 2, `both Projects stay in the open list (${open.length})`);
    const saved = projects.map((plan) => ({ plan, rest: entry(plan) }));
    for (const { plan, rest } of saved) {
      first.set(plan.name, rest);
      assert.ok(rest.openItem, `${plan.name}: the open Document is saved`);
      assert.ok((rest.cursor ?? 0) > 0, `${plan.name}: the cursor is saved (${rest.cursor})`);
      assert.ok((rest.cursor ?? 0) < text.length, `${plan.name}: the cursor is inside the text`);
      assert.ok((rest.scroll ?? 0) > 300, `${plan.name}: the scroll is saved (${rest.scroll})`);
      assert.ok(rest.window, `${plan.name}: the window size is saved`);
      assert.notEqual(rest.window.width, 1100, `${plan.name}: not the default size`);
    }
    const [a, b] = saved as [(typeof saved)[number], (typeof saved)[number]];
    assert.notEqual(a.rest.openItem, b.rest.openItem, "each Project saved its own Document");
    assert.notEqual(a.rest.cursor, b.rest.cursor, "each window saved its own cursor");
    assert.notEqual(a.rest.scroll, b.rest.scroll, "each window saved its own scroll");
    assert.notEqual(a.rest.window?.width, b.rest.window?.width, "each window saved its own width");
  });

  it("both windows come back with their own Document, cursor, scroll and size", async function () {
    this.timeout(180_000);
    // reloadSession ends the dead session and asks tauri-driver for a new one, which starts the app
    // again on the same LAZULI_DATA_DIR. The open list in state.json holds both Projects, so the
    // shell opens both windows by itself. wdio.conf.ts clears that folder only before a spec file.
    await browser.reloadSession();
    const reason = await findWindows();
    assert.equal(reason, undefined, `both windows reopened (${reason})`);

    for (const plan of projects) {
      const before = first.get(plan.name) as Rest;
      await focusWindow(plan);
      await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 20_000 });
      await until(`${plan.doc} selected again`, async () => {
        return (await row(plan.doc).getAttribute("aria-selected")) === "true";
      });
      assert.equal(await row(plan.other).getAttribute("aria-selected"), "false");
      await until(`${plan.doc} in the editor`, async () => (await editorText()).length > 0);

      // CodeMirror lays a long Document out from estimated line heights until a line is drawn, so
      // the restored offset can sit a little off the one saved. A quarter or 300 px is far inside
      // "same place" and well away from the top, where an unrestored editor would be.
      const saved = before.scroll ?? 0;
      const slack = Math.max(300, saved * 0.25);
      await until(`${plan.name}: the scroll back near ${Math.round(saved)}`, async () =>
        close(await browser.execute(scrollTop), saved, slack),
      );
      const inner = (await browser.execute(innerSize)) as Size;
      assert.ok(
        close(inner.width, before.window?.width ?? 0, 4),
        `${plan.name}: the window is ${inner.width} wide, saved ${before.window?.width}`,
      );
    }

    await quit();
    for (const plan of projects) {
      const before = first.get(plan.name) as Rest;
      const after = entry(plan);
      const slack = Math.max(300, (before.scroll ?? 0) * 0.25);
      assert.equal(after.openItem, before.openItem, `${plan.name}: the same Document is open`);
      assert.equal(after.cursor, before.cursor, `${plan.name}: the cursor is where it was`);
      assert.ok(
        close(after.scroll ?? 0, before.scroll ?? 0, slack),
        `${plan.name}: the scroll is ${after.scroll}, was ${before.scroll}`,
      );
      assert.deepEqual(after.window, before.window, `${plan.name}: the window kept its size`);
    }
  });
});
