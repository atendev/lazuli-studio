import { expect, test } from "vitest";
import scope from "../../../docs/v010-scope.md?raw";
import type { MenuDto } from "./bindings";
import { FAKE_MENU } from "./fakeBindings";
import { MENU_ACTION_OWNER } from "./menuActions";
import {
  displayAccelerator,
  fieldKeepsKey,
  flatItems,
  matchesAccelerator,
  mnemonicOf,
  parseAccelerator,
} from "./menuModel";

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
