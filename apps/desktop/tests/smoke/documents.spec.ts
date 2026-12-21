import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import { findOwnProcess, hasExited } from "./proc";
import {
  addDocument,
  editorText,
  emitEvent,
  exists,
  isTitleOf,
  projectsDir,
  read,
  row,
  typeIntoEditor,
  until,
} from "./support";

const name = "Documents Check";
const manuscript = (file: string) => join(projectsDir(), name, "Manuscript", file);

// Plain sentences with no Markdown marks, so the live preview hides nothing and the editor's text
// equals what lands on disk.
const firstText = "The harbour woke slowly under a pale sky";
const secondText = "A second chapter begins with a knock";

const dataDir = (): string => {
  const dir = process.env.LAZULI_DATA_DIR;
  if (!dir) throw new Error("LAZULI_DATA_DIR is not set; run the suite through wdio.conf.ts");
  return dir;
};

type AppState = {
  openProjects?: string[];
  projects?: Record<string, { openItem?: string }>;
};

/** state.json as the app left it. The app writes it atomically, so a read never sees half a file. */
const appState = (): AppState => {
  try {
    return JSON.parse(readFileSync(join(dataDir(), "state.json"), "utf8")) as AppState;
  } catch {
    return {};
  }
};

/** The saved entry of this run's Project. Keys are the Project's path, so match the folder name. */
const savedProject = (): { path: string; openItem?: string } | undefined => {
  const state = appState();
  const entry = Object.entries(state.projects ?? {}).find(([path]) => path.endsWith(`/${name}`));
  return entry ? { path: entry[0], openItem: entry[1].openItem } : undefined;
};

const rowKind = (title: string) => row(title).getAttribute("data-kind");
const crumb = (): Promise<string[]> =>
  browser.execute(() =>
    [...document.querySelectorAll('nav[aria-label="Path"] .crumb-part')].map(
      (part) => part.textContent ?? "",
    ),
  );

// Opens a Document the way a writer does and waits until the editor shows it.
async function open(title: string, expected: string): Promise<void> {
  await row(title).click();
  await until(`${title} in the editor`, async () => (await editorText()) === expected);
}

// One Project, three checks in order. The relaunch is last because it ends the first app session.
describe("Documents in the built app", () => {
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
    await addDocument("Chapter Two");
    await addDocument("Chapter One");
    await until(
      "both files",
      () => exists(manuscript("Chapter One.md")) && exists(manuscript("Chapter Two.md")),
    );
  });

  it("the Binder shows a Document by its title, without .md", async () => {
    // The files on disk keep their extension. The row, and the path above the editor, drop it.
    for (const title of ["Chapter One", "Chapter Two"]) {
      assert.equal(await rowKind(title), "document", `${title} reads as a Document`);
      assert.ok(!(await row(`${title}.md`).isExisting()), `${title} has no row with .md`);
    }
    await row("Chapter One").click();
    await until("the path above the editor", async () => (await crumb()).includes("Chapter One"));
    assert.ok(
      (await crumb()).every((part) => !part.includes(".md")),
      "the path shows no extension",
    );
  });

  it("a Document opens in the editor and keeps its own text", async () => {
    await open("Chapter One", "");
    await typeIntoEditor(firstText);
    await until("Chapter One on disk", () => read(manuscript("Chapter One.md")) === firstText);

    await open("Chapter Two", "");
    await typeIntoEditor(secondText);
    await until("Chapter Two on disk", () => read(manuscript("Chapter Two.md")) === secondText);

    // Back and forth: each Document comes back with its own text from the file.
    await open("Chapter One", firstText);
    await open("Chapter Two", secondText);
    // Leave Chapter One open for the relaunch.
    await open("Chapter One", firstText);
    assert.equal(await row("Chapter One").getAttribute("aria-selected"), "true");
  });

  it("the open Document comes back after the app quits and starts again", async function () {
    if (process.platform !== "linux") this.skip();
    this.timeout(150_000);
    const pid = findOwnProcess("lazuli-desktop", "LAZULI_DATA_DIR", dataDir());
    // SIGTERM runs the quit flush, which writes the restore state, and the open list stays as it was.
    process.kill(pid, "SIGTERM");
    await until("the app to exit", () => hasExited(pid), 30_000);

    const saved = savedProject();
    assert.ok(saved, "state.json holds the Project");
    assert.ok(saved.openItem, "state.json holds the open Document");
    assert.ok(
      (appState().openProjects ?? []).includes(saved.path),
      "the Project stays in the open list",
    );

    // reloadSession ends the dead session and asks tauri-driver for a new one, which starts the app
    // again on the same LAZULI_DATA_DIR. wdio.conf.ts clears that folder only before a spec file.
    await browser.reloadSession();

    await browser.waitUntil(async () => isTitleOf(await browser.getTitle(), name), {
      timeout: 30_000,
      timeoutMsg: "the Project window never reopened",
    });
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 20_000 });
    for (const title of ["Chapter One", "Chapter Two"]) {
      await row(title).waitForExist({ timeout: 10_000 });
      assert.equal(await rowKind(title), "document", `${title} reads as a Document after launch`);
    }
    await until("Chapter One selected again", async () => {
      return (await row("Chapter One").getAttribute("aria-selected")) === "true";
    });
    await until("Chapter One in the editor", async () => (await editorText()) === firstText);
    assert.equal(await row("Chapter Two").getAttribute("aria-selected"), "false");
    assert.ok(
      (await crumb()).includes("Chapter One"),
      "the path above the editor names the restored Document",
    );
  });
});
