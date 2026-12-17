import { defaultKeymap, insertNewlineAndIndent } from "@codemirror/commands";
import { describe, expect, test } from "vitest";
import type { Command } from "./formatting/core";
import { editingKeymap } from "./nativeEditing";
import { session } from "./test-support/formatting";

/** The editing keymap's command for `key`, so a test presses the key the way the view would. */
function press(key: string, marked: string): { handled: boolean; after: string } {
  const entry = editingKeymap().find((b) => b.key === key);
  if (!entry?.run) throw new Error(`no binding for ${key}`);
  const s = session(marked);
  const handled = (entry.run as unknown as Command)(s);
  return { handled, after: s.marked };
}

// Handled means CodeMirror made the edit and rewrote the line, which makes WebKit drop the spellcheck
// marks on it. Unhandled leaves the edit to the browser, which keeps them.
describe("Backspace", () => {
  test("is left to the browser inside a line of text", () => {
    expect(press("Backspace", "teh wrold ‸")).toEqual({ handled: false, after: "teh wrold ‸" });
  });
  test("is left to the browser at the end of a word", () => {
    expect(press("Backspace", "wrold‸").handled).toBe(false);
  });
  test("is handled at the start of a line, where it joins two lines", () => {
    expect(press("Backspace", "one\n‸two")).toEqual({ handled: true, after: "one‸two" });
  });
  test("does nothing at the start of the document", () => {
    expect(press("Backspace", "‸one")).toEqual({ handled: false, after: "‸one" });
  });
  test("is handled for a selection", () => {
    expect(press("Backspace", "«one» two")).toEqual({ handled: true, after: "‸ two" });
  });
  test("is handled inside leading spaces, so it removes a whole indent step", () => {
    expect(press("Backspace", "    ‸x").handled).toBe(true);
  });
  test("Shift-Backspace is the same command", () => {
    const entry = editingKeymap().find((b) => b.key === "Backspace");
    expect(entry?.shift).toBe(entry?.run);
  });
});

describe("Delete", () => {
  test("is left to the browser inside a line of text", () => {
    expect(press("Delete", "wr‸old").handled).toBe(false);
  });
  test("is handled at the end of a line, where it joins two lines", () => {
    expect(press("Delete", "one‸\ntwo")).toEqual({ handled: true, after: "one‸two" });
  });
  test("is handled for a selection", () => {
    expect(press("Delete", "«one» two").handled).toBe(true);
  });
});

describe("Enter", () => {
  test("is left to the browser on an unindented line", () => {
    expect(press("Enter", "one‸ two")).toEqual({ handled: false, after: "one‸ two" });
  });
  test("is handled on an indented line, with the result CodeMirror's own Enter gives", () => {
    const own = session("  one‸");
    insertNewlineAndIndent(own);
    expect(press("Enter", "  one‸")).toEqual({ handled: true, after: own.marked });
  });
  test("is handled for a selection", () => {
    expect(press("Enter", "«one» two").handled).toBe(true);
  });
  // WebKitGTK's own Enter after the last character of a line inserts two line breaks.
  test.each([
    ["the end of the document", "one‸"],
    ["the end of a line", "one‸\ntwo"],
    ["an empty Document", "‸"],
  ])("is handled at %s", (_, marked) => {
    const own = session(marked);
    insertNewlineAndIndent(own);
    expect(press("Enter", marked)).toEqual({ handled: true, after: own.marked });
  });
});

describe("the rest of the default keymap", () => {
  test("is kept, with only these three keys replaced", () => {
    const ours = editingKeymap();
    expect(ours).toHaveLength(defaultKeymap.length);
    const replaced = ours
      .filter((b, i) => b.run !== defaultKeymap[i]?.run)
      .map((b) => b.key)
      .sort();
    expect(replaced).toEqual(["Backspace", "Delete", "Enter"]);
  });
});
