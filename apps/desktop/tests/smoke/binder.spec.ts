import assert from "node:assert/strict";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import {
  addDocument,
  emitEvent,
  exists,
  projectsDir,
  read,
  renameRow,
  row,
  typeIntoEditor,
  until,
} from "./support";

const name = "Binder Novel";
const project = () => join(projectsDir(), name);
const section = (dir: string, ...rest: string[]) => join(project(), dir, ...rest);

type Section = "Manuscript" | "Research" | "Trash";
type Pointed = Awaited<ReturnType<typeof $>>;

/** Every file and folder under a Project section as `Part 1/Chapter Two` paths, the way the Binder titles them. */
function onDisk(dir: Section, sub = ""): string[] {
  const here = section(dir, sub);
  const found: string[] = [];
  for (const entry of readdirSync(here, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const path = sub ? `${sub}/${entry.name}` : entry.name;
    found.push(path.replace(/\.md$/, ""));
    if (entry.isDirectory()) found.push(...onDisk(dir, path));
  }
  return found.sort();
}

/**
 * The rows the Binder shows under one section as the same paths. It opens every Folder first,
 * because a closed Folder draws no children, and reports a row still being renamed as missing.
 */
async function inBinder(dir: Section): Promise<string[]> {
  return browser.execute((title: string) => {
    for (const chevron of document.querySelectorAll<HTMLElement>(
      '[role="treeitem"][aria-expanded="false"] .chev',
    ))
      chevron.click();
    const group = document.querySelector(`[role="group"][aria-label="${title}"]`);
    const stack: string[] = [];
    const paths: string[] = [];
    for (const item of group?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? []) {
      const level = Number(item.getAttribute("aria-level"));
      if (level < 2) continue;
      const label = item.querySelector(".bt")?.textContent;
      if (!label) continue;
      stack.length = level - 2;
      stack.push(label);
      paths.push(stack.join("/"));
    }
    return paths.sort();
  }, dir);
}

/** Waits until the Binder and the Project folder list the same Items in a section, and returns them. */
async function matches(dir: Section): Promise<string[]> {
  let shown: string[] = [];
  let stored: string[] = [];
  await browser.waitUntil(
    async () => {
      shown = await inBinder(dir);
      stored = onDisk(dir);
      return JSON.stringify(shown) === JSON.stringify(stored);
    },
    {
      timeout: 15_000,
      interval: 250,
      timeoutMsg: `the Binder and the disk disagree under ${dir}`,
    },
  );
  assert.deepEqual(shown, stored, `${dir}: Binder against disk`);
  return stored;
}

/** The ids and names binder.json holds for a section, as `Part 1/Chapter Two.md` paths. */
function inBinderFile(dir: "manuscript" | "research" | "trash"): string[] {
  type Node = { name: string; children?: Node[] };
  const file = JSON.parse(read(join(project(), ".lazuli", "binder.json"))) as Record<
    string,
    Node[]
  >;
  const walk = (nodes: Node[], prefix: string): string[] =>
    nodes.flatMap((node) => {
      const path = prefix ? `${prefix}/${node.name}` : node.name;
      return [path, ...walk(node.children ?? [], path)];
    });
  return walk(file[dir] ?? [], "").sort();
}

/** Adds a Folder at the top of Manuscript and renames it. */
async function addFolder(title: string): Promise<void> {
  await $('button[aria-label="New in Manuscript"]').click();
  await $('//*[@role="menuitem"][normalize-space()="New Folder"]').click();
  // The core names a new Folder "Untitled Folder" (a new Document is "Untitled").
  const untitled = row("Untitled Folder");
  await untitled.waitForExist({ timeout: 10_000 });
  await renameRow(untitled, title);
}

/**
 * Opens the right-click menu of a row and picks an entry. The page gets the contextmenu event the
 * mouse would send, so no native menu is involved, and the item is a real click. An item with a
 * key hint holds a <kbd> ("Move to Trash" + "Delete"), so the label is matched on its own text.
 */
async function chooseFromMenu(target: Pointed, label: string): Promise<void> {
  await browser.execute((el: HTMLElement) => {
    const box = el.getBoundingClientRect();
    el.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: box.left + 20,
        clientY: box.top + box.height / 2,
      }),
    );
  }, target);
  const item = $(`//*[@role="menu"]//*[@role="menuitem"][normalize-space(text()[1])="${label}"]`);
  await item.waitForExist({ timeout: 5_000 });
  await item.click();
}

/**
 * Drags one row onto the middle of another. WebKitGTK does not turn WebDriver pointer actions into
 * HTML5 drag events, so the page gets the dragstart, dragover, drop and dragend events a real drag
 * sends. The Binder's own handlers run from there: the same drop target, the same item_move call.
 * The wait between dragover and drop lets React store the drop target the drop handler reads.
 */
async function dragOnto(from: Pointed, to: Pointed): Promise<void> {
  await browser.executeAsync(
    (source: HTMLElement, target: HTMLElement, done: () => void) => {
      const at = target.getBoundingClientRect();
      const x = at.left + at.width / 2;
      const y = at.top + at.height / 2;
      const dataTransfer = new DataTransfer();
      const send = (el: HTMLElement, type: string) =>
        el.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            dataTransfer,
          }),
        );
      send(source, "dragstart");
      send(target, "dragover");
      setTimeout(() => {
        send(target, "drop");
        send(source, "dragend");
        done();
      }, 150);
    },
    from,
    to,
  );
}

/**
 * Empties the Trash through the command the in-app confirmation leads to. The dialog and its
 * wording are covered by the Vitest and Playwright specs, so this spec calls the command directly.
 */
async function emptyTrash(): Promise<number> {
  const result = await browser.executeAsync(
    (done: (answer: { count?: number; error?: string }) => void) => {
      const internals = (
        window as unknown as {
          __TAURI_INTERNALS__: { invoke: (cmd: string) => Promise<number> };
        }
      ).__TAURI_INTERNALS__;
      internals.invoke("trash_empty").then(
        (count) => done({ count }),
        (error) => done({ error: JSON.stringify(error) }),
      );
    },
  );
  if (result.error !== undefined) throw new Error(`trash_empty failed: ${result.error}`);
  return result.count ?? 0;
}

// One Project, one app session. Every step does the thing in the Binder, then checks that the
// Binder, the files on disk and binder.json agree.
describe("the Binder in the built app", () => {
  it("starts from a new Project with the three sections empty", async () => {
    mkdirSync(projectsDir(), { recursive: true });
    await $("button=New project…").waitForExist({ timeout: 30_000 });
    // The Location can only be changed with a native picker no WebDriver can reach, so send the
    // event the menu item sends, with a test folder as the location. The rest is the real app.
    await emitEvent("new-project-requested", { parentDir: projectsDir() });
    const dialog = $('[role="dialog"]');
    await dialog.waitForExist({ timeout: 10_000 });
    await dialog.$('//label[.//span[normalize-space()="Name"]]//input').click();
    await browser.keys(name);
    await dialog.$("button=Create").click();

    await until("the Project folder", () => exists(section(".lazuli", "binder.json")));
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 10_000 });
    for (const dir of ["Manuscript", "Research", "Trash"] as const) {
      assert.deepEqual(await matches(dir), [], `${dir} starts empty`);
    }
  });

  it("add a Folder and two Documents", async () => {
    await addFolder("Part 1");
    await until("the Folder", () => exists(section("Manuscript", "Part 1")));
    assert.deepEqual(await matches("Manuscript"), ["Part 1"]);

    await addDocument("Chapter 1");
    await addDocument("Chapter 2");
    await until("both files", () => exists(section("Manuscript", "Chapter 2.md")));
    assert.deepEqual(await matches("Manuscript"), ["Chapter 1", "Chapter 2", "Part 1"]);
    assert.deepEqual(inBinderFile("manuscript"), ["Chapter 1.md", "Chapter 2.md", "Part 1"]);

    // Text in one Document shows that the file itself travels through every step below.
    await row("Chapter 2").click();
    await $('[aria-label="Document text"]').waitForExist({ timeout: 10_000 });
    await typeIntoEditor("Binder walkthrough text");
    await until("the saved text", () =>
      read(section("Manuscript", "Chapter 2.md")).includes("walkthrough"),
    );
  });

  it("rename a Document renames its file", async () => {
    await row("Chapter 2").click();
    await renameRow(row("Chapter 2"), "Chapter Two");

    await until("the renamed file", () => exists(section("Manuscript", "Chapter Two.md")));
    assert.ok(!exists(section("Manuscript", "Chapter 2.md")), "the old file name is gone");
    assert.equal(read(section("Manuscript", "Chapter Two.md")).trim(), "Binder walkthrough text");
    assert.deepEqual(await matches("Manuscript"), ["Chapter 1", "Chapter Two", "Part 1"]);
    assert.deepEqual(inBinderFile("manuscript"), ["Chapter 1.md", "Chapter Two.md", "Part 1"]);
  });

  it("drag the Document into the Folder moves its file", async () => {
    await dragOnto(await row("Chapter Two"), await row("Part 1"));

    await until("the moved file", () => exists(section("Manuscript", "Part 1", "Chapter Two.md")));
    assert.ok(!exists(section("Manuscript", "Chapter Two.md")), "the old place is empty");
    assert.equal(
      read(section("Manuscript", "Part 1", "Chapter Two.md")).trim(),
      "Binder walkthrough text",
    );
    assert.deepEqual(await matches("Manuscript"), ["Chapter 1", "Part 1", "Part 1/Chapter Two"]);
    assert.deepEqual(inBinderFile("manuscript"), [
      "Chapter 1.md",
      "Part 1",
      "Part 1/Chapter Two.md",
    ]);
  });

  it("Move to Trash moves the file into Trash", async () => {
    await chooseFromMenu(await row("Chapter Two"), "Move to Trash");

    await until("the trashed file", () => exists(section("Trash", "Chapter Two.md")));
    assert.ok(!exists(section("Manuscript", "Part 1", "Chapter Two.md")), "it left the Folder");
    assert.deepEqual(await matches("Manuscript"), ["Chapter 1", "Part 1"]);
    assert.deepEqual(await matches("Trash"), ["Chapter Two"]);
    assert.deepEqual(inBinderFile("trash"), ["Chapter Two.md"]);
  });

  it("Put Back returns the file to the Folder it came from", async () => {
    await chooseFromMenu(await row("Chapter Two"), "Put Back");

    await until("the restored file", () =>
      exists(section("Manuscript", "Part 1", "Chapter Two.md")),
    );
    assert.ok(!exists(section("Trash", "Chapter Two.md")), "Trash lost it");
    assert.equal(
      read(section("Manuscript", "Part 1", "Chapter Two.md")).trim(),
      "Binder walkthrough text",
    );
    assert.deepEqual(await matches("Manuscript"), ["Chapter 1", "Part 1", "Part 1/Chapter Two"]);
    assert.deepEqual(await matches("Trash"), []);
    assert.deepEqual(inBinderFile("trash"), []);
  });

  it("Empty Trash removes the trashed file and leaves the rest", async () => {
    await chooseFromMenu(await row("Chapter 1"), "Move to Trash");
    await until("Chapter 1 in Trash", () => exists(section("Trash", "Chapter 1.md")));
    assert.deepEqual(await matches("Trash"), ["Chapter 1"]);

    assert.equal(await emptyTrash(), 1, "one Item was emptied");

    await until("the Trash folder to empty", () => onDisk("Trash").length === 0);
    assert.ok(!exists(section("Manuscript", "Chapter 1.md")), "Chapter 1 is not back");
    assert.deepEqual(await matches("Trash"), []);
    assert.deepEqual(inBinderFile("trash"), []);
    assert.deepEqual(await matches("Manuscript"), ["Part 1", "Part 1/Chapter Two"]);
    assert.deepEqual(inBinderFile("manuscript"), ["Part 1", "Part 1/Chapter Two.md"]);
    assert.equal(
      read(section("Manuscript", "Part 1", "Chapter Two.md")).trim(),
      "Binder walkthrough text",
    );
  });
});
