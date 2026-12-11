import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import { findOwnProcess, hasExited } from "./proc";
import {
  type DialogCall,
  type DialogView,
  dialogView,
  insertAtCursor,
  saveDialogCalls,
  saveStatus,
  stubSaveDialog,
} from "./savefailedPage";
import {
  addDocument,
  editorText,
  emitEvent,
  exists,
  projectsDir,
  read,
  row,
  smokeDir,
  typeIntoEditor,
  until,
} from "./support";

const name = "Save Failed Check";
const project = () => join(projectsDir(), name);
const manuscriptDir = () => join(project(), "Manuscript");
const manuscript = (file: string) => join(manuscriptDir(), file);
const copyPath = () => join(smokeDir(), "copies", "Locked copy.md");
const dataDir = (): string => {
  const dir = process.env.LAZULI_DATA_DIR;
  if (!dir) throw new Error("LAZULI_DATA_DIR is not set; run the suite through wdio.conf.ts");
  return dir;
};

// Titles avoid doubled letters: renameRow types them with browser.keys, and WebKitWebDriver drops the
// second press of a doubled letter.
const saved = "Saved before the folder was locked";
const more = " and typed after it";
const full = saved + more;

const dialog = () => $('[role="dialog"]');
const view = (): Promise<DialogView | null> => browser.execute(dialogView);

/** Waits for the dialog to show and returns what it says. The title is the dialog's own, not New project's. */
async function waitForSaveFailed(): Promise<DialogView> {
  await until("the Save failed dialog", async () => (await view())?.title === "Save failed");
  const shown = await view();
  if (!shown) throw new Error("the Save failed dialog closed again");
  return shown;
}

// What `lock` changed, so `unlock` can put it back and the run's folder can be removed.
let locked: string[] = [];

/** The folders a save or a snapshot of the open Document writes into, deepest first. */
function lockTargets(): string[] {
  const lazuli = join(project(), ".lazuli");
  const snapshots = join(lazuli, "snapshots");
  const targets: string[] = [];
  if (existsSync(snapshots)) {
    for (const entry of readdirSync(snapshots, { withFileTypes: true })) {
      if (entry.isDirectory()) targets.push(join(snapshots, entry.name));
    }
    targets.push(snapshots);
  }
  targets.push(lazuli, manuscriptDir());
  return targets;
}

/** Makes the Document's folder and the Project's own `.lazuli` folder read-only, as a read-only disk would. */
function lock(): void {
  locked = lockTargets();
  for (const dir of locked) chmodSync(dir, 0o555);
}

/** Puts the folders back. Safe to call twice, and when nothing was locked. */
function unlock(): void {
  for (const dir of [...locked].reverse()) {
    if (existsSync(dir)) chmodSync(dir, 0o755);
  }
  locked = [];
}

/**
 * Proves that folder permissions stop this process before the app starts. A process that ignores
 * them (root, or one with CAP_DAC_OVERRIDE) cannot make a folder read-only, so the check would pass
 * for the wrong reason. CI runs as a normal user; this fails loudly instead of skipping.
 */
function requireEnforcedPermissions(): void {
  const probe = mkdtempSync(join(smokeDir(), "perm-probe-"));
  chmodSync(probe, 0o555);
  try {
    writeFileSync(join(probe, "x"), "x");
  } catch {
    return;
  } finally {
    chmodSync(probe, 0o755);
    rmSync(probe, { recursive: true, force: true });
  }
  throw new Error(
    "this process can write into a read-only folder (running as root?), so the Save failed check cannot lock the Project; run the smoke suite as a normal user",
  );
}

/** Every file in the app-data `rescue/` folder, with its text. */
function rescued(): { file: string; text: string }[] {
  const root = join(dataDir(), "rescue");
  if (!existsSync(root)) return [];
  const found: { file: string; text: string }[] = [];
  for (const folder of readdirSync(root)) {
    const dir = join(root, folder);
    if (!statSync(dir).isDirectory()) continue;
    for (const file of readdirSync(dir))
      found.push({ file: join(dir, file), text: read(join(dir, file)) });
  }
  return found;
}

/** Every snapshot file the Project itself holds, as text. */
function projectSnapshots(): string[] {
  const root = join(project(), ".lazuli", "snapshots");
  if (!existsSync(root)) return [];
  const texts: string[] = [];
  for (const id of readdirSync(root)) {
    const dir = join(root, id);
    if (!statSync(dir).isDirectory()) continue;
    for (const file of readdirSync(dir))
      if (file.endsWith(".md")) texts.push(read(join(dir, file)));
  }
  return texts;
}

// One Project, one app session, four checks in order. The last one ends the app.
describe("a failed save in the built app", () => {
  before(async () => {
    requireEnforcedPermissions();
    mkdirSync(projectsDir(), { recursive: true });
    await $("button=New project…").waitForExist({ timeout: 30_000 });
    await emitEvent("new-project-requested", { parentDir: projectsDir() });
    const create = dialog();
    await create.waitForExist({ timeout: 10_000 });
    await create.$('//label[.//span[normalize-space()="Name"]]//input').click();
    await browser.keys(name);
    await create.$("button=Create").click();
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 10_000 });
    // The New project dialog shares the dialog role with the one under test, so it must be gone first.
    await until("the New project dialog to close", async () => !(await dialog().isExisting()));

    await addDocument("Locked");
    await until("Locked.md on disk", () => exists(manuscript("Locked.md")));
    await row("Locked").click();
    await $('[aria-label="Document text"]').waitForExist({ timeout: 10_000 });
    await until("Locked in the editor", async () => (await editorText()) === "");
    await typeIntoEditor(saved);
    await until(
      "the first text on disk",
      () => exists(manuscript("Locked.md")) && read(manuscript("Locked.md")) === saved,
    );
    await until(
      "the status bar to say Saved",
      async () => (await browser.execute(saveStatus)) === "Saved",
    );
  });

  // The temp folder cannot be removed while a folder in it is read-only.
  after(() => {
    unlock();
  });

  it("locking the Project folder makes the next save show Save failed and keeps the text", async () => {
    lock();
    // A click then End puts the cursor after the saved text; the text goes in as one input.
    await $('[aria-label="Document text"]').click();
    await browser.keys(["Control", "End"]);
    const inserted = await browser.execute(insertAtCursor, more);
    assert.ok(inserted, "the editor refused the inserted text");

    const shown = await waitForSaveFailed();
    assert.match(shown.text, /Locked/, "the dialog names the Document");
    assert.ok(shown.buttons.includes("Retry"), `Retry is offered: ${shown.buttons.join(" | ")}`);
    assert.ok(
      shown.buttons.some((label) => label.startsWith("Save a copy")),
      `Save a copy is offered: ${shown.buttons.join(" | ")}`,
    );
    assert.ok(
      !shown.buttons.includes("Close anyway"),
      "Close anyway is offered only when a close or quit stopped",
    );
    assert.equal(await browser.execute(saveStatus), "Not saved");
    assert.equal(await editorText(), full, "the typed text is still in the editor");
    assert.equal(
      read(manuscript("Locked.md")),
      saved,
      "the file keeps the text from before the lock",
    );
  });

  it("Retry on a locked folder says so and changes nothing on disk", async () => {
    await dialog().$("button=Retry").click();
    await until("the Retry failure message", async () => ((await view())?.alerts.length ?? 0) > 0);
    const shown = await view();
    assert.match(shown?.alerts[0] ?? "", /Still can.t save/);
    assert.equal(shown?.title, "Save failed");
    assert.equal(read(manuscript("Locked.md")), saved);
    assert.equal(await editorText(), full);
  });

  it("Save a copy writes the text into another folder while the Project stays locked", async () => {
    // The native save dialog cannot be answered over WebDriver, so a stub answers that one command with
    // a path. Pressing the button, the `save_copy` command and the write all run for real.
    const failure = await browser.execute(stubSaveDialog, copyPath());
    assert.equal(failure, "", "installing the dialog stub");
    mkdirSync(join(smokeDir(), "copies"), { recursive: true });
    assert.ok(!exists(copyPath()));

    await dialog().$("button*=Save a copy").click();
    await until("the copy on disk", () => exists(copyPath()));
    assert.equal(read(copyPath()), full, "the copy holds the typed text");
    await until("the dialog to name the copy", async () =>
      ((await view())?.text ?? "").includes(copyPath()),
    );

    const calls: DialogCall[] = await browser.execute(saveDialogCalls);
    assert.equal(calls.length, 1, "the Save a copy button asked the dialog once");
    assert.match(
      JSON.stringify(calls[0]?.args),
      /Locked/,
      "the dialog starts from the Document's name",
    );
    // The Project is untouched: the file still has the old text and nothing was written beside it.
    assert.equal(read(manuscript("Locked.md")), saved);
    assert.deepEqual(
      readdirSync(manuscriptDir()).filter((entry) => entry !== "Locked.md"),
      [],
      "no stray file in the locked folder",
    );
  });

  it("Close anyway after a stopped quit leaves a snapshot in the app-data rescue folder, then closes", async function () {
    if (process.platform !== "linux") this.skip();
    // Keep editing shuts the dialog; the quit below opens it again with Close anyway.
    await dialog().$("button*=Keep").click();
    await until("the dialog to close", async () => (await view()) === null);
    assert.equal(await browser.execute(saveStatus), "Not saved");

    const pid = findOwnProcess("lazuli-desktop", "LAZULI_DATA_DIR", dataDir());
    // SIGTERM makes the shell ask the window to flush. The save fails, so the quit stops, the app stays
    // up and the dialog comes back with Close anyway.
    process.kill(pid, "SIGTERM");
    await until(
      "Close anyway",
      async () => (await view())?.buttons.includes("Close anyway") ?? false,
    );
    const stopped = await view();
    assert.equal(stopped?.title, "Save failed");
    assert.ok(!hasExited(pid), "a failed flush leaves the app running");
    assert.deepEqual(rescued(), [], "nothing is in the rescue folder before Close anyway");
    assert.equal(read(manuscript("Locked.md")), saved);

    await dialog().$("button=Close anyway").click();
    // The window closes with the app, so from here on only the disk and the process table can be read.
    await until("the rescue snapshot", () => rescued().length > 0);
    await until("the app to exit", () => hasExited(pid), 30_000);
    const found = rescued();
    assert.equal(found.length, 1, `one rescue file: ${found.map((f) => f.file).join(", ")}`);
    assert.equal(found[0]?.text, full, "the rescue snapshot holds the typed text");
    assert.match(found[0]?.file ?? "", /rescue/);
    assert.ok(
      !projectSnapshots().includes(full),
      "the locked Project cannot hold the snapshot, so it must not be in there",
    );
    assert.equal(read(manuscript("Locked.md")), saved, "the file in the Project is unchanged");
  });
});
