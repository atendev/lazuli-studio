import { type Extension, Prec } from "@codemirror/state";
import { type KeyBinding, keymap } from "@codemirror/view";
import { insertSceneBreak, setHeading, toggleQuote } from "./blocks";
import type { Command } from "./core";
import {
  toggleBold,
  toggleBoldItalic,
  toggleCode,
  toggleHighlight,
  toggleItalic,
  toggleStrikethrough,
  toggleUnderline,
} from "./inline";
import { toggleDocumentLink, toggleLink } from "./links";
import {
  continueList,
  indentListItem,
  outdentListItem,
  toggleBulletList,
  toggleNumberedList,
} from "./lists";

export * from "./blocks";
export type { Command } from "./core";
export * from "./inline";
export * from "./links";
export * from "./lists";

export type FormatCommand = {
  id: string;
  label: string;
  /** Where the shortcut help lists it; the same split as `docs/formatting-shortcuts.md`. */
  group: "inline" | "blocks";
  /** A CodeMirror key name. `Mod` is Cmd on macOS and Ctrl elsewhere. */
  key: string;
  run: Command;
};

/**
 * The formatting shortcuts, one row per command. `docs/formatting-shortcuts.md` lists the same table and a
 * test keeps them equal. v0.1.0 has no toolbar and no Format menu, so the keyboard is the only way in.
 * No key here may equal a menu accelerator (`src-tauri/src/menu.rs`); a test reads both tables.
 */
export const FORMAT_COMMANDS: FormatCommand[] = [
  { id: "bold", label: "Bold", group: "inline", key: "Mod-b", run: toggleBold },
  { id: "italic", label: "Italic", group: "inline", key: "Mod-i", run: toggleItalic },
  {
    id: "bold_italic",
    label: "Bold italic",
    group: "inline",
    key: "Mod-Alt-b",
    run: toggleBoldItalic,
  },
  {
    id: "strikethrough",
    label: "Strikethrough",
    group: "inline",
    key: "Mod-Shift-x",
    run: toggleStrikethrough,
  },
  { id: "underline", label: "Underline", group: "inline", key: "Mod-u", run: toggleUnderline },
  { id: "code", label: "Inline code", group: "inline", key: "Mod-e", run: toggleCode },
  {
    id: "highlight",
    label: "Highlight",
    group: "inline",
    key: "Mod-Shift-h",
    run: toggleHighlight,
  },
  { id: "heading_1", label: "Heading 1", group: "blocks", key: "Mod-Alt-1", run: setHeading(1) },
  { id: "heading_2", label: "Heading 2", group: "blocks", key: "Mod-Alt-2", run: setHeading(2) },
  { id: "heading_3", label: "Heading 3", group: "blocks", key: "Mod-Alt-3", run: setHeading(3) },
  { id: "heading_4", label: "Heading 4", group: "blocks", key: "Mod-Alt-4", run: setHeading(4) },
  { id: "heading_5", label: "Heading 5", group: "blocks", key: "Mod-Alt-5", run: setHeading(5) },
  { id: "heading_6", label: "Heading 6", group: "blocks", key: "Mod-Alt-6", run: setHeading(6) },
  { id: "paragraph", label: "Paragraph", group: "blocks", key: "Mod-Alt-0", run: setHeading(0) },
  { id: "quote", label: "Block quote", group: "blocks", key: "Mod-Alt-q", run: toggleQuote },
  {
    id: "bullet_list",
    label: "Bullet list",
    group: "blocks",
    key: "Mod-Shift-8",
    run: toggleBulletList,
  },
  {
    id: "numbered_list",
    label: "Numbered list",
    group: "blocks",
    key: "Mod-Shift-7",
    run: toggleNumberedList,
  },
  {
    id: "scene_break",
    label: "Scene break",
    group: "blocks",
    key: "Mod-Alt-Enter",
    run: insertSceneBreak,
  },
  { id: "link", label: "Link", group: "inline", key: "Mod-Alt-k", run: toggleLink },
  {
    id: "document_link",
    label: "Document link",
    group: "inline",
    key: "Mod-Shift-k",
    run: toggleDocumentLink,
  },
];

/** The keys that act only inside a list item, and pass through anywhere else. */
export const LIST_KEYS: { key: string; label: string; run: Command }[] = [
  { key: "Enter", label: "Continue the list, or end it on an empty item", run: continueList },
  { key: "Tab", label: "Indent the list item", run: indentListItem },
  { key: "Shift-Tab", label: "Outdent the list item", run: outdentListItem },
];

export const formattingKeymap: KeyBinding[] = [
  ...FORMAT_COMMANDS.map((c) => ({ key: c.key, run: c.run, preventDefault: true })),
  ...LIST_KEYS.map((c) => ({ key: c.key, run: c.run })),
];

/** The formatting shortcuts as an extension that outranks the default keymap. */
export function formatting(): Extension {
  return Prec.high(keymap.of(formattingKeymap));
}
