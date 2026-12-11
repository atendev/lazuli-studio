import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import {
  addDocument,
  editorText,
  emitEvent,
  exists,
  projectsDir,
  read,
  renameRow,
  row,
  until,
} from "./support";

const name = "Smoke Novel";
const project = () => join(projectsDir(), name);
const manuscript = (file: string) => join(project(), "Manuscript", file);

// One Project, one app session, four disk checks in order. Each step builds on the one before.
describe("the built app on a real Project", () => {
  it("a new Project makes the expected folder", async () => {
    mkdirSync(projectsDir(), { recursive: true });
    await $("button=New project…").waitForExist({ timeout: 30_000 });
    // The folder picker is a native dialog no WebDriver can reach, so send the event the picker's
    // menu item would send. The dialog, the name field and the create call are the real ones.
    await emitEvent("new-project-requested", { parentDir: projectsDir() });
    const dialog = $('[role="dialog"]');
    await dialog.waitForExist({ timeout: 10_000 });
    const field = dialog.$('//label[.//span[normalize-space()="Name"]]//input');
    await field.click();
    await browser.keys(name);
    await dialog.$("button=Create").click();

    await until("the Project folder", () => exists(join(project(), ".lazuli", "project.json")));
    for (const section of ["Manuscript", "Research", "Trash"]) {
      assert.ok(exists(join(project(), section)), `${section} folder`);
    }
    assert.ok(exists(join(project(), ".lazuli", "binder.json")), "binder.json");
    await browser.waitUntil(async () => (await browser.getTitle()) === name, {
      timeout: 10_000,
      timeoutMsg: "the window never took the Project's name",
    });
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 10_000 });
  });

  it("an edit saves to the file", async () => {
    await addDocument("Chapter 1");
    await until("the renamed file", () => exists(manuscript("Chapter 1.md")));

    await row("Chapter 1").click();
    const editor = $('[aria-label="Document text"]');
    await editor.waitForExist({ timeout: 10_000 });
    await editor.click();
    await browser.keys("Written by the smoke suite");
    // Auto-save waits one second after the last key, so give it room.
    await until("the saved text", () => read(manuscript("Chapter 1.md")).includes("smoke suite"));
    assert.equal(read(manuscript("Chapter 1.md")).trim(), "Written by the smoke suite");
  });

  it("an outside edit reloads in the editor", async () => {
    await addDocument("Chapter 2");
    await row("Chapter 2").click();
    await $('[aria-label="Document text"]').waitForExist({ timeout: 10_000 });
    await until("Chapter 2 on disk", () => exists(manuscript("Chapter 2.md")));

    writeFileSync(
      manuscript("Chapter 2.md"),
      "Typed elsewhere. See [[Chapter 1]] for the start.\n",
    );
    await until("the editor to show the outside text", async () =>
      (await editorText()).includes("Typed elsewhere"),
    );
  });

  it("a rename renames the file and rewrites a link to it", async () => {
    await row("Chapter 1").click();
    await renameRow(row("Chapter 1"), "Chapter One");

    await until("the renamed file", () => exists(manuscript("Chapter One.md")));
    assert.ok(!exists(manuscript("Chapter 1.md")), "the old file name is gone");
    assert.equal(read(manuscript("Chapter One.md")).trim(), "Written by the smoke suite");
    await until("the link in Chapter 2", () =>
      read(manuscript("Chapter 2.md")).includes("[[Chapter One]]"),
    );
    assert.ok(!read(manuscript("Chapter 2.md")).includes("[[Chapter 1]]"));
  });
});
