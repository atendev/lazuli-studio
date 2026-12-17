import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { BinderDto, NodeDto } from "./bindings";
import { SETTLE_MS } from "./focusMode";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});

const win = vi.hoisted(() => {
  const state = { fullscreen: false };
  const resized: (() => void)[] = [];
  return {
    state,
    resized,
    isFullscreen: async () => state.fullscreen,
    onResized: async (f: () => void) => {
      resized.push(f);
      return () => {};
    },
  };
});
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => win }));

import { ProjectWindow } from "./ProjectWindow";

const MOD = /Mac/i.test(navigator.platform) ? "Meta" : "Control";
const A: NodeDto = { id: "a", name: "A.md" };
const tree: BinderDto = { manuscript: [A], research: [], trash: [], missing: [] };
const view = () => ({ ...fake.aProject(), tree, restore: null });

const editor = () => page.getByRole("textbox", { name: "Document text" });
const hint = () => page.getByText("Esc to leave focus mode");
const binder = () => page.getByRole("complementary", { name: "Binder" });
const leaveButton = () => page.getByRole("button", { name: "Leave focus mode" });
const zone = () => page.getByTestId("focus-reveal-zone");
const footerStatus = () => document.querySelector(".focus-footer [role=status]") as HTMLElement;

async function resized() {
  for (const f of win.resized) f();
  await new Promise((done) => setTimeout(done, 20));
}

beforeEach(() => {
  fake.resetFakes();
  win.state.fullscreen = false;
  win.resized.length = 0;
  fake.commands.documentOpen.mockImplementation(async () => ({
    text: "one two three",
    hash: "h0",
  }));
  fake.commands.documentSave.mockResolvedValue({ result: "Saved", hash: "h1" });
});

async function open() {
  await render(
    <div style={{ height: 400 }}>
      <ProjectWindow view={view()} binderHidden={false} />
    </div>,
  );
  await page.getByRole("treeitem", { name: "A", exact: true }).click();
  await expect.element(editor()).toBeVisible();
  await userEvent.click(editor());
}

async function enter() {
  await fake.emit("menu-chosen", { action: "focus_mode" });
  await expect.element(hint()).toBeVisible();
}

test("the focus tokens are defined for the app and the hint fade is on the motion scale", async () => {
  await open();
  await enter();
  const root = getComputedStyle(document.documentElement);
  expect(root.getPropertyValue("--lz-focus-footer-height").trim()).toBe("32px");
  expect(root.getPropertyValue("--lz-focus-reveal-zone").trim()).toBe("8px");
  expect(root.getPropertyValue("--lz-duration-hint").trim()).toBe("240ms");
  const hintEl = document.querySelector(".focus-hint") as HTMLElement;
  expect(getComputedStyle(hintEl).transitionDuration).toBe("0.24s");
  expect(getComputedStyle(document.querySelector(".focus-footer") as HTMLElement).height).toBe(
    "32px",
  );
});

test("resting the pointer at the top edge shows a way out, and its button leaves", async () => {
  await open();
  await enter();
  expect(leaveButton().query()).toBeNull();
  await userEvent.hover(zone());
  await expect.element(leaveButton()).toBeVisible();
  await expect.element(page.getByText("A –", { exact: false })).toBeVisible();
  await leaveButton().click();
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(false));
  await expect.element(binder()).toBeVisible();
  expect(zone().query()).toBeNull();
});

test("the bar hides after the pointer leaves, stays while the pointer is on it, and keys never show it", async () => {
  await open();
  await enter();
  await userEvent.keyboard("{Alt}{Tab}");
  expect(leaveButton().query()).toBeNull();
  await userEvent.hover(zone());
  await expect.element(leaveButton()).toBeVisible();
  await userEvent.hover(leaveButton());
  await new Promise((done) => setTimeout(done, 900));
  await expect.element(leaveButton()).toBeVisible();
  await userEvent.hover(editor());
  await vi.waitFor(() => expect(leaveButton().query()).toBeNull(), { timeout: 2000 });
});

test("passing through the strip without resting does not show the bar", async () => {
  await open();
  await enter();
  await userEvent.hover(zone());
  await userEvent.hover(editor());
  await new Promise((done) => setTimeout(done, 400));
  expect(leaveButton().query()).toBeNull();
});

test("the bar overlays the text: nothing under it moves", async () => {
  await open();
  await enter();
  const top = () =>
    (document.querySelector(".cm-content") as HTMLElement).getBoundingClientRect().top;
  const before = top();
  await userEvent.hover(zone());
  await expect.element(leaveButton()).toBeVisible();
  expect(top()).toBe(before);
});

test("leaving full screen another way leaves focus mode without another command", async () => {
  await open();
  await enter();
  win.state.fullscreen = true;
  await resized();
  await expect.element(hint()).toBeVisible();
  win.state.fullscreen = false;
  await resized();
  await expect.element(binder()).toBeVisible();
  expect(hint().query()).toBeNull();
  expect(fake.commands.focusModeSet).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => expect(editor().element().contains(document.activeElement)).toBe(true));
});

test("a leave the writer asks for is not taken for an outside one", async () => {
  await open();
  await enter();
  win.state.fullscreen = true;
  await resized();
  let release: () => void = () => {};
  fake.commands.focusModeSet.mockImplementationOnce(
    () =>
      new Promise<null>((done) => {
        release = () => done(null);
      }),
  );
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenCalledTimes(2));
  win.state.fullscreen = false;
  await resized();
  expect(binder().query()).toBeNull();
  release();
  await expect.element(binder()).toBeVisible();
  expect(fake.commands.focusModeSet).toHaveBeenCalledTimes(2);
});

test("a resize before the window reports full screen does not leave focus mode", async () => {
  await open();
  await enter();
  await resized();
  await expect.element(hint()).toBeVisible();
  expect(binder().query()).toBeNull();
});

test("Esc that ends an IME composition does not leave focus mode", async () => {
  await open();
  await enter();
  editor()
    .element()
    .dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  await new Promise((done) => setTimeout(done, 50));
  expect(fake.commands.focusModeSet).toHaveBeenCalledTimes(1);
  await expect.element(hint()).toBeVisible();
});

test("the text column keeps its width through the change and is released once", async () => {
  await open();
  const content = () => document.querySelector(".cm-content") as HTMLElement;
  const widthBefore = content().getBoundingClientRect().width;
  await fake.emit("menu-chosen", { action: "focus_mode" });
  await expect.element(hint()).toBeVisible();
  const windowEl = document.querySelector(".window") as HTMLElement;
  expect(windowEl.dataset.pin).toBe("true");
  expect(content().getBoundingClientRect().width).toBeLessThanOrEqual(widthBefore + 1);
  await vi.waitFor(() => expect(windowEl.dataset.pin).toBeUndefined(), {
    timeout: SETTLE_MS + 2000,
  });
});

test("a failed save shows a cue in the focus footer, a saved one shows none", async () => {
  fake.commands.documentSave.mockRejectedValue({ kind: "Io" });
  await open();
  await enter();
  expect(footerStatus().textContent).toBe("");
  await userEvent.keyboard("!");
  await userEvent.keyboard(`{${MOD}>}s{/${MOD}}`);
  await expect.element(page.getByRole("dialog", { name: "Save failed" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(page.getByRole("dialog").query()).toBeNull());
  await vi.waitFor(() => expect(footerStatus().textContent).toBe("Not saved"));
  expect(footerStatus().dataset.saveState).toBe("failed");
  expect(getComputedStyle(footerStatus()).color).not.toBe(
    getComputedStyle(document.querySelector(".focus-footer") as HTMLElement).color,
  );
});
