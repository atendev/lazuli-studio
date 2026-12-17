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

type Mods = { ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean };

/** Sends a key to whatever has focus, the way the browser would. */
function dispatch(key: string, mods: Mods, type: "keydown" | "keyup") {
  const target = document.activeElement ?? document.body;
  const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true, ...mods });
  target.dispatchEvent(event);
  return event;
}

/** Lets React render what the key changed before the next key arrives. */
const settle = () => new Promise<void>((r) => setTimeout(r, 40));

async function press(key: string, mods: Mods = {}, type: "keydown" | "keyup" = "keydown") {
  const event = dispatch(key, mods, type);
  await settle();
  return event;
}

async function tap(key: string, mods: Mods = {}) {
  const down = dispatch(key, mods, "keydown");
  dispatch(key, mods, "keyup");
  await settle();
  return down;
}

const top = (name: string) => page.getByRole("menuitem", { name, exact: true });
const menuOf = (name: string) => page.getByRole("menu", { name, exact: true });

async function setup(props: { focusMode?: boolean; dialog?: boolean } = {}) {
  const view = await render(
    <div data-focus={props.focusMode ? "on" : undefined}>
      <WindowFrame title="My Novel" controls="all">
        <input aria-label="Name" />
        <textarea aria-label="Notes" defaultValue="hello" />
        <div contentEditable suppressContentEditableWarning data-testid="plain">
          x
        </div>
        {props.dialog ? (
          <Modal title="Name it" onCancel={() => {}}>
            <button type="button">OK</button>
          </Modal>
        ) : null}
      </WindowFrame>
    </div>,
  );
  await expect.element(top("File")).toBeVisible();
  return view;
}

beforeEach(async () => {
  fake.resetFakes();
  await page.viewport(900, 600);
});

test("the bar is a menubar with File, Edit, View and Help", async () => {
  await setup();
  await expect.element(page.getByRole("menubar", { name: "Application" })).toBeVisible();
  for (const name of ["File", "Edit", "View", "Help"]) {
    await expect.element(top(name)).toHaveAttribute("aria-haspopup", "menu");
    await expect.element(top(name)).toHaveAttribute("aria-expanded", "false");
  }
});

test("a click opens a menu with menuitems, and a second click closes it", async () => {
  await setup();
  await top("File").click();
  await expect.element(top("File")).toHaveAttribute("aria-expanded", "true");
  await expect.element(menuOf("File")).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: /^Save/ })).toBeVisible();
  await top("File").click();
  await expect.element(menuOf("File")).not.toBeInTheDocument();
});

test("a click on an item runs it through menu_invoke and closes the menu", async () => {
  await setup();
  await top("File").click();
  await page.getByRole("menuitem", { name: /^Save/ }).click();
  expect(fake.commands.menuInvoke).toHaveBeenCalledWith("save");
  await expect.element(menuOf("File")).not.toBeInTheDocument();
});

test("items that need a Project are disabled on the start screen", async () => {
  fake.commands.menuState.mockResolvedValue({ hasProject: false, theme: "system", recents: [] });
  await setup();
  await top("File").click();
  await expect
    .element(page.getByRole("menuitem", { name: /^Save/ }))
    .toHaveAttribute("aria-disabled", "true");
  await page.getByRole("menuitem", { name: /^Save/ }).click({ force: true });
  expect(fake.commands.menuInvoke).not.toHaveBeenCalled();
  await expect
    .element(page.getByRole("menuitem", { name: /^Quit/ }))
    .not.toHaveAttribute("aria-disabled");
});

test("Open Recent lists the run-time Projects and opens one by index", async () => {
  fake.commands.menuState.mockResolvedValue({
    hasProject: false,
    theme: "system",
    recents: ["My Novel", "Notes"],
  });
  await setup();
  await top("File").click();
  await page.getByRole("menuitem", { name: "Open Recent" }).hover();
  await page.getByRole("menuitem", { name: "Notes", exact: true }).click();
  expect(fake.commands.menuInvoke).toHaveBeenCalledWith("open_recent:1");
});

test("Theme is a submenu of radio items with the current one checked", async () => {
  fake.commands.menuState.mockResolvedValue({ hasProject: true, theme: "dark", recents: [] });
  await setup();
  await top("View").click();
  await page.getByRole("menuitem", { name: "Theme" }).hover();
  await expect
    .element(page.getByRole("menuitemradio", { name: "Dark" }))
    .toHaveAttribute("aria-checked", "true");
  await expect
    .element(page.getByRole("menuitemradio", { name: "Light" }))
    .toHaveAttribute("aria-checked", "false");
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  expect(fake.commands.menuInvoke).toHaveBeenCalledWith("theme_light");
});

test("Alt on its own focuses the bar, and Alt again leaves it", async () => {
  await setup();
  page.getByLabelText("Name").element().focus();
  await tap("Alt", { altKey: true });
  await expect.element(top("File")).toHaveFocus();
  await expect.element(top("File")).toHaveAttribute("aria-expanded", "false");
  await tap("Alt", { altKey: true });
  await expect.element(page.getByLabelText("Name")).toHaveFocus();
});

test("Alt with another key is not a bare Alt", async () => {
  await setup();
  await press("Alt", { altKey: true });
  await press("q", { altKey: true });
  await press("Alt", { altKey: true }, "keyup");
  await expect.element(top("File")).not.toHaveFocus();
});

test("F10 focuses the bar, and Escape gives focus back", async () => {
  await setup();
  page.getByLabelText("Name").element().focus();
  await tap("F10");
  await expect.element(top("File")).toHaveFocus();
  await tap("Escape");
  await expect.element(page.getByLabelText("Name")).toHaveFocus();
});

test("F10 while the bar holds focus leaves it, and the next F10 enters it again", async () => {
  await setup();
  page.getByLabelText("Name").element().focus();
  await tap("F10");
  await expect.element(top("File")).toHaveFocus();
  await tap("F10");
  await expect.element(top("File")).not.toHaveFocus();
  await expect.element(page.getByLabelText("Name")).toHaveFocus();
  await tap("F10");
  await expect.element(top("File")).toHaveFocus();
});

test("Alt+F opens File with the first item focused", async () => {
  await setup();
  const event = await press("f", { altKey: true });
  expect(event.defaultPrevented).toBe(true);
  await expect.element(menuOf("File")).toBeVisible();
  await expect.element(page.getByRole("menuitem", { name: /^New Project/ })).toHaveFocus();
});

test("arrows, Home and End move through a menu, and they wrap", async () => {
  await setup();
  await press("e", { altKey: true });
  await expect.element(page.getByRole("menuitem", { name: /^Undo/ })).toHaveFocus();
  await tap("ArrowDown");
  await expect.element(page.getByRole("menuitem", { name: /^Redo/ })).toHaveFocus();
  await tap("End");
  await expect.element(page.getByRole("menuitem", { name: /^Empty Trash/ })).toHaveFocus();
  await tap("ArrowDown");
  await expect.element(page.getByRole("menuitem", { name: /^Undo/ })).toHaveFocus();
  await tap("ArrowUp");
  await expect.element(page.getByRole("menuitem", { name: /^Empty Trash/ })).toHaveFocus();
  await tap("Home");
  await expect.element(page.getByRole("menuitem", { name: /^Undo/ })).toHaveFocus();
});

test("Left and Right move between menus and keep one open", async () => {
  await setup();
  await press("f", { altKey: true });
  await tap("ArrowRight");
  await expect.element(menuOf("Edit")).toBeVisible();
  await expect.element(menuOf("File")).not.toBeInTheDocument();
  await tap("ArrowLeft");
  await tap("ArrowLeft");
  await expect.element(menuOf("Help")).toBeVisible();
});

test("Right opens a submenu, Left closes it", async () => {
  await setup();
  await press("v", { altKey: true });
  await tap("ArrowDown");
  await tap("ArrowDown");
  await expect.element(page.getByRole("menuitem", { name: "Theme" })).toHaveFocus();
  await tap("ArrowRight");
  await expect.element(page.getByRole("menuitemradio", { name: "System" })).toHaveFocus();
  await tap("ArrowLeft");
  await expect.element(page.getByRole("menuitemradio", { name: "System" })).not.toBeInTheDocument();
  await expect.element(page.getByRole("menuitem", { name: "Theme" })).toHaveFocus();
});

test("Enter runs the focused item and returns focus to where it was", async () => {
  await setup();
  page.getByLabelText("Notes").element().focus();
  await press("f", { altKey: true });
  await tap("ArrowDown");
  await tap("ArrowDown");
  await tap("ArrowDown");
  await tap("Enter");
  expect(fake.commands.menuInvoke).toHaveBeenCalledWith("new_document");
  await expect.element(page.getByLabelText("Notes")).toHaveFocus();
});

test("Escape closes the submenu, then the menu, then the bar", async () => {
  await setup();
  page.getByLabelText("Name").element().focus();
  await press("v", { altKey: true });
  await tap("ArrowDown");
  await tap("ArrowDown");
  await tap("ArrowRight");
  await tap("Escape");
  await expect.element(page.getByRole("menuitemradio", { name: "System" })).not.toBeInTheDocument();
  await expect.element(menuOf("View")).toBeVisible();
  await tap("Escape");
  await expect.element(menuOf("View")).not.toBeInTheDocument();
  await expect.element(top("View")).toHaveFocus();
  await tap("Escape");
  await expect.element(page.getByLabelText("Name")).toHaveFocus();
});

test("a menu holds the typed keys while it is open", async () => {
  await setup();
  await press("f", { altKey: true });
  expect((await press("z")).defaultPrevented).toBe(true);
});

test("every shortcut in the table calls menu_invoke", async () => {
  await setup();
  await expect.element(top("File")).toBeVisible();
  const cases: [string, string, Mods][] = [
    ["new_project", "n", { ctrlKey: true, altKey: true }],
    ["open_project", "o", { ctrlKey: true }],
    ["new_document", "n", { ctrlKey: true }],
    ["new_folder", "N", { ctrlKey: true, shiftKey: true }],
    ["save", "s", { ctrlKey: true }],
    ["close_window", "w", { ctrlKey: true }],
    ["quit", "q", { ctrlKey: true }],
    ["undo", "z", { ctrlKey: true }],
    ["redo", "Z", { ctrlKey: true, shiftKey: true }],
    ["find", "f", { ctrlKey: true }],
    ["replace", "h", { ctrlKey: true }],
    ["rename", "F2", {}],
    ["focus_mode", "F11", {}],
    ["hide_binder", "\\", { ctrlKey: true }],
    ["zoom_in", "=", { ctrlKey: true }],
    ["zoom_in", "+", { ctrlKey: true, shiftKey: true }],
    ["zoom_out", "-", { ctrlKey: true }],
    ["zoom_reset", "0", { ctrlKey: true }],
  ];
  for (const [id, key, mods] of cases) {
    fake.commands.menuInvoke.mockClear();
    (document.activeElement as HTMLElement | null)?.blur();
    const event = await press(key, mods);
    expect(event.defaultPrevented, id).toBe(true);
    expect(fake.commands.menuInvoke, `${id} (${key})`).toHaveBeenCalledWith(id);
  }
  const accelerated = new Set<string>();
  for (const menu of fake.FAKE_MENU)
    for (const row of menu.rows)
      if (row.kind === "item" && row.item.accelerator && !row.item.native)
        accelerated.add(row.item.id);
  expect(new Set(cases.map(([id]) => id)), "a table shortcut has no case").toEqual(accelerated);
});

test("every item in the table is in the in-app menu and runs through menu_invoke", async () => {
  await setup();
  const nameOf = (label: string) =>
    new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s|$)`);
  let count = 0;
  for (const menu of fake.FAKE_MENU) {
    for (const row of menu.rows) {
      const items = row.kind === "item" ? [row.item] : row.kind === "theme" ? row.items : [];
      for (const it of items) {
        fake.commands.menuInvoke.mockClear();
        await top(menu.label).click();
        if (row.kind === "theme") await page.getByRole("menuitem", { name: row.label }).hover();
        const entry =
          row.kind === "theme"
            ? page.getByRole("menuitemradio", { name: nameOf(it.label) })
            : page.getByRole("menuitem", { name: nameOf(it.label) });
        await entry.click();
        expect(fake.commands.menuInvoke, `${menu.label} > ${it.label}`).toHaveBeenCalledWith(it.id);
        count++;
      }
    }
  }
  expect(count).toBeGreaterThanOrEqual(20);
});

test("Cut, Copy and Paste are left to the focused field", async () => {
  await setup();
  page.getByLabelText("Name").element().focus();
  for (const key of ["x", "c", "v"]) {
    const event = await press(key, { ctrlKey: true });
    expect(event.defaultPrevented).toBe(false);
  }
  expect(fake.commands.menuInvoke).not.toHaveBeenCalled();
});

test("Cut, Copy and Paste from the menu run with focus back in the field", async () => {
  await setup();
  const field = page.getByLabelText("Name");
  field.element().focus();
  let focusedAtInvoke: Element | null = null;
  fake.commands.menuInvoke.mockImplementation(async () => {
    focusedAtInvoke = document.activeElement;
    return null;
  });
  await press("e", { altKey: true });
  await page.getByRole("menuitem", { name: /^Cut/ }).click();
  expect(fake.commands.menuInvoke).toHaveBeenCalledWith("cut");
  expect(focusedAtInvoke).toBe(field.element());
});

test("Undo and Redo stay with a plain text field, and go to the document elsewhere", async () => {
  await setup();
  page.getByLabelText("Name").element().focus();
  expect((await press("z", { ctrlKey: true })).defaultPrevented).toBe(false);
  page.getByLabelText("Notes").element().focus();
  expect((await press("Z", { ctrlKey: true, shiftKey: true })).defaultPrevented).toBe(false);
  expect(fake.commands.menuInvoke).not.toHaveBeenCalled();
  (document.activeElement as HTMLElement | null)?.blur();
  await press("z", { ctrlKey: true });
  expect(fake.commands.menuInvoke).toHaveBeenCalledWith("undo");
});

test("an editor or a field that already handled the key keeps it", async () => {
  await setup();
  const field = page.getByLabelText("Name").element();
  field.addEventListener("keydown", (e) => e.preventDefault());
  field.focus();
  await press("s", { ctrlKey: true });
  expect(fake.commands.menuInvoke).not.toHaveBeenCalled();
});

test("with a dialog open the menus are dimmed, do not open and keep Project shortcuts out", async () => {
  await setup({ dialog: true });
  await expect.element(page.getByRole("menubar")).toHaveAttribute("data-dim", "true");
  await press("f", { altKey: true });
  await tap("F10");
  await tap("Alt", { altKey: true });
  await expect.element(menuOf("File")).not.toBeInTheDocument();
  expect(document.activeElement).not.toBe(top("File").element());
  await press("s", { ctrlKey: true });
  expect(fake.commands.menuInvoke).not.toHaveBeenCalledWith("save");
});

test("a dialog that opens closes an open menu", async () => {
  const view = await setup();
  await top("File").click();
  await expect.element(menuOf("File")).toBeVisible();
  await view.rerender(
    <div>
      <WindowFrame title="My Novel" controls="all">
        <Modal title="Name it" onCancel={() => {}}>
          <button type="button">OK</button>
        </Modal>
      </WindowFrame>
    </div>,
  );
  await expect.element(menuOf("File")).not.toBeInTheDocument();
});

test("in focus mode Alt, Alt+F and F10 do nothing", async () => {
  await setup({ focusMode: true });
  await tap("Alt", { altKey: true });
  expect((await press("f", { altKey: true })).defaultPrevented).toBe(false);
  expect((await tap("F10")).defaultPrevented).toBe(false);
  await expect.element(top("File")).not.toHaveFocus();
  await expect.element(menuOf("File")).not.toBeInTheDocument();
});

test("ArrowUp after a mouse open goes to the last item", async () => {
  await setup();
  await top("File").click();
  await press("ArrowUp");
  await expect.element(page.getByRole("menuitem", { name: /^Quit/ })).toHaveFocus();
});

test("a click opens a submenu even after the keyboard moved through the menu", async () => {
  await setup();
  await press("F10");
  await press("ArrowRight");
  await press("ArrowRight");
  await press("ArrowDown");
  await page.getByRole("menuitem", { name: "Theme" }).click();
  await expect.element(page.getByRole("menuitemradio", { name: "Light" })).toBeVisible();
});

test("a pointer parked over the bar does not steer a menu the keyboard opened", async () => {
  await setup();
  await press("F10");
  await press("ArrowRight");
  await press("ArrowRight");
  await press("ArrowDown");
  // WebKit fires mouseenter at a parked pointer when the layout changes under it.
  top("File")
    .element()
    .dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body }));
  await settle();
  await expect.element(menuOf("View")).toBeVisible();
  await expect.element(menuOf("File")).not.toBeInTheDocument();
});
