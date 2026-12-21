import { beforeEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    close: async () => {},
    minimize: async () => {},
    toggleMaximize: async () => {},
    isMaximized: async () => false,
    isFullscreen: async () => false,
    isFocused: async () => true,
    onResized: async () => () => {},
    onFocusChanged: async () => () => {},
  }),
}));

import { Modal } from "./Modal";
import { WindowFrame } from "./TitleBar";

const settle = (ms = 40) => new Promise<void>((r) => setTimeout(r, ms));

function key(k: string, mods: Partial<KeyboardEventInit> = {}, type = "keydown") {
  const target = document.activeElement ?? document.body;
  target.dispatchEvent(
    new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, ...mods }),
  );
}
async function tap(k: string, mods: Partial<KeyboardEventInit> = {}) {
  key(k, mods);
  key(k, mods, "keyup");
  await settle();
}

/** What a pointer arriving on `to` from `from` looks like to React's mouseenter. */
function pointerTo(to: Element, from: Element | null = null) {
  from?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: to }));
  to.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: from }));
}

const top = (name: string) => page.getByRole("menuitem", { name, exact: true });
const menuOf = (name: string) => page.getByRole("menu", { name, exact: true });
const row = (name: string | RegExp) => page.getByRole("menuitem", { name });
const lit = (scope: Element = document.body) => [...scope.querySelectorAll("[data-active]")];
const bg = (el: Element) => getComputedStyle(el).backgroundColor;
const clear = "rgba(0, 0, 0, 0)";

async function setup(dialog = false) {
  const view = await render(
    <WindowFrame title="My Novel" controls="all">
      <input aria-label="Name" />
      {dialog ? (
        <Modal title="Name it" onCancel={() => {}}>
          <button type="button">OK</button>
        </Modal>
      ) : null}
    </WindowFrame>,
  );
  await expect.element(top("File")).toBeVisible();
  // WebKit fires a hover under the real cursor when the DOM changes, so park it off the menu bar.
  if (!dialog) await page.getByRole("textbox", { name: "Name" }).hover();
  return view;
}

beforeEach(async () => {
  fake.resetFakes();
  await page.viewport(900, 600);
});

test("one row is lit at a time, whether the pointer or the keyboard put it there", async () => {
  await setup();
  await top("File").click();
  pointerTo(row(/^Save/).element());
  await settle();
  const popup = menuOf("File").element();
  expect(lit(popup).map((e) => e.textContent)).toEqual([expect.stringMatching(/^Save/)]);
  pointerTo(row(/^Quit/).element(), row(/^Save/).element());
  await settle();
  expect(lit(popup).map((e) => e.textContent)).toEqual([expect.stringMatching(/^Quit/)]);
  expect(bg(row(/^Quit/).element())).not.toBe(clear);
  expect(bg(row(/^Save/).element())).toBe(clear);

  await tap("ArrowUp");
  expect(lit(popup)).toHaveLength(1);
  expect(row(/^Close Window/).element()).toBe(lit(popup)[0]);
  expect(bg(row(/^Quit/).element())).toBe(clear);
});

test("a menu opened by key lights only the keyboard row", async () => {
  await setup();
  key("f", { altKey: true });
  await settle();
  const popup = menuOf("File").element();
  expect(lit(popup)).toHaveLength(1);
  expect(lit(popup)[0]).toBe(row(/^New Project/).element());
  await tap("ArrowDown");
  expect(lit(popup)).toHaveLength(1);
  expect(lit(popup)[0]).toBe(row(/^Open Project/).element());
});

test("the pointer leaving the popup unlights its row", async () => {
  await setup();
  await top("File").click();
  pointerTo(row(/^Save/).element());
  await settle();
  const tb = menuOf("File").element().closest(".tb-menu") as Element;
  tb.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
  await settle();
  expect(lit(tb)).toHaveLength(0);
});

test("a disabled row takes no fill from the pointer and shows a default cursor", async () => {
  fake.commands.menuState.mockResolvedValue({ hasProject: false, theme: "system", recents: [] });
  await setup();
  await top("File").click();
  const save = row(/^Save/).element();
  pointerTo(save);
  await settle();
  expect(save.getAttribute("aria-disabled")).toBe("true");
  expect(save.hasAttribute("data-active")).toBe(false);
  expect(bg(save)).toBe(clear);
  expect(getComputedStyle(save).cursor).toBe("default");
  expect(getComputedStyle(save).opacity).toBe("1");
  expect(getComputedStyle(save).color).not.toBe(getComputedStyle(row(/^Quit/).element()).color);
});

test("the keyboard can still land on a disabled row, and it shows the fill", async () => {
  fake.commands.menuState.mockResolvedValue({ hasProject: false, theme: "system", recents: [] });
  await setup();
  key("f", { altKey: true });
  await settle();
  for (let i = 0; i < 3; i++) await tap("ArrowDown");
  const popup = menuOf("File").element();
  expect(lit(popup)[0]).toBe(row(/^New Document/).element());
  expect(bg(lit(popup)[0] as Element)).not.toBe(clear);
});

test("an armed label (F10) has the active fill and follows the arrow keys", async () => {
  await setup();
  const file = top("File").element();
  const edit = top("Edit").element();
  const base = bg(file);
  await tap("F10");
  expect(file.hasAttribute("data-armed")).toBe(true);
  const armed = bg(file);
  expect(armed).not.toBe(base);
  const active = getComputedStyle(document.documentElement).getPropertyValue("--lz-bg-active");
  expect(active).not.toBe("");
  await tap("ArrowRight");
  expect(file.hasAttribute("data-armed")).toBe(false);
  expect(edit.hasAttribute("data-armed")).toBe(true);
  expect(bg(edit)).toBe(armed);
  await tap("ArrowLeft");
  expect(bg(edit)).not.toBe(armed);
});

test("the popup waits for the menu state, so the first paint has the right rows", async () => {
  let resolve: (v: { hasProject: boolean; theme: "system"; recents: string[] }) => void = () => {};
  fake.commands.menuState.mockReturnValue(new Promise((r) => (resolve = r)));
  await setup();
  expect(fake.commands.menuState).toHaveBeenCalled();
  await top("File").click();
  await settle();
  await expect.element(menuOf("File")).not.toBeInTheDocument();
  const seen: (string | null)[] = [];
  const watch = new MutationObserver(() => {
    const save = [...document.querySelectorAll('[role="menuitem"]')].find((e) =>
      e.textContent?.startsWith("Save"),
    );
    if (save) seen.push(save.getAttribute("aria-disabled"));
  });
  watch.observe(document.body, { subtree: true, childList: true, attributes: true });
  resolve({ hasProject: true, theme: "system", recents: ["My Novel"] });
  await expect.element(menuOf("File")).toBeVisible();
  watch.disconnect();
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.every((v) => v === null)).toBe(true);
});

test("a letter in an open menu moves to the next row that starts with it", async () => {
  await setup();
  key("f", { altKey: true });
  await settle();
  await tap("q");
  await expect.element(row(/^Quit/)).toHaveFocus();
  await tap("n");
  await expect.element(row(/^New Project/)).toHaveFocus();
  await tap("n");
  await expect.element(row(/^New Document/)).toHaveFocus();
  await tap("z");
  await expect.element(row(/^New Document/)).toHaveFocus();
});

test("a submenu stays open while the pointer crosses a sibling row on its way to it", async () => {
  await setup();
  await top("View").click();
  const theme = row("Theme").element();
  pointerTo(theme);
  await settle();
  await expect.element(page.getByRole("menuitemradio", { name: "Light" })).toBeVisible();
  const zoom = row(/^Zoom in/).element();
  pointerTo(zoom, theme);
  const light = page.getByRole("menuitemradio", { name: "Light" }).element();
  pointerTo(light, zoom);
  await settle(300);
  await expect.element(page.getByRole("menuitemradio", { name: "Light" })).toBeVisible();
  expect(lit(menuOf("Theme").element())).toEqual([light]);
});

test("a pointer that stays on the sibling row takes the menu over after the pause", async () => {
  await setup();
  await top("View").click();
  const theme = row("Theme").element();
  pointerTo(theme);
  await settle();
  const zoom = row(/^Zoom in/).element();
  pointerTo(zoom, theme);
  await settle(300);
  await expect.element(page.getByRole("menuitemradio", { name: "Light" })).not.toBeInTheDocument();
  expect(lit(menuOf("View").element())).toEqual([zoom]);
});

test("a tall popup scrolls inside a short window and stays on screen", async () => {
  await page.viewport(900, 240);
  await setup();
  await top("Edit").click();
  const popup = menuOf("Edit").element();
  await settle();
  expect(popup.scrollHeight).toBeGreaterThan(popup.clientHeight);
  expect(popup.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
  expect(getComputedStyle(popup).overflowY).toBe("auto");
});

test("a submenu stays inside a narrow, short window (the flip itself is in placeSubmenu)", async () => {
  await page.viewport(330, 300);
  await setup();
  await top("View").click();
  pointerTo(row("Theme").element());
  await settle();
  const sub = menuOf("Theme").element().getBoundingClientRect();
  expect(sub.left).toBeGreaterThanOrEqual(0);
  expect(sub.right).toBeLessThanOrEqual(window.innerWidth);
  expect(sub.bottom).toBeLessThanOrEqual(window.innerHeight);
});

test("rows share one height token, kbd uses tabular numbers and the chevron is an svg", async () => {
  await setup();
  await top("View").click();
  const token = getComputedStyle(document.documentElement).getPropertyValue("--lz-row-height");
  expect(token.trim()).toBe("28px");
  for (const name of [/^Focus mode/, "Theme"])
    expect(row(name).element().getBoundingClientRect().height).toBe(28);
  expect(top("View").element().getBoundingClientRect().height).toBe(28);
  const kbd = row(/^Focus mode/)
    .element()
    .querySelector("kbd") as Element;
  expect(getComputedStyle(kbd).fontVariantNumeric).toContain("tabular-nums");
  const chev = row("Theme").element().querySelector(".mi-chev") as Element;
  expect(chev.querySelector("svg")).not.toBeNull();
  expect(getComputedStyle(chev).color).toBe(getComputedStyle(kbd).color);
});

test("the bar fades to the dim opacity when a dialog opens instead of jumping", async () => {
  const view = await setup();
  const bar = page.getByRole("menubar").element();
  const style = getComputedStyle(bar);
  expect(style.transitionProperty).toContain("opacity");
  expect(style.transitionDuration).not.toBe("0s");
  await view.rerender(
    <WindowFrame title="My Novel" controls="all">
      <Modal title="Name it" onCancel={() => {}}>
        <button type="button">OK</button>
      </Modal>
    </WindowFrame>,
  );
  await expect.element(page.getByRole("menubar")).toHaveAttribute("data-dim", "true");
  await settle(300);
  expect(getComputedStyle(bar).opacity).toBe("0.45");
});

function moveOver(el: Element, x: number, y: number) {
  el.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: x, clientY: y }));
}

test("in keyboard mode the first popup row the pointer enters from outside lights at once", async () => {
  await setup();
  key("f", { altKey: true });
  await settle();
  const popup = menuOf("File").element();
  expect(lit(popup)[0]).toBe(row(/^New Project/).element());
  moveOver(document.body, 700, 500);
  const save = row(/^Save/).element();
  const r = save.getBoundingClientRect();
  pointerTo(save);
  moveOver(save, r.left + 5, r.top + 5);
  await settle();
  expect(lit(popup)).toEqual([save]);
  const quit = row(/^Quit/).element();
  pointerTo(quit, save);
  await settle();
  expect(lit(popup)).toEqual([quit]);
});

test("the first pointer move ever, landing on a popup row, lights it", async () => {
  await setup();
  key("f", { altKey: true });
  await settle();
  const quit = row(/^Quit/).element();
  moveOver(quit, 20, 20);
  await settle();
  expect(lit(menuOf("File").element())).toEqual([quit]);
});

test("a pointer that has not moved leaves the keyboard row lit", async () => {
  await setup();
  key("f", { altKey: true });
  await settle();
  moveOver(document.body, 700, 500);
  await settle();
  const save = row(/^Save/).element();
  moveOver(save, 700, 500);
  await settle();
  expect(lit(menuOf("File").element())).toEqual([row(/^New Project/).element()]);
});

test("with a submenu open by key, the first row the pointer enters lights without the grace wait", async () => {
  await setup();
  key("v", { altKey: true });
  await settle();
  await tap("ArrowDown");
  await tap("ArrowDown");
  await tap("ArrowRight");
  await expect.element(page.getByRole("menuitemradio", { name: "Light" })).toBeVisible();
  moveOver(document.body, 700, 500);
  const zoom = row(/^Zoom in/).element();
  moveOver(zoom, 20, 20);
  await settle(40);
  expect(lit(menuOf("View").element())).toEqual([zoom]);
});
