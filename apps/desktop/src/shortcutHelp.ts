import { FORMAT_COMMANDS, LIST_KEYS } from "./formatting";

export type ShortcutRow = {
  label: string;
  /** CodeMirror key names, one per entry. A heading range lists its first key and its last. */
  keys: string[];
  /** Written between two keys of one row, such as `Heading 1 to 6`. */
  joiner?: string;
};

export type ShortcutGroup = {
  id: "inline" | "blocks" | "lists";
  title: string;
  note?: string;
  rows: ShortcutRow[];
};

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
  ];
}

const MAC_NAMES: Record<string, string> = { Mod: "⌘", Alt: "⌥", Shift: "⇧" };
const OTHER_NAMES: Record<string, string> = { Mod: "Ctrl", Alt: "Alt", Shift: "Shift" };

/** True on macOS, where `Mod` is Cmd. */
export function isMac(nav: Pick<Navigator, "platform"> = navigator): boolean {
  return /^Mac|iPhone|iPad/i.test(nav.platform);
}

/** `Mod-Alt-b` as the key caps to draw: `["Ctrl", "Alt", "B"]`, or `["⌘", "⌥", "B"]` on macOS. */
export function keyCaps(key: string, mac: boolean): string[] {
  const names = mac ? MAC_NAMES : OTHER_NAMES;
  return key
    .split("-")
    .map((part) => names[part] ?? (part.length === 1 ? part.toUpperCase() : part));
}

/** The key caps of a row as spoken text, for a screen reader: `Ctrl Alt B`. */
export function spoken(row: ShortcutRow, mac: boolean): string {
  const [first, last] = row.keys;
  if (row.joiner && first && last) {
    return `${keyCaps(first, mac).join(" ")} ${row.joiner} ${keyCaps(last, mac).slice(-1)[0]}`;
  }
  return keyCaps(first ?? "", mac).join(" ");
}
