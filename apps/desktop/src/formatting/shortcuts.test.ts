import { expect, test } from "vitest";
import docs from "../../../../docs/formatting-shortcuts.md?raw";
import scope from "../../../../docs/v010-scope.md?raw";
import menu from "../../src-tauri/src/menu.rs?raw";
import { BINDER_KEYS } from "../shortcutHelp";
import { FORMAT_COMMANDS, formattingKeymap, LIST_KEYS } from "./index";

/** `CmdOrCtrl+Shift+Z` and `Mod-Shift-z` both become `Mod+Shift+Z`, parts sorted, key upper-cased. */
function normal(combo: string): string {
  const parts = combo
    .split(/[-+](?=.)/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (p === "CmdOrCtrl" || p === "Cmd" || p === "Ctrl" || p === "Command" ? "Mod" : p))
    .map((p) => (p.length === 1 ? p.toUpperCase() : p));
  const key = parts.filter((p) => !["Mod", "Shift", "Alt"].includes(p));
  const mods = parts.filter((p) => ["Mod", "Shift", "Alt"].includes(p)).sort();
  return [...mods, ...key].join("+");
}

const formatKeys = [...FORMAT_COMMANDS.map((c) => c.key), ...LIST_KEYS.map((c) => c.key)];
const binderKeys = BINDER_KEYS.flatMap((r) => r.keys);

/** Every accelerator string in menu.rs: the `Some("…")` arguments, whatever modifier they start with. */
const menuKeys = [...menu.matchAll(/Some\("([^"]+)"\)/g)].map((m) => m[1] as string);
const scopeKeys = [...scope.matchAll(/\|\s*(CmdOrCtrl\+[^|\s]+)\s*\|/g)].map((m) => m[1] as string);

test("the menu table has accelerators to compare against", () => {
  expect(menuKeys.length).toBeGreaterThan(10);
  expect(scopeKeys.length).toBeGreaterThan(10);
  expect(menuKeys.map(normal)).toContain("Mod+Shift+Z");
});

test("the menu table holds no accelerator that is neither CmdOrCtrl nor a function key", () => {
  expect(menuKeys.filter((k) => !/^(CmdOrCtrl\+|F\d+$)/.test(k))).toEqual([]);
});

test("no formatting key equals a menu accelerator", () => {
  const taken = new Set([...menuKeys, ...scopeKeys].map(normal));
  const clashes = formatKeys.filter((k) => taken.has(normal(k)));
  expect(clashes).toEqual([]);
});

test("no two formatting keys are the same", () => {
  const keys = formatKeys.map(normal);
  expect(new Set(keys).size).toBe(keys.length);
});

test("the keymap binds every command key once", () => {
  expect(formattingKeymap.map((b) => b.key)).toEqual(formatKeys);
});

/** The shortcut cell of every table row, with the `Mod-Alt-1 to Mod-Alt-6` row spelled out. */
function documented(): Set<string> {
  const out = new Set<string>();
  for (const line of docs.split("\n")) {
    if (!line.startsWith("|")) continue;
    const cell = line.split("|")[2]?.trim() ?? "";
    const range = /^Mod-Alt-(\d) to Mod-Alt-(\d)$/.exec(cell);
    if (range) {
      for (let n = Number(range[1]); n <= Number(range[2]); n++) out.add(`Mod-Alt-${n}`);
    } else if (cell) out.add(cell);
  }
  return out;
}

test("docs/formatting-shortcuts.md lists every key, and only those", () => {
  const shown = documented();
  for (const key of [...formatKeys, ...binderKeys]) expect(shown.has(key), key).toBe(true);
  for (const key of shown) {
    if (key === "Shortcut" || key.startsWith("---")) continue;
    expect([...formatKeys, ...binderKeys], key).toContain(key);
  }
});

test("no Binder key equals a menu accelerator", () => {
  const taken = new Set([...menuKeys, ...scopeKeys].map(normal));
  expect(binderKeys.filter((k) => taken.has(normal(k)))).toEqual([]);
});
