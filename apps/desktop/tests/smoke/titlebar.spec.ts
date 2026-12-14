import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import { findOwnProcess, hasExited } from "./proc";
import { addDocument, emitEvent, exists, projectsDir, row, until } from "./support";

const name = "Title Bar Check";
const file = () => join(projectsDir(), name, "Manuscript", "Draft.md");
const text = "Typed just before the close button";

// The close button is Lazuli's own, so this proves it has the permission to close the window and
// that closing this way saves first, as File > Close Window does.
describe("the title bar in the built app", () => {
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
    await addDocument("Draft");
    await until("the file", () => exists(file()));
    await row("Draft").click();
    await $('[aria-label="Document text"]').waitForExist({ timeout: 10_000 });
  });

  it("closing with a dirty Document saves it, then the app exits", async function () {
    if (process.platform !== "linux") this.skip();
    await $('[aria-label="Document text"]').click();
    const dataDir = process.env.LAZULI_DATA_DIR;
    if (!dataDir) throw new Error("LAZULI_DATA_DIR is not set; run the suite through wdio.conf.ts");
    const pid = findOwnProcess("lazuli-desktop", "LAZULI_DATA_DIR", dataDir);
    assert.equal(readFileSync(file()).length, 0, "a new Document is an empty file");
    // Type and click in one script, so the 1 s debounce cannot save first. The click waits one tick
    // so the script can return before the window goes.
    const inserted = await browser.execute((value: string) => {
      document.querySelector<HTMLElement>('[aria-label="Document text"]')?.focus();
      const ok = document.execCommand("insertText", false, value);
      setTimeout(() => {
        document.querySelector<HTMLButtonElement>('.titlebar [aria-label="Close"]')?.click();
      }, 0);
      return ok;
    }, text);
    assert.ok(inserted, "the editor refused the inserted text");

    // The webview and the driver die with the app, so only the disk and the process table are read.
    await until("the app to exit", () => hasExited(pid), 30_000);
    assert.deepEqual(readFileSync(file()), Buffer.from(text, "utf8"));
  });
});
