import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import {
  addDocument,
  editorText,
  emitEvent,
  exists,
  projectsDir,
  read,
  row,
  typeIntoEditor,
  until,
} from "./support";

const name = "Outside Check";
const project = () => join(projectsDir(), name);
const manuscript = (file: string) => join(project(), "Manuscript", file);

const dialog = () => $('[role="dialog"]');
const missingPane = () => $('[data-empty="missing"]');

/** The Binder's id for a file name, read from binder.json so a snapshot folder can be found. */
function itemId(file: string): string {
  const find = (node: unknown): string | null => {
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = find(child);
        if (found) return found;
      }
    } else if (node && typeof node === "object") {
      const entry = node as { id?: unknown; name?: unknown };
      if (entry.name === file && typeof entry.id === "string") return entry.id;
      for (const child of Object.values(entry)) {
        const found = find(child);
        if (found) return found;
      }
    }
    return null;
  };
  const id = find(JSON.parse(read(join(project(), ".lazuli", "binder.json"))));
  if (!id) throw new Error(`${file} is not in binder.json`);
  return id;
}

const snapshotDir = (file: string) => join(project(), ".lazuli", "snapshots", itemId(file));

/** The text of every snapshot of a Document, oldest name first. */
function snapshotTexts(file: string): string[] {
  const dir = snapshotDir(file);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((entry) => entry.endsWith(".md"))
    .sort()
    .map((entry) => read(join(dir, entry)));
}

/** The reasons `snapshots.json` lists for a Document's snapshots. */
function snapshotReasons(file: string): string[] {
  const list = join(snapshotDir(file), "snapshots.json");
  if (!existsSync(list)) return [];
  return (JSON.parse(read(list)) as { reason: string }[]).map((entry) => entry.reason);
}

/** Adds a Document, opens it and waits until the editor shows it empty, ready to type in. */
async function openNew(title: string): Promise<void> {
  await addDocument(title);
  await until(`${title}.md on disk`, () => exists(manuscript(`${title}.md`)));
  await row(title).click();
  await $('[aria-label="Document text"]').waitForExist({ timeout: 10_000 });
  await until(`${title} in the editor`, async () => (await editorText()) === "");
}

/**
 * Puts text into the editor and returns at once, so the caller can write the outside edit before
 * the 1 s auto-save runs. typeIntoEditor waits for the editor to settle and would spend that time.
 */
async function typeAndReturn(text: string): Promise<void> {
  await $('[aria-label="Document text"]').click();
  const inserted = await browser.execute((value: string) => {
    document.querySelector<HTMLElement>('[aria-label="Document text"]')?.focus();
    return document.execCommand("insertText", false, value);
  }, text);
  if (!inserted) throw new Error("the editor refused the inserted text");
}

const mine = "Mine alone";
const theirs = "Theirs alone";

/**
 * Makes an overlapping edit: the editor holds typed text that is not saved yet, and the file on disk
 * gets different text at the same place. The editor saves against the old base, finds the overlap and
 * opens the dialog. Either order of the save and the watcher ends the same way, as long as the outside
 * write lands before the 1 s auto-save, so it follows the typing with no other call in between.
 */
async function overlap(title: string): Promise<void> {
  await openNew(title);
  await typeAndReturn(mine);
  writeFileSync(manuscript(`${title}.md`), theirs);
  await dialog().waitForExist({
    timeout: 20_000,
    timeoutMsg:
      "the File changed outside Lazuli dialog never opened; if the editor shows the outside text, the 1 s auto-save beat the outside write",
  });
  assert.equal(await dialog().$("h3").getText(), "File changed outside Lazuli");
  await dialog().$("button=Keep mine").waitForExist({ timeout: 5_000 });
  await dialog().$("button=Use the outside version").waitForExist({ timeout: 5_000 });
  // The dialog is a question, so nothing is decided on disk until a button is pressed.
  assert.equal(read(manuscript(`${title}.md`)), theirs, "the file keeps the outside text");
  assert.deepEqual(snapshotTexts(`${title}.md`), [], "no snapshot before a choice");
}

// Titles here avoid doubled letters: renameRow types them with browser.keys, and WebKitWebDriver drops
// the second press of a doubled letter.
// One Project, one app session, the four outside-change checks in order.
describe("outside changes in the built app", () => {
  before(async () => {
    mkdirSync(projectsDir(), { recursive: true });
    await $("button=New project…").waitForExist({ timeout: 30_000 });
    await emitEvent("new-project-requested", { parentDir: projectsDir() });
    const create = $('[role="dialog"]');
    await create.waitForExist({ timeout: 10_000 });
    await create.$('//label[.//span[normalize-space()="Name"]]//input').click();
    await browser.keys(name);
    await create.$("button=Create").click();
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 10_000 });
    // The New project dialog shares the dialog role with the one under test, so it must be gone first.
    await until("the New project dialog to close", async () => !(await dialog().isExisting()));
  });

  it("an edit in another editor reloads in the open Document with no dialog", async () => {
    await openNew("Reload");
    writeFileSync(manuscript("Reload.md"), "Typed elsewhere");
    await until("the editor to show the outside text", async () =>
      (await editorText()).includes("Typed elsewhere"),
    );
    assert.ok(!(await dialog().isExisting()), "no dialog for a plain outside edit");
    assert.equal(read(manuscript("Reload.md")), "Typed elsewhere", "the file is left as written");
    assert.deepEqual(snapshotTexts("Reload.md"), [], "a plain reload keeps no snapshot");
  });

  it("an overlapping edit and Keep mine leaves my text on disk and the outside text in a snapshot", async () => {
    await overlap("Kept");
    await dialog().$("button=Keep mine").click();
    await until("the dialog to close", async () => !(await dialog().isExisting()));
    await until("my text on disk", () => read(manuscript("Kept.md")) === mine);
    await until("the outside text in a snapshot", () => snapshotTexts("Kept.md").length === 1);
    assert.deepEqual(snapshotTexts("Kept.md"), [theirs]);
    assert.deepEqual(snapshotReasons("Kept.md"), ["outside-conflict"]);
    assert.equal(await editorText(), mine);
  });

  it("an overlapping edit and Use the outside version keeps the outside text and snapshots mine", async () => {
    await overlap("Outside");
    await dialog().$("button=Use the outside version").click();
    await until("the dialog to close", async () => !(await dialog().isExisting()));
    await until("the outside text in the editor", async () => (await editorText()) === theirs);
    await until("my text in a snapshot", () => snapshotTexts("Outside.md").length === 1);
    assert.deepEqual(snapshotTexts("Outside.md"), [mine]);
    assert.deepEqual(snapshotReasons("Outside.md"), ["outside-conflict"]);
    assert.equal(read(manuscript("Outside.md")), theirs, "the file is left as the outside edit");
  });

  it("deleting the open file shows the missing Document and Recreate file writes the text back", async () => {
    const text = "Words that were saved";
    await openNew("Gone");
    await typeIntoEditor(text);
    await until("the saved text", () => read(manuscript("Gone.md")) === text);

    rmSync(manuscript("Gone.md"));
    await missingPane().waitForExist({
      timeout: 20_000,
      timeoutMsg: "the missing Document state never showed",
    });
    assert.match(await missingPane().getText(), /Gone\.md is missing/);
    assert.ok(!exists(manuscript("Gone.md")), "nothing recreates the file by itself");

    await missingPane().$("button=Recreate file").click();
    await until("the recreated file", () => exists(manuscript("Gone.md")));
    assert.equal(read(manuscript("Gone.md")), text);
    await until("the missing state to go", async () => !(await missingPane().isExisting()));
    await until("the text in the editor", async () => (await editorText()) === text);
  });
});
