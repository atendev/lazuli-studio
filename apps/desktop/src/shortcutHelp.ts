import { FORMAT_COMMANDS, LIST_KEYS } from "./formatting";

export type ShortcutRow = {
  label: string;
  /** CodeMirror key names, one per entry. A heading range lists its first key and its last. */
  keys: string[];
  /** Written between two keys of one row, such as `Heading 1 to 6`. */
  joiner?: string;
};

export type ShortcutGroup = {
  id: "inline" | "blocks" | "lists" | "binder";
  title: string;
  note?: string;
  rows: ShortcutRow[];
};

/** The Binder's keyboard move, bound in `Binder.tsx`. */
export const BINDER_KEYS: ShortcutRow[] = [
  { label: "Move Item up", keys: ["Alt-ArrowUp"] },
  { label: "Move Item down", keys: ["Alt-ArrowDown"] },
  { label: "Move Item out of its Folder", keys: ["Alt-ArrowLeft"] },
  { label: "Move Item into the Folder above", keys: ["Alt-ArrowRight"] },
];

const HEADING = /^heading_[1-6]$/;

/**
 * The formatting shortcuts grouped for the help window. Every row comes from `FORMAT_COMMANDS` and
 * `LIST_KEYS`, the tables the editor binds, so the list cannot drift from the keys. Heading 1 to 6
 * collapses into one row.
 */
export function shortcutGroups(): ShortcutGroup[] {
  const rowsOf = (group: "inline" | "blocks"): ShortcutRow[] => {
    const rows: ShortcutRow[] = [];
    const headings = FORMAT_COMMANDS.filter((c) => HEADING.test(c.id));
    for (const c of FORMAT_COMMANDS) {
      if (c.group !== group) continue;
      if (HEADING.test(c.id)) {
        if (c.id === "heading_1") {
          const last = headings[headings.length - 1];
          rows.push({
            label: "Heading 1 to 6",
            keys: [c.key, (last ?? c).key],
            joiner: "to",
          });
        }
        continue;
      }
      rows.push({ label: c.label, keys: [c.key] });
    }
    return rows;
  };
  return [
    {
      id: "inline",
      title: "Inline",
      note: "Select text first. Press a key again to take the mark off. Every command is one step of Undo.",
      rows: rowsOf("inline"),
    },
    { id: "blocks", title: "Blocks", rows: rowsOf("blocks") },
    {
      id: "lists",
      title: "Lists",
      note: "These keys act inside a list item and do nothing anywhere else.",
      rows: LIST_KEYS.map((c) => ({ label: c.label, keys: [c.key] })),
    },
    {
      id: "binder",
      title: "Binder",
      note: "These keys act on the selected Item while the Binder has focus.",
      rows: BINDER_KEYS,
    },
  ];
}

const MAC_NAMES: Record<string, string> = { Mod: "⌘", Alt: "⌥", Shift: "⇧" };
const ARROWS: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
};
const ARROW_WORDS: Record<string, string> = {
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};
const OTHER_NAMES: Record<string, string> = { Mod: "Ctrl", Alt: "Alt", Shift: "Shift" };

/** True on macOS, where `Mod` is Cmd. */
export function isMac(nav: Pick<Navigator, "platform"> = navigator): boolean {
  return /^Mac|iPhone|iPad/i.test(nav.platform);
}

/** `Mod-Alt-b` as the key caps to draw: `["Ctrl", "Alt", "B"]`, or `["⌘", "⌥", "B"]` on macOS. */
export function keyCaps(key: string, mac: boolean, words = false): string[] {
  const names = mac ? MAC_NAMES : OTHER_NAMES;
  const arrows = words ? ARROW_WORDS : ARROWS;
  return key
    .split("-")
    .map((part) => names[part] ?? arrows[part] ?? (part.length === 1 ? part.toUpperCase() : part));
}

/** The key caps of a row as spoken text, for a screen reader: `Ctrl Alt B`. */
export function spoken(row: ShortcutRow, mac: boolean): string {
  const [first, last] = row.keys;
  if (row.joiner && first && last) {
    return `${keyCaps(first, mac, true).join(" ")} ${row.joiner} ${keyCaps(last, mac, true).slice(-1)[0]}`;
  }
  return keyCaps(first ?? "", mac, true).join(" ");
}
