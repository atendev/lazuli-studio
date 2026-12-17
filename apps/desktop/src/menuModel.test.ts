import { expect, test } from "vitest";
import scope from "../../../docs/v010-scope.md?raw";
import type { MenuDto } from "./bindings";
import { MENU_ACTION_OWNER } from "./menuActions";
import {
  displayAccelerator,
  type Entry,
  fieldKeepsKey,
  flatItems,
  matchesAccelerator,
  mnemonicOf,
  type Nav,
  navReduce,
  parseAccelerator,
  placeSubmenu,
  typeAheadIndex,
} from "./menuModel";
import { FAKE_MENU } from "./test-support/fakeBindings";

const key = (k: string, mods: Partial<KeyboardEvent> = {}) => ({
  key: k,
  code: "",
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
});

test("parseAccelerator reads modifiers and the key, including a trailing plus", () => {
  expect(parseAccelerator("CmdOrCtrl+Shift+Z")).toEqual({
    ctrl: true,
    shift: true,
    alt: false,
    key: "z",
  });
  expect(parseAccelerator("CmdOrCtrl+Alt+N")).toMatchObject({ ctrl: true, alt: true, key: "n" });
  expect(parseAccelerator("F11")).toEqual({ ctrl: false, shift: false, alt: false, key: "f11" });
  expect(parseAccelerator("Ctrl++")).toMatchObject({ ctrl: true, key: "+" });
});

test("a letter accelerator needs the exact modifiers, and the physical key covers other layouts", () => {
  const save = parseAccelerator("CmdOrCtrl+S");
  expect(matchesAccelerator(save, key("s", { ctrlKey: true }))).toBe(true);
  expect(matchesAccelerator(save, key("S", { ctrlKey: true, shiftKey: true }))).toBe(false);
  expect(matchesAccelerator(save, key("s"))).toBe(false);
  expect(matchesAccelerator(save, key("s", { ctrlKey: true, metaKey: true }))).toBe(false);
  expect(matchesAccelerator(save, key("ы", { ctrlKey: true, code: "KeyS" }))).toBe(true);
  // AZERTY: Ctrl+A sits on KeyQ and Ctrl+Z on KeyW, and neither is Quit or Close Window.
  const quit = parseAccelerator("CmdOrCtrl+Q");
  const close = parseAccelerator("CmdOrCtrl+W");
  expect(matchesAccelerator(quit, key("a", { ctrlKey: true, code: "KeyQ" }))).toBe(false);
  expect(matchesAccelerator(close, key("z", { ctrlKey: true, code: "KeyW" }))).toBe(false);
  expect(matchesAccelerator(quit, key("q", { ctrlKey: true, code: "KeyA" }))).toBe(true);
  // Dvorak: Ctrl+' sits on KeyQ and Ctrl+, on KeyW.
  expect(matchesAccelerator(quit, key("'", { ctrlKey: true, code: "KeyQ" }))).toBe(false);
  expect(matchesAccelerator(close, key(",", { ctrlKey: true, code: "KeyW" }))).toBe(false);
  const redo = parseAccelerator("CmdOrCtrl+Shift+Z");
  expect(matchesAccelerator(redo, key("Z", { ctrlKey: true, shiftKey: true }))).toBe(true);
  expect(matchesAccelerator(redo, key("z", { ctrlKey: true }))).toBe(false);
});

test("Zoom in matches Ctrl+= and Ctrl+Shift+=, which types a plus", () => {
  const zoom = parseAccelerator("CmdOrCtrl+=");
  expect(matchesAccelerator(zoom, key("=", { ctrlKey: true }))).toBe(true);
  expect(matchesAccelerator(zoom, key("+", { ctrlKey: true, shiftKey: true }))).toBe(true);
  expect(matchesAccelerator(zoom, key("-", { ctrlKey: true }))).toBe(false);
});

test("the hint shows Ctrl for CmdOrCtrl, and the mnemonic is the first letter", () => {
  expect(displayAccelerator("CmdOrCtrl+Shift+N")).toBe("Ctrl+Shift+N");
  expect(mnemonicOf("File")).toBe("f");
});

test("only Undo and Redo stay with a plain text field, never with the editor", () => {
  const input = document.createElement("input");
  expect(fieldKeepsKey("undo", input)).toBe(true);
  expect(fieldKeepsKey("redo", document.createElement("textarea"))).toBe(true);
  expect(fieldKeepsKey("save", input)).toBe(false);
  const editor = document.createElement("div");
  editor.className = "cm-editor";
  const content = document.createElement("div");
  content.contentEditable = "true";
  editor.append(content);
  document.body.append(editor);
  Object.defineProperty(content, "isContentEditable", { value: true });
  expect(fieldKeepsKey("undo", content)).toBe(false);
  editor.remove();
});

/** The `menu:` and `rust:` ids of the table in `docs/v010-scope.md`. */
function scopeIds(handler: "menu" | "rust"): string[] {
  const ids: string[] = [];
  for (const line of scope.split("\n")) {
    const m = line.match(new RegExp(`^\\|[^|]*\\|[^|]*\\|[^|]*\\|\\s*${handler}: (\\w+)\\s*\\|`));
    if (m?.[1]) ids.push(m[1]);
  }
  return ids;
}

test("every `menu:` item of the scope table has an owner on the page, and no owner is extra", () => {
  const ids = scopeIds("menu").sort();
  expect(ids.length).toBeGreaterThan(10);
  expect(Object.keys(MENU_ACTION_OWNER).sort()).toEqual(ids);
});

test("every item of the scope table is in the table the page draws, and the page has no extra", () => {
  const wanted = [...scopeIds("menu"), ...scopeIds("rust")]
    .filter((id) => id !== "open_recent")
    .sort();
  const items = flatItems(FAKE_MENU as MenuDto[]).map((f) => f.item.id);
  // Cut, Copy and Paste are `native` in the scope table.
  expect(items.filter((id) => !["cut", "copy", "paste"].includes(id)).sort()).toEqual(wanted);
});

const entry = (id: string, over: Partial<Entry> = {}): Entry => ({
  key: id,
  id,
  label: id,
  disabled: false,
  ...over,
});
const entries: Entry[] = [
  entry("a"),
  entry("b", { disabled: true }),
  entry("", { label: "Theme", sub: [entry("light"), entry("dark")] }),
];
const ctx = { entries, topCount: 4 };
const nav = (over: Partial<Nav> = {}): Nav => ({
  top: 1,
  open: true,
  item: 0,
  sub: null,
  kbd: true,
  ...over,
});
const keyEvent = (k: string, mods: Partial<KeyboardEvent> = {}) => ({
  key: k,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
});
const press = (cur: Nav, k: string, mods: Partial<KeyboardEvent> = {}) =>
  navReduce(cur, keyEvent(k, mods), ctx);

test("navReduce walks the entries and wraps at both ends", () => {
  expect(press(nav({ item: 0 }), "ArrowUp")).toMatchObject({ kind: "go", nav: { item: 2 } });
  expect(press(nav({ item: 2 }), "ArrowDown")).toMatchObject({ kind: "go", nav: { item: 0 } });
  expect(press(nav({ item: 1 }), "Home")).toMatchObject({ nav: { item: 0 } });
  expect(press(nav({ item: 0 }), "End")).toMatchObject({ nav: { item: 2 } });
});

test("navReduce moves between menus from the bar and from an open menu", () => {
  expect(press(nav({ open: false, top: 0 }), "ArrowLeft")).toMatchObject({
    nav: { top: 3, item: 0 },
  });
  expect(press(nav({ top: 3 }), "ArrowRight")).toMatchObject({ nav: { top: 0, item: 0 } });
  expect(press(nav({ open: false, top: 2 }), "End")).toMatchObject({ nav: { top: 3 } });
});

test("navReduce opens a closed menu from the bar and asks for fresh state", () => {
  const down = press(nav({ open: false }), "ArrowDown");
  expect(down).toMatchObject({ kind: "go", refresh: true, nav: { open: true, item: 0 } });
  expect(press(nav({ open: false }), "ArrowUp")).toMatchObject({ nav: { open: true, item: 2 } });
  expect(press(nav({ open: false }), "Enter")).toMatchObject({
    refresh: true,
    nav: { open: true },
  });
});

test("navReduce enters and leaves a submenu", () => {
  expect(press(nav({ item: 2 }), "ArrowRight")).toMatchObject({ nav: { sub: 0 } });
  expect(press(nav({ item: 2 }), "Enter")).toMatchObject({ nav: { sub: 0 } });
  expect(press(nav({ item: 2, sub: 1 }), "ArrowDown")).toMatchObject({ nav: { sub: 0 } });
  expect(press(nav({ item: 2, sub: 1 }), "ArrowLeft")).toMatchObject({ nav: { sub: null } });
  expect(press(nav({ item: 2, sub: 1 }), "Escape")).toMatchObject({ nav: { sub: null } });
});

test("navReduce runs an enabled entry and ignores a disabled or id-less one", () => {
  expect(press(nav({ item: 0 }), "Enter")).toEqual({ kind: "run", id: "a" });
  expect(press(nav({ item: 2, sub: 1 }), " ")).toEqual({ kind: "run", id: "dark" });
  expect(press(nav({ item: 1 }), "Enter")).toEqual({ kind: "swallow" });
  const idless = [...entries, entry("", { label: "Plain" })];
  expect(navReduce(nav({ item: 3 }), keyEvent("Enter"), { entries: idless, topCount: 4 })).toEqual({
    kind: "swallow",
  });
});

test("navReduce closes on Escape from the bar and on Tab, and passes other keys through", () => {
  expect(press(nav({ open: false }), "Escape")).toEqual({
    kind: "close",
    restore: true,
    swallow: true,
  });
  expect(press(nav({ open: true }), "Escape")).toMatchObject({ nav: { open: false } });
  expect(press(nav(), "Tab")).toEqual({ kind: "close", restore: false, swallow: false });
  expect(press(nav(), "x")).toEqual({ kind: "swallow" });
  expect(press(nav(), "x", { ctrlKey: true })).toEqual({ kind: "pass" });
  expect(press(nav(), "F5")).toEqual({ kind: "pass" });
});

test("a letter jumps to the next row that starts with it, wraps, and skips nothing else", () => {
  const rows = ["Save", "New Document", "Save a copy", "Quit"].map((label) =>
    entry("x", { label }),
  );
  expect(typeAheadIndex(rows, 0, "s")).toBe(2);
  expect(typeAheadIndex(rows, 2, "S")).toBe(0);
  expect(typeAheadIndex(rows, -1, "n")).toBe(1);
  expect(typeAheadIndex(rows, 1, "n")).toBe(1);
  expect(typeAheadIndex(rows, 0, "z")).toBe(-1);
  expect(typeAheadIndex([], 0, "s")).toBe(-1);
});

test("navReduce type-ahead moves the row in the menu or its submenu, and swallows a miss", () => {
  const withNames = [
    entry("a", { label: "Alpha" }),
    entry("b", { label: "Beta" }),
    entries[2] as Entry,
  ];
  const c = { entries: withNames, topCount: 4 };
  expect(navReduce(nav({ item: 0 }), keyEvent("b"), c)).toMatchObject({ nav: { item: 1 } });
  expect(navReduce(nav({ item: 0 }), keyEvent("t"), c)).toMatchObject({ nav: { item: 2 } });
  expect(navReduce(nav({ item: 2, sub: 0 }), keyEvent("d"), c)).toMatchObject({ nav: { sub: 1 } });
  expect(navReduce(nav({ item: 0 }), keyEvent("q"), c)).toEqual({ kind: "swallow" });
  expect(navReduce(nav({ open: false }), keyEvent("b"), c)).toEqual({ kind: "swallow" });
});

test("ArrowUp from a submenu the mouse opened goes to its last row", () => {
  expect(press(nav({ item: 2, sub: -1 }), "ArrowUp")).toMatchObject({ nav: { sub: 1 } });
  expect(press(nav({ item: 2, sub: -1 }), "ArrowDown")).toMatchObject({ nav: { sub: 0 } });
});

test("placeSubmenu opens right, flips left at the edge and rises off the bottom edge", () => {
  const o = { margin: 8, gap: 4, pad: 6 };
  const row = { left: 100, right: 300, top: 50 };
  const size = { width: 160, height: 90 };
  expect(placeSubmenu(row, size, { width: 800, height: 600 }, o)).toEqual({
    left: 304,
    top: 44,
    maxHeight: 584,
  });
  expect(
    placeSubmenu({ ...row, left: 300, right: 500 }, size, { width: 600, height: 600 }, o).left,
  ).toBe(136);
  expect(placeSubmenu({ ...row, top: 560 }, size, { width: 800, height: 600 }, o).top).toBe(502);
  expect(placeSubmenu(row, size, { width: 200, height: 100 }, o)).toMatchObject({
    left: 8,
    maxHeight: 84,
  });
});
