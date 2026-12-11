import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import { findOwnProcess, hasExited } from "./proc";
import {
  addDocument,
  editorText,
  emitEvent,
  exists,
  projectsDir,
  row,
  typeIntoEditor,
  until,
} from "./support";

const name = "Editor Check";
const manuscript = (file: string) => join(projectsDir(), name, "Manuscript", file);
const bytes = (path: string): Buffer => readFileSync(path);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

// A sentence with a non-ASCII letter and no Markdown marks, so the live preview hides nothing and the
// editor's text equals what lands on disk.
const sentence = "The quiet lake held the café lights until morning";
const dirtySentence = "Typed just before the signal";

// Opens a Document the way a writer does and waits until the editor shows it.
async function open(title: string, expected: string): Promise<void> {
  await row(title).click();
  await until(`${title} in the editor`, async () => (await editorText()) === expected);
}

// One Project, one app session, three checks in order. The SIGTERM check is last because it ends
// the app.
describe("the editor in the built app", () => {
  before(async () => {
    mkdirSync(projectsDir(), { recursive: true });
    await $("button=New project…").waitForExist({ timeout: 30_000 });
    await emitEvent("new-project-requested", { parentDir: projectsDir() });
    const dialog = $('[role="dialog"]');
    await dialog.waitForExist({ timeout: 10_000 });
    await dialog.$('//label[.//span[normalize-space()="Name"]]//input').click();
    await browser.keys(name);
    await dialog.$("button=Create").click();
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 10_000 });
    await addDocument("Sentence");
    await addDocument("Idle");
    await until(
      "both files",
      () => exists(manuscript("Sentence.md")) && exists(manuscript("Idle.md")),
    );
  });

  it("a typed sentence reaches the file byte for byte", async () => {
    await open("Sentence", "");
    assert.equal(bytes(manuscript("Sentence.md")).length, 0, "a new Document is an empty file");
    await typeIntoEditor(sentence);
    await until("the saved text", () => bytes(manuscript("Sentence.md")).length > 0);
    const expected = Buffer.from(sentence, "utf8");
    assert.deepEqual(bytes(manuscript("Sentence.md")), expected);
    // Nothing else may touch the file afterwards: no second write, no added newline or frontmatter.
    await pause(2_500);
    assert.deepEqual(bytes(manuscript("Sentence.md")), expected);
  });

  it("opening and closing without an edit leaves the modified time alone", async () => {
    // Put both files an hour in the past, so a stray write cannot hide behind a same-second clock.
    const past = new Date(Date.now() - 3_600_000);
    const before = new Map<string, { mtime: number; data: Buffer }>();
    for (const file of ["Sentence.md", "Idle.md"]) {
      utimesSync(manuscript(file), past, past);
      before.set(file, {
        mtime: statSync(manuscript(file)).mtimeMs,
        data: bytes(manuscript(file)),
      });
    }
    // Open each one, then leave it for the other. Leaving is the save point the editor uses.
    await open("Idle", "");
    await open("Sentence", sentence);
    await open("Idle", "");
    // Longer than the 1 s debounce, so a save the editor wanted would have landed.
    await pause(2_500);
    for (const [file, saved] of before) {
      assert.equal(statSync(manuscript(file)).mtimeMs, saved.mtime, `${file} modified time`);
      assert.deepEqual(bytes(manuscript(file)), saved.data, `${file} bytes`);
    }
  });

  it("SIGTERM with unsaved text flushes the save, then exits", async function () {
    if (process.platform !== "linux") this.skip();
    // Idle is open. Find the app before typing: the lookup must not eat into the 1 s debounce.
    await $('[aria-label="Document text"]').click();
    const dataDir = process.env.LAZULI_DATA_DIR;
    if (!dataDir) throw new Error("LAZULI_DATA_DIR is not set; run the suite through wdio.conf.ts");
    const pid = findOwnProcess("lazuli-desktop", "LAZULI_DATA_DIR", dataDir);
    const inserted = await browser.execute((value: string) => {
      document.querySelector<HTMLElement>('[aria-label="Document text"]')?.focus();
      return document.execCommand("insertText", false, value);
    }, dirtySentence);
    assert.ok(inserted, "the editor refused the inserted text");
    // The signal goes out at once, so the text is still unsaved. The check below proves it.
    assert.equal(
      bytes(manuscript("Idle.md")).length,
      0,
      "the save beat the signal; the check proves nothing",
    );
    process.kill(pid, "SIGTERM");

    // The flush runs first and the exit follows it. The webview and the driver die with the app, so
    // from here on only the disk and the process table can be read.
    await until("the app to exit", () => hasExited(pid), 30_000);
    assert.deepEqual(bytes(manuscript("Idle.md")), Buffer.from(dirtySentence, "utf8"));
  });
});
