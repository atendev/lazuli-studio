import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import { chapter } from "./chapter";
import { innerSize, scrollTo, scrollTop, settledScrollTop } from "./previewPage";
import { findOwnProcess, hasExited } from "./proc";
import {
  buildProject,
  dataDir,
  editorText,
  openProjectByPath,
  projectsDir,
  row,
  until,
} from "./support";

// Two Projects, a Document in each. Each Project gets its own window size, cursor and scroll, the app
// quits (SIGTERM runs the quit flush), and each Project is reopened on its own. A second window would
// not be one the driver follows, so the Projects open one after the other, the way documents.spec and
// forms.spec relaunch. Each Project must come back with its own Document, size, cursor and scroll,
// and reopening one must leave the other's saved state as it was.

type Rest = {
  openItem?: string;
  cursor?: number;
  scroll?: number;
  window?: { width: number; height: number };
};
type Size = { width: number; height: number };

const projects = [
  {
    name: "Restore Alpha",
    doc: "Alpha Chapter",
    other: "Alpha Aside",
    size: { width: 900, height: 700 },
  },
  {
    name: "Restore Beta",
    doc: "Beta Chapter",
    other: "Beta Aside",
    size: { width: 1000, height: 650 },
  },
] as const;
type Plan = (typeof projects)[number];

const text = chapter(10_000);
const root = (plan: Plan) => join(projectsDir(), plan.name);

/** What the first quit left in state.json for each Project, by name. */
const first = new Map<string, Rest>();
/** What the latest quit left for each Project, so a later restart can be checked against it. */
const latest = new Map<string, Rest>();

const statePath = () => join(dataDir(), "state.json");
/** state.json as the app left it. The app writes it atomically, and every read here follows an exit. */
const readState = (): { openProjects?: string[]; projects?: Record<string, Rest> } =>
  JSON.parse(readFileSync(statePath(), "utf8"));

/** The saved entry of one Project. Keys are the Project's path, so match the folder name. */
const entry = (plan: Plan): { path: string; rest: Rest } => {
  const found = Object.entries(readState().projects ?? {}).find(([path]) =>
    path.endsWith(`/${plan.name}`),
  );
  assert.ok(found, `state.json holds ${plan.name}`);
  return { path: found[0], rest: found[1] };
};

/** SIGTERM runs the quit flush, which saves the Document and the restore state, then the app exits. */
async function quit(): Promise<void> {
  const pid = findOwnProcess("lazuli-desktop", "LAZULI_DATA_DIR", dataDir());
  process.kill(pid, "SIGTERM");
  await until("the app to exit", () => hasExited(pid), 30_000);
}

/** Starts the app again with only this Project in the open list, and waits for its window. */
async function relaunch(plan: Plan, path: string): Promise<void> {
  const state = readState() as Record<string, unknown>;
  state.openProjects = [path];
  writeFileSync(statePath(), JSON.stringify(state));
  // reloadSession ends the dead session and asks tauri-driver for a new one, which starts the app
  // again on the same LAZULI_DATA_DIR. wdio.conf.ts clears that folder only before a spec file.
  await browser.reloadSession();
  await browser.waitUntil(async () => (await browser.getTitle()) === plan.name, {
    timeout: 30_000,
    timeoutMsg: `${plan.name} never reopened`,
  });
  await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 20_000 });
}

const close = (a: number, b: number, slack: number) => Math.abs(a - b) <= slack;

describe("window state comes back after a restart in the built app", () => {
  before(function () {
    // The quit goes through a Unix signal and /proc, as in documents.spec.
    if (process.platform !== "linux") this.skip();
    for (const plan of projects) {
      buildProject(root(plan), {
        [`Manuscript/${plan.doc}.md`]: text,
        [`Manuscript/${plan.other}.md`]: `${plan.other} holds one line`,
      });
    }
  });

  for (const [index, plan] of projects.entries()) {
    it(`${plan.name}: open a Document, move the cursor, scroll, resize, quit`, async function () {
      this.timeout(150_000);
      if (index === 0) {
        await openProjectByPath(root(plan), plan.name);
      } else {
        await relaunch(plan, join(projectsDir(), plan.name));
      }

      await row(plan.doc).waitForExist({ timeout: 10_000 });
      await row(plan.doc).click();
      await until(`${plan.doc} in the editor`, async () => (await editorText()).length > 0);

      // The cursor goes where a page-down takes it, one key per call because WebKitWebDriver drops
      // the second of two identical keys sent together.
      await $('[aria-label="Document text"]').click();
      await browser.keys(["Control", "Home"]);
      for (let page = 0; page < 3; page++) await browser.keys(["PageDown"]);
      // The page-downs scroll in CodeMirror's next measure, so wait for them to finish, scroll on,
      // and wait again: the saved offset is then the one the editor holds.
      const paged = (await browser.executeAsync(settledScrollTop, 3)) as number;
      await browser.execute(scrollTo, paged + 300);
      const scrolled = (await browser.executeAsync(settledScrollTop, 3)) as number;
      assert.ok(scrolled > 300, `the editor scrolled (${scrolled})`);

      await browser.setWindowSize(plan.size.width, plan.size.height);
      await until("the window to take its size", async () => {
        const now = (await browser.execute(innerSize)) as Size;
        return close(now.width, plan.size.width, 40);
      });
      const inner = (await browser.execute(innerSize)) as Size;

      await quit();
      const saved = entry(plan).rest;
      first.set(plan.name, saved);
      latest.set(plan.name, saved);
      assert.ok(saved.openItem, "the open Document is saved");
      assert.ok((saved.cursor ?? 0) > 0, `the cursor is saved (${saved.cursor})`);
      assert.ok((saved.cursor ?? 0) < text.length, "the cursor is inside the text");
      assert.ok((saved.scroll ?? 0) > 300, `the scroll is saved (${saved.scroll})`);
      assert.ok(saved.window, "the window size is saved");
      assert.ok(
        close(saved.window.width, inner.width, 4),
        "the saved width is the one the writer set",
      );
      assert.notEqual(saved.window.width, 1100, "the saved size is not the default one");
    });
  }

  for (const plan of projects) {
    const other = projects.find((candidate) => candidate !== plan) as Plan;
    it(`${plan.name}: comes back with its Document, cursor, scroll and size`, async function () {
      this.timeout(150_000);
      const before = first.get(plan.name) as Rest;
      const otherBefore = latest.get(other.name) as Rest;
      const { path } = entry(plan);
      await relaunch(plan, path);

      await until(`${plan.doc} selected again`, async () => {
        return (await row(plan.doc).getAttribute("aria-selected")) === "true";
      });
      assert.equal(await row(plan.other).getAttribute("aria-selected"), "false");
      await until(`${plan.doc} in the editor`, async () => (await editorText()).length > 0);

      // CodeMirror lays a long Document out from estimated line heights until a line is drawn, so the
      // restored offset can sit a little off the one saved. A quarter off or 300 px is far inside
      // "same place" and well away from the top, which is where an unrestored editor would be.
      const saved = before.scroll ?? 0;
      const slack = Math.max(300, saved * 0.25);
      await until(`the scroll back near ${Math.round(saved)}`, async () =>
        close(await browser.execute(scrollTop), saved, slack),
      );

      const inner = (await browser.execute(innerSize)) as Size;
      assert.ok(
        close(inner.width, before.window?.width ?? 0, 4),
        `the window is ${inner.width} wide, saved ${before.window?.width}`,
      );

      await quit();
      const after = entry(plan).rest;
      latest.set(plan.name, after);
      assert.equal(after.openItem, before.openItem, "the same Document is open");
      assert.equal(after.cursor, before.cursor, "the cursor is where it was");
      assert.ok(
        close(after.scroll ?? 0, saved, slack),
        `the scroll is ${after.scroll}, was ${saved}`,
      );
      assert.deepEqual(after.window, before.window, "the window kept its size");
      // This Project's restart left the other Project's saved state alone.
      assert.deepEqual(entry(other).rest, otherBefore, `${other.name} was not touched`);
    });
  }
});
