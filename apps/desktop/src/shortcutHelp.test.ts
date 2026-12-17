import { expect, test } from "vitest";
import docs from "../../../docs/formatting-shortcuts.md?raw";
import { FORMAT_COMMANDS, LIST_KEYS } from "./formatting";
import { BINDER_KEYS, keyCaps, type ShortcutRow, shortcutGroups, spoken } from "./shortcutHelp";

const listed = () => shortcutGroups().flatMap((g) => g.rows);

test("every formatting command and list key appears in the help, and nothing else", () => {
  const keys = listed()
    .flatMap((r) => r.keys)
    .filter((k) => !k.startsWith("Alt-Arrow"));
  const bound = [...FORMAT_COMMANDS.map((c) => c.key), ...LIST_KEYS.map((c) => c.key)];
  // The six heading keys show as one range, so only the first and the last stand in the list.
  const middle = ["Mod-Alt-2", "Mod-Alt-3", "Mod-Alt-4", "Mod-Alt-5"];
  expect([...keys].sort()).toEqual(bound.filter((k) => !middle.includes(k)).sort());
});

test("the groups are the ones docs/formatting-shortcuts.md has, in order", () => {
  const headings = [...docs.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  expect(shortcutGroups().map((g) => g.title)).toEqual(headings);
});

test("every command row carries a label from the command table", () => {
  const labels = new Set(FORMAT_COMMANDS.map((c) => c.label));
  for (const row of shortcutGroups()[0]?.rows ?? []) expect(labels.has(row.label)).toBe(true);
});

test("Mod is Ctrl off macOS and the command key on macOS", () => {
  expect(keyCaps("Mod-Alt-b", false)).toEqual(["Ctrl", "Alt", "B"]);
  expect(keyCaps("Mod-Shift-x", false)).toEqual(["Ctrl", "Shift", "X"]);
  expect(keyCaps("Mod-Alt-b", true)).toEqual(["⌘", "⌥", "B"]);
  expect(keyCaps("Mod-Shift-x", true)).toEqual(["⌘", "⇧", "X"]);
  expect(keyCaps("Shift-Tab", false)).toEqual(["Shift", "Tab"]);
  expect(keyCaps("Mod-Alt-Enter", false)).toEqual(["Ctrl", "Alt", "Enter"]);
});

test("a heading range reads as one spoken row", () => {
  const row = listed().find((r) => r.label === "Heading 1 to 6");
  expect(row).toBeDefined();
  expect(spoken(row as NonNullable<typeof row>, false)).toBe("Ctrl Alt 1 to 6");
});

test("the Binder move keys are listed, with arrow key caps and spoken words", () => {
  const binder = shortcutGroups().find((g) => g.id === "binder");
  expect(binder?.rows).toEqual(BINDER_KEYS);
  expect(binder?.rows.map((r) => r.keys[0])).toEqual([
    "Alt-ArrowUp",
    "Alt-ArrowDown",
    "Alt-ArrowLeft",
    "Alt-ArrowRight",
  ]);
  expect(keyCaps("Alt-ArrowUp", false)).toEqual(["Alt", "↑"]);
  expect(keyCaps("Alt-ArrowRight", true)).toEqual(["⌥", "→"]);
  expect(spoken(BINDER_KEYS[2] as ShortcutRow, false)).toBe("Alt Left");
});
