import type { MenuDto, MenuItemDto, MenuRowDto, MenuStateDto } from "./bindings";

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

/** One line of an open menu, or of a submenu. */
export type Entry = {
  key: string;
  id: string;
  label: string;
  accel?: string;
  disabled: boolean;
  radio?: boolean;
  checked?: boolean;
  /** Present on a submenu parent. */
  sub?: Entry[];
};

export type Nav = {
  top: number;
  open: boolean;
  /** Index among the menu's entries, or -1 while the mouse opened it. */
  item: number;
  /** The open submenu's row: null while closed, -1 while the mouse opened it and no row is lit. */
  sub: number | null;
  /** The keyboard drives it, so DOM focus follows the highlight. */
  kbd: boolean;
};

function itemEntry(
  item: MenuItemDto,
  state: MenuStateDto | null,
  key: string,
  radioOf?: boolean,
): Entry {
  return {
    key,
    id: item.id,
    label: item.label,
    accel: item.accelerator ? displayAccelerator(item.accelerator) : undefined,
    disabled: item.needsProject && !state?.hasProject,
    radio: radioOf,
    checked: radioOf ? state?.theme === item.id.replace("theme_", "") : undefined,
  };
}

/** The choosable entries of one menu, without separators, in order. */
export function entriesOf(menu: MenuDto, state: MenuStateDto | null): Entry[] {
  const out: Entry[] = [];
  for (const row of menu.rows) {
    if (row.kind === "item") out.push(itemEntry(row.item, state, `${menu.label}.${row.item.id}`));
    else if (row.kind === "theme") {
      out.push({
        key: `${menu.label}.${row.label}`,
        id: "",
        label: row.label,
        disabled: false,
        sub: row.items.map((i) => itemEntry(i, state, `${menu.label}.${i.id}`, true)),
      });
    } else if (row.kind === "recent") {
      const recents = state?.recents ?? [];
      out.push({
        key: `${menu.label}.recent`,
        id: "",
        label: row.label,
        disabled: false,
        sub: recents.length
          ? recents.map((label, i) => ({
              key: `${menu.label}.recent.${i}`,
              id: `open_recent:${i}`,
              label,
              disabled: false,
            }))
          : [
              {
                key: `${menu.label}.recent.none`,
                id: "",
                label: "No recent Projects",
                disabled: true,
              },
            ],
      });
    }
  }
  return out;
}

/** Where a separator sits: before the entry with this index. */
export function separatorsBefore(rows: MenuRowDto[]): Set<number> {
  const set = new Set<number>();
  let n = 0;
  for (const row of rows) {
    if (row.kind === "separator") set.add(n);
    else n += 1;
  }
  return set;
}

export type Box = { left: number; right: number; top: number };
export type Size = { width: number; height: number };

/**
 * Where a submenu sits beside its parent row: to the right, flipped to the left when it would cross
 * the window edge, and moved up when it would cross the bottom. `gap` is how far it overlaps the
 * popup's padding and `pad` how far it rises above the row.
 */
export function placeSubmenu(
  row: Box,
  size: Size,
  view: Size,
  o: { margin: number; gap: number; pad: number },
): { left: number; top: number; maxHeight: number } {
  const maxHeight = view.height - 2 * o.margin;
  const height = Math.min(size.height, maxHeight);
  let left = row.right + o.gap;
  if (left + size.width > view.width - o.margin) left = row.left - size.width - o.gap;
  let top = row.top - o.pad;
  if (top + height > view.height - o.margin) top = view.height - o.margin - height;
  return { left: Math.max(o.margin, left), top: Math.max(o.margin, top), maxHeight };
}

export type NavKey = Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey">;

/** What a key does to an active menu bar. `swallow` keeps the key from the page. */
export type NavOutcome =
  | { kind: "pass" }
  | { kind: "swallow" }
  | { kind: "go"; nav: Nav; refresh: boolean }
  | { kind: "run"; id: string }
  | { kind: "close"; restore: boolean; swallow: boolean };

const wrap = (i: number, n: number) => (n === 0 ? 0 : (i + n) % n);

/** The next entry after `from` (wrapping, the current one last) whose label starts with this letter, or -1. */
export function typeAheadIndex(list: Entry[], from: number, letter: string): number {
  const want = letter.toLowerCase();
  for (let step = 1; step <= list.length; step++) {
    const i = (from + step + list.length) % list.length;
    if (list[i]?.label.slice(0, 1).toLowerCase() === want) return i;
  }
  return -1;
}

/** The keyboard state machine of an active menu bar: arrows, Home, End, Enter, Space, Escape and Tab. */
export function navReduce(
  cur: Nav,
  key: NavKey,
  ctx: { entries: Entry[]; topCount: number },
): NavOutcome {
  const { entries, topCount } = ctx;
  const parent = entries[cur.item];
  const list = cur.sub !== null ? (parent?.sub ?? []) : entries;
  const at = cur.sub !== null ? cur.sub : cur.item;
  const go = (next: Partial<Nav>, refresh = false): NavOutcome => ({
    kind: "go",
    nav: { ...cur, kbd: true, ...next },
    refresh,
  });

  switch (key.key) {
    case "ArrowRight":
      if (cur.open && cur.sub === null && parent?.sub) return go({ sub: 0 });
      if (cur.sub === null) return go({ top: wrap(cur.top + 1, topCount), item: 0 });
      return go({});
    case "ArrowLeft":
      if (cur.sub !== null) return go({ sub: null });
      return go({ top: wrap(cur.top - 1, topCount), item: 0 });
    case "ArrowDown":
      if (!cur.open) return go({ open: true, item: 0 }, true);
      if (cur.sub !== null) return go({ sub: wrap(at + 1, list.length) });
      return go({ item: wrap(at + 1, entries.length) });
    case "ArrowUp":
      if (!cur.open) return go({ open: true, item: Math.max(entries.length - 1, 0) }, true);
      if (cur.sub !== null) return go({ sub: wrap(at < 0 ? -1 : at - 1, list.length) });
      return go({ item: wrap(at < 0 ? -1 : at - 1, entries.length) });
    case "Home":
      if (!cur.open) return go({ top: 0 });
      return go(cur.sub !== null ? { sub: 0 } : { item: 0 });
    case "End":
      if (!cur.open) return go({ top: topCount - 1 });
      return go(cur.sub !== null ? { sub: list.length - 1 } : { item: entries.length - 1 });
    case "Enter":
    case " ": {
      if (!cur.open) return go({ open: true, item: 0 }, true);
      if (cur.sub === null && parent?.sub) return go({ sub: 0 });
      const entry = list[at];
      return entry && !entry.disabled && entry.id
        ? { kind: "run", id: entry.id }
        : { kind: "swallow" };
    }
    case "Escape":
      if (cur.sub !== null) return go({ sub: null });
      if (cur.open) return go({ open: false });
      return { kind: "close", restore: true, swallow: true };
    case "Tab":
      return { kind: "close", restore: false, swallow: false };
    default: {
      // The menu holds the keyboard while it is open. A letter jumps to the next row that starts with it.
      if (key.key.length !== 1 || key.ctrlKey || key.altKey || key.metaKey) return { kind: "pass" };
      if (!cur.open) return { kind: "swallow" };
      const hit = typeAheadIndex(list, at, key.key);
      if (hit < 0) return { kind: "swallow" };
      return go(cur.sub !== null ? { sub: hit } : { item: hit });
    }
  }
}
