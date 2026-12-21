import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { $, browser } from "@wdio/globals";
import {
  type AboutFacts,
  aboutFacts,
  brightness,
  dialogFacts,
  invokeCommand,
  type Look,
  look,
  type Outcome,
  parseOutcome,
  type ShellFacts,
  type StartFacts,
  shellFacts,
  startFacts,
} from "./startwindowPage";
import { emitEvent, exists, projectsDir, until } from "./support";

// No doubled letters: the name is typed with browser.keys, and WebKitWebDriver drops the second press
// of a doubled letter ("Blank Bok"), so the folder would not have the name the check waits for.
const name = "Blank Page";
const project = () => join(projectsDir(), name);
const plainFolder = () => join(projectsDir(), "Plain Folder");

// The app's version is the workspace version in the root Cargo.toml (lazuli-core reads it at build).
const workspaceVersion = (): string => {
  const cargo = readFileSync(
    resolve(fileURLToPath(new URL(".", import.meta.url)), "../../../../Cargo.toml"),
    "utf8",
  );
  const found = /^version\s*=\s*"([^"]+)"/m.exec(cargo);
  if (!found?.[1]) throw new Error("no version in the workspace Cargo.toml");
  return found[1];
};

const command = async (cmd: string, args: Record<string, unknown> = {}): Promise<Outcome> =>
  parseOutcome((await browser.executeAsync(invokeCommand, cmd, args)) as string);

// The menu's Theme items call prefs_set in Rust and the shell tells every window with prefs_changed.
// The menu is native and WebDriver cannot reach it, so this is the same call without the click.
async function setTheme(theme: "light" | "dark"): Promise<void> {
  const result = await command("prefs_set", { theme, zoom: null });
  assert.ok(result.ok, `prefs_set failed: ${JSON.stringify(result)}`);
  await until(`the page to take the ${theme} theme`, async () => {
    const seen: Look = await browser.execute(look);
    return seen.theme === theme;
  });
}

// A page reads the saved theme when it loads, so a window opened later (About) starts in it.
async function visit(path: string): Promise<void> {
  await browser.execute((to: string) => window.location.assign(to), path);
}

async function expectBrighterPage(theme: "light" | "dark"): Promise<Look> {
  const seen: Look = await browser.execute(look);
  assert.equal(seen.theme, theme);
  const level = brightness(seen.page);
  if (theme === "light") assert.ok(level > 0.8, `light page is ${seen.page}`);
  else assert.ok(level < 0.25, `dark page is ${seen.page}`);
  return seen;
}

// Loads the start window afresh, so a dialog, a half-finished step or a page left by the test
// before cannot reach the next one. The mark on the old document tells it from the new one.
async function freshStartWindow(): Promise<void> {
  await browser.execute(() => {
    (window as unknown as { __stale: boolean }).__stale = true;
  });
  await visit("/");
  await until(
    "a fresh start window",
    async () => {
      try {
        return await browser.execute(
          () =>
            !(window as unknown as { __stale?: boolean }).__stale &&
            document.readyState === "complete" &&
            [...document.querySelectorAll(".s-actions button")].length === 2 &&
            document.querySelector('[role="dialog"]') === null,
        );
      } catch {
        return false;
      }
    },
    30_000,
  );
}

// One app session. Each test starts from a freshly loaded start window; the theme and the Projects
// are the app's own saved state, so every check reads the real answer.
describe("the start window, the About page and a new Project in the built app", () => {
  before(() => {
    mkdirSync(plainFolder(), { recursive: true });
    writeFileSync(join(plainFolder(), "notes.txt"), "Just a folder with a file.\n");
  });

  beforeEach(async () => {
    await $("button=New project…").waitForExist({ timeout: 30_000 });
    await freshStartWindow();
  });

  it("the start window shows the actions and an empty recent list", async () => {
    await $("button=New project…").waitForExist({ timeout: 30_000 });
    const facts: StartFacts = await browser.execute(startFacts);
    assert.equal(facts.title, "Lazuli");
    assert.equal(facts.heading, "Lazuli");
    assert.equal(facts.tagline, "Long-form writing in plain Markdown files.");
    assert.deepEqual(facts.actions, ["New project…", "Open project…"]);
    assert.equal(facts.recentHeading, "Recent projects");
    assert.equal(facts.recentEmpty, "No projects yet. Start with New project…");
    assert.deepEqual(facts.recentRows, []);
    assert.ok(facts.logoShown, "the logo has no size");
    assert.equal(await browser.getTitle(), "Lazuli");
  });

  it("the start window looks right in the light and the dark theme", async () => {
    await setTheme("light");
    const light = await expectBrighterPage("light");
    assert.notEqual(light.panel, light.page, "the left panel has the page's colour in light");
    assert.equal((await browser.execute(startFacts)).heading, "Lazuli");

    await setTheme("dark");
    const dark = await expectBrighterPage("dark");
    assert.notEqual(dark.panel, dark.page, "the left panel has the page's colour in dark");
    assert.ok(brightness(dark.panel) < 0.25, `dark panel is ${dark.panel}`);
    assert.equal((await browser.execute(startFacts)).heading, "Lazuli");
    assert.notEqual(light.page, dark.page);

    // The choice is saved by the app, not only painted on the page.
    const saved = await command("prefs_get");
    assert.ok(saved.ok && (saved.value as { theme: string }).theme === "dark");
  });

  it("opening a plain folder shows the open failed dialog and changes nothing", async () => {
    const before = readdirSync(plainFolder()).sort();
    // The folder picker is a native dialog no WebDriver can reach. Its handler calls project_open,
    // and the answer here is the real core's. A failed open from the menu or a second launch sends
    // the open-failed event the start window listens for, so this sends the same event with that
    // real answer. The dialog is the app's own.
    const opened = await command("project_open", { path: plainFolder() });
    assert.ok(!opened.ok, "project_open accepted a plain folder");
    const error = opened.error as { kind?: string };
    assert.equal(error.kind, "NotAProject");
    await emitEvent("open-failed", { failure: { path: plainFolder(), error } });

    const dialog = $('[role="dialog"]');
    await dialog.waitForExist({ timeout: 10_000 });
    const shown = await browser.execute(dialogFacts);
    assert.ok(shown.title.startsWith("This folder isn"), `dialog title: ${shown.title}`);
    assert.ok(shown.title.endsWith("t a Lazuli project"), `dialog title: ${shown.title}`);
    assert.equal(shown.path, plainFolder());
    assert.ok(shown.body.startsWith("It has no .lazuli folder."), `dialog body: ${shown.body}`);
    assert.deepEqual(shown.buttons, ["Copy path", "Open another project…", "OK"]);

    await dialog.$("button=OK").click();
    await dialog.waitForExist({ reverse: true, timeout: 10_000 });
    const after: StartFacts = await browser.execute(startFacts);
    assert.deepEqual(after.actions, ["New project…", "Open project…"]);
    assert.deepEqual(after.recentRows, [], "a failed open must not reach the recent list");
    assert.deepEqual(readdirSync(plainFolder()).sort(), before, "the folder was changed");
    assert.ok(!exists(join(plainFolder(), ".lazuli")), "a .lazuli folder appeared");
  });

  it("the About page shows the name, the version and the licence in both themes", async () => {
    // The About window is made by the native Help menu, which WebDriver cannot click, and no
    // command opens it. It loads the /about route of this same app, so the route is loaded here in
    // the main window. The window's own size, title and focus are left to the manual checklist.
    for (const theme of ["dark", "light"] as const) {
      await setTheme(theme);
      await visit("/about");
      // The page is still unloading for a moment after the assign, and a script sent then fails.
      await until("the About page", async () => {
        try {
          const facts: AboutFacts = await browser.execute(aboutFacts);
          return facts.version.startsWith("Version ");
        } catch {
          return false;
        }
      });
      const facts: AboutFacts = await browser.execute(aboutFacts);
      assert.equal(facts.heading, "Lazuli");
      assert.equal(facts.version, `Version ${workspaceVersion()}`);
      const asked = await command("app_version");
      assert.ok(asked.ok && asked.value === workspaceVersion(), "app_version differs from Cargo");
      assert.equal(
        facts.description,
        "A writing app for long manuscripts, built on plain Markdown files.",
      );
      assert.equal(facts.licence, "Released under the MIT licence.");
      assert.ok(facts.logoShown, "the logo has no size");
      assert.equal(facts.startControls, 0, "the start window leaked into About");
      await expectBrighterPage(theme);
    }
    await visit("/");
    await $("button=New project…").waitForExist({ timeout: 30_000 });
  });

  it("New project… opens the dialog at the home folder, with no picker first", async () => {
    await $("button=New project…").click();
    const dialog = $('[role="dialog"]');
    await dialog.waitForExist({ timeout: 10_000 });
    const location = dialog.$('input[aria-labelledby="np-location"]');
    assert.equal(await location.getValue(), homedir());
    await dialog.$("button=Cancel").click();
    await dialog.waitForExist({ reverse: true, timeout: 10_000 });
  });

  it("a new Project opens the empty shell in the light and the dark theme", async () => {
    // The saved theme before the Project opens; the window must keep it.
    await setTheme("light");
    // As in project.spec.ts, the menu item's event sets a test folder as the location. The dialog,
    // the name field and the create call are the real ones.
    await emitEvent("new-project-requested", { parentDir: projectsDir() });
    const dialog = $('[role="dialog"]');
    await dialog.waitForExist({ timeout: 10_000 });
    const field = dialog.$('//label[.//span[normalize-space()="Name"]]//input');
    await field.click();
    await browser.keys(name);
    await dialog.$("button=Create").click();

    await until("the Project folder", () => exists(join(project(), ".lazuli", "project.json")));
    await $('aside[aria-label="Binder"]').waitForExist({ timeout: 10_000 });
    await browser.waitUntil(async () => (await browser.getTitle()) === name, {
      timeout: 10_000,
      timeoutMsg: "the window never took the Project's name",
    });

    const shell: ShellFacts = await browser.execute(shellFacts);
    assert.equal(shell.title, name);
    assert.ok(shell.binderLabel);
    assert.deepEqual(shell.rows, ["Manuscript", "Research", "Trash"], "a new Project has no items");
    assert.equal(shell.emptyTitle, "No Document open");
    assert.equal(shell.emptyHint, "Pick a Document in the Binder to start writing.");
    assert.equal(shell.editors, 0, "an editor is open in an empty Project");
    assert.equal(shell.dialogs, 0, "a dialog is still open");
    assert.equal(shell.startScreen, false);

    // The window keeps the theme saved before the Project opened, and a switch repaints it.
    const first = await expectBrighterPage("light");
    await setTheme("dark");
    const second = await expectBrighterPage("dark");
    assert.notEqual(second.page, first.page);
    assert.notEqual(second.panel, second.page, "the Binder has the page's colour in dark");
    await setTheme("light");
    const third = await expectBrighterPage("light");
    assert.equal(third.page, first.page);
    assert.notEqual(third.panel, third.page, "the Binder has the page's colour in light");
  });
});
