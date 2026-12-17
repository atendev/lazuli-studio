import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { BinderDto } from "./bindings";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});

const win = vi.hoisted(() => {
  const state = { maximized: false, fullscreen: false, focused: true };
  const listeners: { resized: (() => void)[]; focus: ((e: { payload: boolean }) => void)[] } = {
    resized: [],
    focus: [],
  };
  return {
    state,
    listeners,
    close: vi.fn(async () => {}),
    minimize: vi.fn(async () => {}),
    toggleMaximize: vi.fn(async () => {}),
    isMaximized: async () => state.maximized,
    isFullscreen: async () => state.fullscreen,
    isFocused: async () => state.focused,
    onResized: async (f: () => void) => {
      listeners.resized.push(f);
      return () => {};
    },
    onFocusChanged: async (f: (e: { payload: boolean }) => void) => {
      listeners.focus.push(f);
      return () => {};
    },
  };
});
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => win }));

import { About } from "./About";
import { Modal } from "./Modal";
import { ProjectWindow } from "./ProjectWindow";
import { ShortcutHelp } from "./ShortcutHelp";
import { WindowFrame } from "./TitleBar";

const frame = () => document.querySelector(".frame") as HTMLElement;
const bar = () => document.querySelector(".titlebar") as HTMLElement;
const box = (selector: string) =>
  (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
const button = (name: string) => page.getByRole("button", { name, exact: true });

beforeEach(async () => {
  fake.resetFakes();
  Object.assign(win.state, { maximized: false, fullscreen: false, focused: true });
  win.listeners.resized.length = 0;
  win.listeners.focus.length = 0;
  win.close.mockClear();
  win.minimize.mockClear();
  win.toggleMaximize.mockClear();
  await page.viewport(900, 600);
});

function shell(title: string, controls: "all" | "close", children = <div />) {
  return render(
    <div style={{ height: 320 }}>
      <WindowFrame title={title} controls={controls}>
        {children}
      </WindowFrame>
    </div>,
  );
}

test("only a project window's bar passes a double-click on to Tauri's drag script", async () => {
  const seen = vi.fn((e: MouseEvent) => e.detail);
  document.addEventListener("mousedown", seen);
  const press = () => {
    for (const detail of [1, 2]) {
      const event = new MouseEvent("mousedown", { bubbles: true, detail });
      document.querySelector(".tb-name")?.dispatchEvent(event);
    }
    return seen.mock.results.splice(0).map((r) => r.value);
  };
  try {
    const small = await shell("About Lazuli", "close");
    expect(press()).toEqual([1]);
    await small.unmount();
    await shell("My Novel", "all");
    expect(press()).toEqual([1, 2]);
  } finally {
    document.removeEventListener("mousedown", seen);
  }
});

test("a project window has minimise, maximise and close", async () => {
  await shell("My Novel", "all");
  await button("Minimise").click();
  await button("Maximise").click();
  await button("Close").click();
  expect(win.minimize).toHaveBeenCalledOnce();
  expect(win.toggleMaximize).toHaveBeenCalledOnce();
  expect(win.close).toHaveBeenCalledOnce();
});

test("About and Keyboard Shortcuts have only close", async () => {
  await shell("About Lazuli", "close");
  await expect.element(button("Close")).toBeVisible();
  expect(button("Minimise").query()).toBeNull();
  expect(button("Maximise").query()).toBeNull();
});

test("the bar is 38px, and the bar, menus' place and name drag the window", async () => {
  await shell("My Novel", "all");
  expect(bar().getBoundingClientRect().height).toBe(38);
  for (const selector of [".titlebar", ".tb-menus", ".tb-name"]) {
    expect(document.querySelector(selector)?.hasAttribute("data-tauri-drag-region")).toBe(true);
  }
});

test("maximising turns the button into Restore and drops the rounded edge", async () => {
  await shell("My Novel", "all");
  await expect.element(button("Maximise")).toBeVisible();
  expect(getComputedStyle(frame()).borderTopLeftRadius).toBe("12px");
  win.state.maximized = true;
  for (const f of win.listeners.resized) f();
  await expect.element(button("Restore")).toBeVisible();
  expect(getComputedStyle(frame()).borderTopLeftRadius).toBe("0px");
});

test("a full screen window has square corners and no edge", async () => {
  win.state.fullscreen = true;
  await shell("My Novel", "all");
  await expect.poll(() => getComputedStyle(frame()).borderTopLeftRadius).toBe("0px");
});

test("an unfocused window dims the name and controls", async () => {
  await shell("My Novel", "all");
  await expect.poll(() => win.listeners.focus.length).toBe(1);
  const name = document.querySelector(".tb-name") as HTMLElement;
  const lit = getComputedStyle(name).color;
  for (const f of win.listeners.focus) f({ payload: false });
  await expect.poll(() => bar().dataset.unfocused).toBe("true");
  expect(getComputedStyle(name).color).not.toBe(lit);
});

test("Escape closes About", async () => {
  await shell("About Lazuli", "close", <About />);
  await userEvent.keyboard("{Escape}");
  expect(win.close).toHaveBeenCalledOnce();
});

test("Escape closes Keyboard Shortcuts", async () => {
  await shell("Keyboard Shortcuts", "close", <ShortcutHelp />);
  await userEvent.keyboard("{Escape}");
  expect(win.close).toHaveBeenCalledOnce();
});

test("a dialog's scrim starts below the bar, so the window can still be closed", async () => {
  await shell(
    "My Novel",
    "all",
    <Modal title="Name it" onCancel={() => {}}>
      <p>Body</p>
    </Modal>,
  );
  expect(box(".scrim").top).toBe(bar().getBoundingClientRect().bottom);
  await button("Close").click();
  expect(win.close).toHaveBeenCalledOnce();
});

test("at 480px a long name is cut, and the menus' place, controls and drag area fit", async () => {
  await page.viewport(480, 320);
  const long = "The Extraordinarily Long Chronicle of the Lapis Cartographers, Volume Two";
  await shell(long, "all");
  const name = document.querySelector(".tb-name") as HTMLElement;
  expect(getComputedStyle(name).textOverflow).toBe("ellipsis");
  expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  expect(box(".tb-menus").width).toBeGreaterThanOrEqual(184);
  expect(box(".tb-name").width).toBeGreaterThanOrEqual(100);
  expect(box(".tb-controls").width).toBe(126);
  expect(box(".tb-name").right).toBeLessThanOrEqual(box(".tb-controls").left);
  expect(box(".tb-controls").right).toBeLessThanOrEqual(480);
});

test("focus mode hides the bar and edge, and Escape brings both back", async () => {
  const tree: BinderDto = { manuscript: [], research: [], trash: [], missing: [] };
  await shell(
    "My Novel",
    "all",
    <ProjectWindow view={{ ...fake.aProject(), tree, restore: null }} binderHidden={false} />,
  );
  await expect.element(button("Close")).toBeVisible();
  await fake.emit("menu-chosen", { action: "focus_mode" });
  await expect.poll(() => getComputedStyle(bar()).display).toBe("none");
  expect(getComputedStyle(frame()).borderTopLeftRadius).toBe("0px");
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => getComputedStyle(bar()).display).toBe("grid");
  expect(getComputedStyle(frame()).borderTopLeftRadius).toBe("12px");
  expect(win.close).not.toHaveBeenCalled();
});

test("a Document name leads the Project name, and a dot marks unsaved changes", async () => {
  const view = await render(
    <WindowFrame title="My Novel" doc={{ name: "Chapter 1", edited: false }} controls="all">
      <div />
    </WindowFrame>,
  );
  const name = document.querySelector(".tb-name") as HTMLElement;
  expect(name.textContent).toBe("Chapter 1 \u2013 My Novel");
  expect(name.title).toBe("Chapter 1 \u2013 My Novel");
  expect(name.querySelector(".tb-edited")).toBeNull();
  await view.rerender(
    <WindowFrame title="My Novel" doc={{ name: "Chapter 1", edited: true }} controls="all">
      <div />
    </WindowFrame>,
  );
  expect(name.querySelector(".tb-edited")).not.toBeNull();
});

test("a long Document name shrinks before the Project name does", async () => {
  await page.viewport(640, 320);
  await render(
    <WindowFrame
      title="My Novel"
      doc={{
        name: "The Extraordinarily Long Chapter Title of the Lapis Cartographers",
        edited: false,
      }}
      controls="all"
    >
      <div />
    </WindowFrame>,
  );
  const doc = document.querySelector(".tb-doc") as HTMLElement;
  const proj = document.querySelector(".tb-proj") as HTMLElement;
  expect(doc.scrollWidth).toBeGreaterThan(doc.clientWidth);
  expect(proj.clientWidth).toBeGreaterThanOrEqual(proj.scrollWidth * 0.8);
});

test("at 480px the Document name and its edited dot keep room beside a long Project name", async () => {
  await page.viewport(480, 320);
  await render(
    <WindowFrame
      title="The Extraordinarily Long Project Name of the Cartographers"
      doc={{ name: "Chapter One", edited: true }}
      controls="all"
    >
      <div />
    </WindowFrame>,
  );
  const doc = document.querySelector(".tb-doc") as HTMLElement;
  const dot = document.querySelector(".tb-edited") as HTMLElement;
  expect(doc.clientWidth).toBeGreaterThan(0);
  expect(dot.getBoundingClientRect().width).toBe(6);
});

test("the name is centred in the bar without a line-height", async () => {
  await shell("My Novel", "all");
  const name = document.querySelector(".tb-name") as HTMLElement;
  expect(getComputedStyle(name).lineHeight).not.toBe("37px");
  const bar = document.querySelector(".titlebar") as HTMLElement;
  const b = bar.getBoundingClientRect();
  const inner = b.height - 1;
  const n = name.getBoundingClientRect();
  expect(Math.abs(n.top - b.top + n.height / 2 - inner / 2)).toBeLessThanOrEqual(0.5);
});
