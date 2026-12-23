import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";

/** The folder the Projects of this run live in. wdio.conf.ts makes it and removes it when all passes. */
export const smokeDir = (): string => {
  const dir = process.env.LAZULI_SMOKE_DIR;
  if (!dir) throw new Error("LAZULI_SMOKE_DIR is not set; run the suite through wdio.conf.ts");
  return dir;
};

export const projectsDir = (): string => join(smokeDir(), "projects");

/** Waits for a check to hold and names it in the failure. */
export async function until(
  what: string,
  check: () => boolean | Promise<boolean>,
  timeout = 20_000,
): Promise<void> {
  await browser.waitUntil(async () => Boolean(await check()), {
    timeout,
    interval: 250,
    timeoutMsg: `timed out waiting for ${what}`,
  });
}

export const read = (path: string): string => readFileSync(path, "utf8");
export const exists = (path: string): boolean => existsSync(path);

/** Sends an event to the page's listeners the way the Rust shell does. */
export async function emitEvent(event: string, payload: unknown): Promise<void> {
  const failure = await browser.executeAsync(
    (name: string, data: unknown, done: (error: string | null) => void) => {
      const internals = (
        window as unknown as {
          __TAURI_INTERNALS__: {
            invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown>;
          };
        }
      ).__TAURI_INTERNALS__;
      internals.invoke("plugin:event|emit", { event: name, payload: data }).then(
        () => done(null),
        (error) => done(String(error)),
      );
    },
    event,
    payload,
  );
  if (failure) throw new Error(`emit ${event} failed: ${failure}`);
}

/** A Binder row by its title. */
export const row = (title: string) =>
  $(`//*[@role="treeitem"][.//*[contains(@class,"bt") and normalize-space()="${title}"]]`);

/** The editor's text as the page holds it, with the hidden marks of the live preview. */
export const editorText = (): Promise<string> =>
  browser.execute(() => document.querySelector('[aria-label="Document text"]')?.textContent ?? "");

/**
 * Puts text into the editor as one input event. WebKitWebDriver drops the second key of a doubled
 * letter ("Writen" for "Written"), so typing a sentence key by key cannot be trusted. insertText
 * goes through the same beforeinput path as real typing, so CodeMirror and auto-save see an
 * ordinary edit. The wait confirms the editor holds exactly the text before the caller checks disk.
 */
export async function typeIntoEditor(text: string): Promise<void> {
  const editor = $('[aria-label="Document text"]');
  await editor.click();
  const inserted = await browser.execute((value: string) => {
    const target = document.querySelector<HTMLElement>('[aria-label="Document text"]');
    target?.focus();
    return document.execCommand("insertText", false, value);
  }, text);
  if (!inserted) throw new Error("the editor refused the inserted text");
  await until("the editor to hold the typed text", async () => (await editorText()) === text);
}

/**
 * Adds a Document at the top of Manuscript and renames it, the way a writer would. A new Document
 * is selected and opened, and the editor takes focus once it shows. That focus change blurs a
 * rename field and closes it, so the rename starts only after the editor holds the focus.
 */
export async function addDocument(title: string): Promise<void> {
  await $('button[aria-label="New in Manuscript"]').click();
  await $('//*[@role="menuitem"][normalize-space()="New Document"]').click();
  const untitled = row("Untitled");
  await untitled.waitForExist({ timeout: 10_000 });
  await until("the new Document to open with the editor focused", () =>
    browser.execute(() => document.activeElement?.matches('[aria-label="Document text"]') ?? false),
  );
  await renameRow(untitled, title);
}

declare global {
  interface Window {
    __renameEvents?: string[];
    __renameOff?: () => void;
  }
}

/**
 * What the page shows right now, for a failure message. A rename field that never appears has
 * happened once on CI without a recorded cause, so the next one has to name itself.
 */
async function renamePageState(): Promise<string> {
  try {
    const state = await browser.execute(() => {
      const active = document.activeElement;
      return {
        activeElement: active
          ? `${active.tagName.toLowerCase()}${active.getAttribute("aria-label") ? `[${active.getAttribute("aria-label")}]` : ""}`
          : null,
        activeClass: active?.getAttribute("class") ?? null,
        activeRole: active?.getAttribute("role") ?? null,
        activeParent: active?.parentElement?.getAttribute("class") ?? null,
        events: window.__renameEvents ?? [],
        documentHasFocus: document.hasFocus(),
        editorMounted: document.querySelector('[aria-label="Document text"]') !== null,
        renameFields: document.querySelectorAll("input.rename").length,
        rows: Array.from(document.querySelectorAll('[role="treeitem"]'))
          .map((el) => el.textContent?.trim() ?? "")
          .filter((text) => text !== "")
          .slice(0, 12),
      };
    });
    return JSON.stringify(state);
  } catch (error) {
    return `page state unavailable: ${String(error)}`;
  }
}

/**
 * Double-clicks a row, types the new name and presses Enter. If the field has not appeared the
 * double-click is repeated (a mitigation, not a cure), and the final failure carries the page
 * state so a flake explains itself.
 */
export async function renameRow(target: ReturnType<typeof row>, title: string): Promise<void> {
  const field = $('input[aria-label="Name"]');
  await browser.execute(() => {
    const seen: string[] = [];
    window.__renameEvents = seen;
    const note = (e: Event) =>
      seen.push(`${e.type}@${(e.target as Element).getAttribute("class")}`);
    const off = window.__renameOff;
    if (off) off();
    for (const type of ["click", "dblclick", "dragstart"])
      document.addEventListener(type, note, true);
    window.__renameOff = () => {
      for (const type of ["click", "dblclick", "dragstart"])
        document.removeEventListener(type, note, true);
    };
  });
  for (let attempt = 1; ; attempt++) {
    await target.doubleClick();
    try {
      await field.waitForExist({ timeout: attempt < 3 ? 2_000 : 5_000 });
      break;
    } catch (error) {
      const state = await renamePageState();
      if (attempt >= 3) {
        throw new Error(
          `the rename field did not appear after ${attempt} double-clicks; page: ${state}; ${String(error)}`,
        );
      }
      // A rescued attempt still leaves its state in the CI log, so the retry cannot hide the flake.
      console.warn(`rename field missing after double-click ${attempt}; page: ${state}`);
    }
  }
  await field.click();
  await browser.keys(["Control", "a"]);
  await browser.keys(title);
  await browser.keys("Enter");
  await row(title).waitForExist({ timeout: 10_000 });
}

/**
 * Writes a Project the way the core lays one out (docs/project-format.md): the marker, an empty
 * Binder and the three sections, then the given files. The app has not seen it yet, so opening it
 * is what indexes the files and gives them their ids.
 */
export function buildProject(root: string, files: Record<string, string | Buffer>): void {
  const write = (path: string, data: string | Buffer) => {
    const full = join(root, path);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, data);
  };
  for (const section of ["Manuscript", "Research", "Trash"]) {
    mkdirSync(join(root, section), { recursive: true });
  }
  write(".lazuli/project.json", `${JSON.stringify({ format: 1, labels: [], statuses: [] })}\n`);
  write(
    ".lazuli/binder.json",
    `${JSON.stringify({ manuscript: [], research: [], trash: [], missing: [] })}\n`,
  );
  for (const [path, data] of Object.entries(files)) write(path, data);
}

/** Calls a Rust command from the page the way the generated bindings do. */
export async function invokeCommand(cmd: string, args: Record<string, unknown>): Promise<unknown> {
  const outcome = await browser.executeAsync(
    (
      name: string,
      payload: Record<string, unknown>,
      done: (result: { ok: boolean; value: unknown }) => void,
    ) => {
      const internals = (
        window as unknown as {
          __TAURI_INTERNALS__: {
            invoke: (command: string, data: Record<string, unknown>) => Promise<unknown>;
          };
        }
      ).__TAURI_INTERNALS__;
      internals.invoke(name, payload).then(
        (value) => done({ ok: true, value }),
        (error) => done({ ok: false, value: String(JSON.stringify(error) ?? error) }),
      );
    },
    cmd,
    args,
  );
  if (!outcome.ok) throw new Error(`${cmd} failed: ${String(outcome.value)}`);
  return outcome.value;
}

export const dataDir = (): string => {
  const dir = process.env.LAZULI_DATA_DIR;
  if (!dir) throw new Error("LAZULI_DATA_DIR is not set; run the suite through wdio.conf.ts");
  return dir;
};

/**
 * Opens a Project by path in the window the driver sees, the way the Open dialog's answer would. The
 * folder picker is native, so the call goes to the command it feeds. The start window takes the
 * Project, and the shell's own attach event makes the page read it.
 */
export async function openProjectByPath(root: string, title: string): Promise<void> {
  await $("button=New project…").waitForExist({ timeout: 30_000 });
  const opened = (await invokeCommand("project_open", { path: root })) as { kind: string };
  if (opened.kind !== "opened") throw new Error(`project_open answered ${opened.kind}`);
  await emitEvent("project-attached", null);
  await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 20_000 });
  await browser.waitUntil(async () => (await browser.getTitle()) === title, {
    timeout: 10_000,
    timeoutMsg: "the window never took the Project's name",
  });
}

/** A Project window is titled with the Project name, after the open Document's name if there is one. */
export const isTitleOf = (title: string, project: string) =>
  title === project || title.endsWith(` \u2013 ${project}`);
