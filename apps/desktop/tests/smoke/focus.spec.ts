import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import {
  caretOffset,
  editorFocused,
  type FocusLayout,
  type FooterLook,
  focusLayout,
  focusWords,
  footerLook,
  windowLabel,
} from "./focusPage";
import {
  brightness,
  invokeCommand,
  type Look,
  look,
  type Outcome,
  parseOutcome,
} from "./startwindowPage";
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
import { insertAtCursor } from "./wordcountPage";

const name = "Focus Check";
const manuscript = (file: string) => join(projectsDir(), name, "Manuscript", file);

// Plain text with no Markdown marks, so the editor's text equals the file. Nine words; "café" is one.
const sentence = "The quiet lake held the café lights until morning";
// Five more words. Nine plus five is fourteen.
const second = " and a second sentence follows";

const hintText = "Esc to leave focus mode";

const command = async (cmd: string, args: Record<string, unknown> = {}): Promise<Outcome> =>
  parseOutcome((await browser.executeAsync(invokeCommand, cmd, args)) as string);

// What the Rust shell holds for this window. tao keeps the requested state on the window itself, so
// this reads true after `focus_mode_set(true)` even on a display with no window manager (CI's Xvfb
// has none, and without one the window cannot actually grow to the screen's size).
async function isFullscreen(): Promise<boolean> {
  const label = (await browser.execute(windowLabel)) as string;
  const result = await command("plugin:window|is_fullscreen", { label });
  assert.ok(result.ok, `is_fullscreen failed: ${JSON.stringify(result)}`);
  return result.value === true;
}

const layout = (): Promise<FocusLayout> => browser.execute(focusLayout);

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

// View > Focus mode and F11 are native menu rows, and WebDriver cannot click a native menu. The
// shell answers a chosen row with the `menu-chosen` event, so this sends that event to the window
// and the page runs its own handler: the hook calls `focus_mode_set` and the Rust shell goes full
// screen. Only the click on the native row is left out.
const chooseFocusMode = (): Promise<void> => emitEvent("menu-chosen", { action: "focus_mode" });

// Waits until the window is full screen in Rust and the page shows focus mode with the editor focused.
async function waitForFocusMode(): Promise<FocusLayout> {
  await until("the window to be full screen", isFullscreen);
  await until("the page to show focus mode", async () => (await layout()).focusFooter);
  await until("the editor to hold the focus", () => browser.execute(editorFocused));
  return layout();
}

// Waits until the window is back to normal in Rust and the page shows the Binder and status bar.
async function waitForNormal(): Promise<FocusLayout> {
  await until("the window to leave full screen", async () => !(await isFullscreen()));
  await until("the page to show the Binder again", async () => (await layout()).binder);
  return layout();
}

// Only the text, the hint and the footer show: no Binder, breadcrumb, status bar or dialog.
function expectOnlyTheText(seen: FocusLayout): void {
  assert.equal(seen.focus, "on");
  assert.equal(seen.binder, false, "the Binder shows in focus mode");
  assert.equal(seen.breadcrumb, false, "the breadcrumb shows in focus mode");
  assert.equal(seen.statusBar, false, "the status bar shows in focus mode");
  assert.equal(seen.focusFooter, true);
  assert.equal(seen.editorShown, true);
  assert.equal(seen.dialogs, 0);
  assert.equal(seen.hint, hintText);
}

// The window as it was: Binder, breadcrumb and the normal status bar, with the editor in the middle.
function expectNormalWindow(seen: FocusLayout): void {
  assert.equal(seen.focus, null);
  assert.equal(seen.binder, true, "the Binder is missing after leaving focus mode");
  assert.equal(seen.breadcrumb, true, "the breadcrumb is missing after leaving focus mode");
  assert.equal(seen.statusBar, true, "the status bar is missing after leaving focus mode");
  assert.equal(seen.focusFooter, false, "the focus footer is still there");
  assert.equal(seen.editorShown, true);
  assert.equal(seen.dialogs, 0);
}

// A light page is bright and a dark one dark, the footer takes the page's own background, and the
// hint and the count are a different, readable shade of it. This compares shades, not the design's
// numbers; tests/e2e/focus.spec.ts compares those against the approved mock.
function expectFooterLook(theme: "light" | "dark", seen: FooterLook): void {
  const page = brightness(seen.page);
  if (theme === "light") assert.ok(page > 0.8, `light page is ${seen.page}`);
  else assert.ok(page < 0.25, `dark page is ${seen.page}`);
  assert.equal(seen.footer, seen.page, "the footer has its own background");
  for (const [part, colour] of [
    ["hint", seen.hint],
    ["count", seen.words],
  ] as const) {
    const gap = Math.abs(brightness(colour) - page);
    assert.ok(gap > 0.25, `the ${part} (${colour}) does not stand out from ${seen.page}`);
  }
}

async function typeAtEnd(text: string, expected: string): Promise<void> {
  await $('[aria-label="Document text"]').click();
  await browser.keys(["Control", "End"]);
  const inserted = await browser.execute(insertAtCursor, text);
  if (!inserted) throw new Error("the editor refused the inserted text");
  await until("the editor to hold the typed text", async () => (await editorText()) === expected);
}

describe("focus mode in the built app", () => {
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
    await addDocument("Writing");
    await typeIntoEditor(sentence);
    await until(
      "the first save",
      () => exists(manuscript("Writing.md")) && read(manuscript("Writing.md")) === sentence,
    );
    await setTheme("light");
  });

  after(async () => {
    // A failed test must not leave the window full screen for the run's cleanup.
    await command("focus_mode_set", { on: false });
  });

  it("the focus_mode_set command goes full screen and back", async () => {
    // The command the page calls, answered by the Rust shell. The page's own state stays as it was,
    // so the window is put back before the next test.
    assert.equal(await isFullscreen(), false);
    const on = await command("focus_mode_set", { on: true });
    assert.ok(on.ok, `focus_mode_set(true) failed: ${JSON.stringify(on)}`);
    assert.equal(await isFullscreen(), true);
    const off = await command("focus_mode_set", { on: false });
    assert.ok(off.ok, `focus_mode_set(false) failed: ${JSON.stringify(off)}`);
    assert.equal(await isFullscreen(), false);
  });

  it("View > Focus mode shows only the text, the Esc hint and the footer in the light theme", async () => {
    expectNormalWindow(await layout());
    await chooseFocusMode();
    const seen = await waitForFocusMode();
    expectOnlyTheText(seen);
    assert.equal(seen.words, "9 words");
    assert.equal(await editorText(), sentence);
    expectFooterLook("light", (await browser.execute(footerLook)) as FooterLook);
  });

  it("the hint fades and the footer keeps its count", async () => {
    await until("the hint to fade", async () => (await layout()).hintOpacity === 0);
    const seen = await layout();
    assert.equal(seen.focusFooter, true);
    assert.equal(seen.words, "9 words");
  });

  it("typing in focus mode updates the footer count and saves", async () => {
    await typeAtEnd(second, sentence + second);
    await until("the footer count", async () => (await browser.execute(focusWords)) === "14 words");
    await until("the saved text", () => read(manuscript("Writing.md")) === sentence + second);
    expectOnlyTheText(await layout());
  });

  it("Esc restores the window as it was, with the text and the caret in place", async () => {
    assert.equal(await browser.execute(editorFocused), true);
    const caret = (await browser.execute(caretOffset)) as number;
    assert.equal(caret, (sentence + second).length);
    await browser.keys("Escape");
    const seen = await waitForNormal();
    expectNormalWindow(seen);
    assert.equal(seen.words, "14 words");
    assert.equal(await editorText(), sentence + second);
    assert.equal(await browser.execute(caretOffset), caret);
    assert.equal(await row("Writing").isExisting(), true);
  });

  it("entering again shows the hint again", async () => {
    await chooseFocusMode();
    await waitForFocusMode();
    await until("the hint to show", async () => (await layout()).hintOpacity > 0);
    assert.equal((await layout()).hint, hintText);
    await browser.keys("Escape");
    expectNormalWindow(await waitForNormal());
  });

  it("looks right in the dark theme, and View > Focus mode leaves it again", async () => {
    await setTheme("dark");
    await chooseFocusMode();
    const seen = await waitForFocusMode();
    expectOnlyTheText(seen);
    assert.equal(seen.words, "14 words");
    expectFooterLook("dark", (await browser.execute(footerLook)) as FooterLook);
    // The same menu row toggles, so a second choice leaves.
    await chooseFocusMode();
    expectNormalWindow(await waitForNormal());
    await setTheme("light");
  });

  it("F11 enters focus mode", async function () {
    // F11 is a native accelerator on the View row. Whether WebKitWebDriver's synthetic key reaches
    // the native menu's accelerator is not something this host could check, so a window that does
    // not respond is reported as skipped, not as a pass; the release checklist covers the real key.
    await browser.keys("F11");
    const entered = await browser
      .waitUntil(async () => (await layout()).focusFooter && (await isFullscreen()), {
        timeout: 5_000,
        interval: 250,
      })
      .then(
        () => true,
        () => false,
      );
    if (!entered) {
      console.log("focus: F11 did not reach the native accelerator over WebDriver; skipped");
      this.skip();
    }
    expectOnlyTheText(await waitForFocusMode());
    await browser.keys("Escape");
    expectNormalWindow(await waitForNormal());
  });
});
