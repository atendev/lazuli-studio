import type { MenuDto, MenuItemDto, MenuRowDto } from "./bindings";

export type Accelerator = { ctrl: boolean; shift: boolean; alt: boolean; key: string };

/** `CmdOrCtrl+Shift+Z` as modifiers and a lower-case key. `CmdOrCtrl` is Ctrl here: macOS keeps its native menu. */
export function parseAccelerator(text: string): Accelerator {
  const parts = text.split("+");
  // A trailing `+` is the key itself (`Ctrl++`), which leaves an empty last part.
  const key = text.endsWith("+") ? "+" : (parts.pop() ?? "");
  const mods = new Set(parts.map((p) => p.toLowerCase()));
  return {
    ctrl: mods.has("cmdorctrl") || mods.has("ctrl") || mods.has("cmd"),
    shift: mods.has("shift"),
    alt: mods.has("alt"),
    key: key.toLowerCase(),
  };
}

type KeyLike = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey">;

/** Whether this key event is the accelerator. Shift is free for symbol keys, which move with the layout. */
export function matchesAccelerator(a: Accelerator, e: KeyLike): boolean {
  if (e.ctrlKey !== a.ctrl || e.altKey !== a.alt || e.metaKey) return false;
  const letter = /^[a-z]$/.test(a.key);
  if (letter ? e.shiftKey !== a.shift : a.shift && !e.shiftKey) return false;
  const key = e.key.toLowerCase();
  if (key === a.key) return true;
  if (a.key === "=" && key === "+") return true;
  // The physical key only stands in when the layout gives no Latin letter (Cyrillic, Greek...).
  // On AZERTY Ctrl+A is KeyQ with key "a", and on Dvorak Ctrl+' is KeyQ with key "'"; neither is Ctrl+Q.
  return letter && !/^[\x21-\x7e]$/.test(key) && e.code === `Key${a.key.toUpperCase()}`;
}

/** What the item's hint shows: `CmdOrCtrl+Shift+Z` as `Ctrl+Shift+Z`. */
export function displayAccelerator(text: string): string {
  return text.replace(/CmdOrCtrl|Cmd/g, "Ctrl");
}

/** The letter Alt plus a key opens a menu with: its first letter. */
export function mnemonicOf(label: string): string {
  return label.slice(0, 1).toLowerCase();
}

/** One choosable entry of the table, with the menu it sits in. */
export type FlatItem = { menu: string; item: MenuItemDto };

function rowItems(row: MenuRowDto): MenuItemDto[] {
  if (row.kind === "item") return [row.item];
  if (row.kind === "theme") return row.items;
  return [];
}

/** Every item of the table in order. Open Recent entries are not part of it: they come at run time. */
export function flatItems(table: MenuDto[]): FlatItem[] {
  return table.flatMap((menu) =>
    menu.rows.flatMap((row) => rowItems(row).map((item) => ({ menu: menu.label, item }))),
  );
}

/** Whether a plain text field keeps this key for itself (undo and redo act on the field, not the document). */
export function fieldKeepsKey(id: string, target: EventTarget | null): boolean {
  if (id !== "undo" && id !== "redo") return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable && !target.closest(".cm-editor"))
  );
}
