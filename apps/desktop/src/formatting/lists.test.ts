import { undo } from "@codemirror/commands";
import { describe, expect, test } from "vitest";
import { run, session } from "../test-support/formatting";
import {
  continueList,
  indentListItem,
  listIndent,
  outdentListItem,
  toggleBulletList,
  toggleNumberedList,
} from "./lists";

describe("bullet list toggle", () => {
  test("adds markers to each selected line and no other", () => {
    expect(run(toggleBulletList, "zero\n«one\ntwo»\nthree")).toBe("zero\n- «one\n- two»\nthree");
  });
  test("twice returns the original", () => {
    const s = session("«one\ntwo»");
    toggleBulletList(s);
    toggleBulletList(s);
    expect(s.marked).toBe("«one\ntwo»");
  });
  test("a caret on one line", () => {
    expect(run(toggleBulletList, "on‸e")).toBe("- on‸e");
  });
  test("turns a numbered list into bullets", () => {
    expect(run(toggleBulletList, "«1. one\n2. two»")).toBe("«- one\n- two»");
  });
  test("keeps the indent", () => {
    expect(run(toggleBulletList, "«  one»")).toBe("«  - one»");
  });
  test("blank lines inside a selection stay blank", () => {
    expect(run(toggleBulletList, "«one\n\ntwo»")).toBe("- «one\n\n- two»");
  });
  test("keeps the quote prefix", () => {
    expect(run(toggleBulletList, "> ‸one")).toBe("> - ‸one");
  });
  test("a heading line swaps its hashes for the marker", () => {
    expect(run(toggleBulletList, "# ‸one")).toBe("- ‸one");
  });
  test("a code block is left alone", () => {
    const text = "```\n«x»\n```";
    expect(run(toggleBulletList, text)).toBe(text);
  });
  test("it is one undo step", () => {
    const s = session("«one\ntwo»");
    toggleBulletList(s);
    undo(s);
    expect(s.marked).toBe("«one\ntwo»");
  });
});

describe("numbered list toggle", () => {
  test("numbers the selected lines from 1", () => {
    expect(run(toggleNumberedList, "«one\ntwo\nthree»")).toBe("1. «one\n2. two\n3. three»");
  });
  test("twice returns the original", () => {
    const s = session("«one\ntwo»");
    toggleNumberedList(s);
    toggleNumberedList(s);
    expect(s.marked).toBe("«one\ntwo»");
  });
  test("continues from the numbered item just above", () => {
    expect(run(toggleNumberedList, "1. a\n2. b\n«c»")).toBe("1. a\n2. b\n3. «c»");
  });
  test("never renumbers an item that already has a number", () => {
    expect(run(toggleNumberedList, "«one\n7. seven\nthree»")).toBe("1. «one\n7. seven\n8. three»");
  });
  test("turns bullets into numbers", () => {
    expect(run(toggleNumberedList, "«- one\n- two»")).toBe("«1. one\n2. two»");
  });
  test("lines after the selection are not renumbered", () => {
    expect(run(toggleNumberedList, "«a»\n5. five")).toBe("1. «a»\n5. five");
  });
});

describe("Enter in a list", () => {
  test("continues a bullet", () => {
    expect(run(continueList, "- one‸")).toBe("- one\n- ‸");
  });
  test("continues the other bullet characters and the indent", () => {
    expect(run(continueList, "  * one‸")).toBe("  * one\n  * ‸");
    expect(run(continueList, "\t+ one‸")).toBe("\t+ one\n\t+ ‸");
  });
  test("a numbered item continues with the next number", () => {
    expect(run(continueList, "3. three‸")).toBe("3. three\n4. ‸");
    expect(run(continueList, "3) three‸")).toBe("3) three\n4) ‸");
  });
  test("later numbers are not renumbered", () => {
    expect(run(continueList, "1. a‸\n2. b")).toBe("1. a\n2. ‸\n2. b");
  });
  test("a second Enter on an empty item ends the list", () => {
    expect(run(continueList, "- one\n- ‸")).toBe("- one\n‸");
    expect(run(continueList, "1. one\n2. ‸")).toBe("1. one\n‸");
  });
  test("an empty item inside a quote keeps the quote", () => {
    expect(run(continueList, "> - one\n> - ‸")).toBe("> - one\n> ‸");
  });
  test("a task item continues with an empty box", () => {
    expect(run(continueList, "- [x] done‸")).toBe("- [x] done\n- [ ] ‸");
  });
  test("an empty task item ends the list", () => {
    expect(run(continueList, "- [ ] ‸")).toBe("‸");
  });
  test("Enter in the middle of an item splits it", () => {
    expect(run(continueList, "- on‸e")).toBe("- on\n- ‸e");
  });
  test("passes through on a plain line, a heading, a rule and a selection", () => {
    for (const text of ["plain‸", "# head‸", "* * *‸", "- «one»", "-‸x"]) {
      const s = session(text);
      expect(continueList(s)).toBe(false);
      expect(s.marked).toBe(text);
    }
  });
  test("passes through in a code block", () => {
    const s = session("```\n- x‸\n```");
    expect(continueList(s)).toBe(false);
  });
  test("a caret inside the marker passes through", () => {
    const s = session("-‸ one");
    expect(continueList(s)).toBe(false);
  });
  test("it is one undo step", () => {
    const s = session("- one‸");
    continueList(s);
    undo(s);
    expect(s.marked).toBe("- one‸");
  });
});

describe("Tab and Shift-Tab", () => {
  test("the Document's own indent is used", () => {
    expect(listIndent(session("- a\n  - b\n").state)).toBe("  ");
    expect(listIndent(session("- a\n    - b\n").state)).toBe("    ");
    expect(listIndent(session("- a\n\t- b\n").state)).toBe("\t");
    expect(listIndent(session("- a\n- b\n").state)).toBe("\t");
  });
  test.each([
    ["2 spaces", "- a\n  - b\n- ‸c", "- a\n  - b\n  - ‸c"],
    ["4 spaces", "- a\n    - b\n- ‸c", "- a\n    - b\n    - ‸c"],
    ["a tab", "- a\n\t- b\n- ‸c", "- a\n\t- b\n\t- ‸c"],
    ["a tab when there is none", "- a\n- ‸b", "- a\n\t- ‸b"],
  ])("Tab indents by %s", (_n, text, want) => {
    expect(run(indentListItem, text)).toBe(want);
  });
  test.each([
    ["2 spaces", "- a\n  - b\n  - ‸c", "- a\n  - b\n- ‸c"],
    ["4 spaces", "- a\n    - b\n    - ‸c", "- a\n    - b\n- ‸c"],
    ["a tab", "- a\n\t- b\n\t- ‸c", "- a\n\t- b\n- ‸c"],
  ])("Shift-Tab outdents by %s", (_n, text, want) => {
    expect(run(outdentListItem, text)).toBe(want);
  });
  test("Shift-Tab on an item with no indent does nothing", () => {
    const s = session("- ‸a");
    expect(outdentListItem(s)).toBe(false);
  });
  test("numbers are not renumbered by an indent", () => {
    expect(run(indentListItem, "1. a\n2. ‸b\n3. c")).toBe("1. a\n\t2. ‸b\n3. c");
  });
  test("a selection of items indents each", () => {
    expect(run(indentListItem, "- a\n«- b\n- c»")).toBe("- a\n\t«- b\n\t- c»");
  });
  test("Tab and Shift-Tab pass through outside a list", () => {
    for (const cmd of [indentListItem, outdentListItem]) {
      const s = session("plain ‸text");
      expect(cmd(s)).toBe(false);
    }
  });
  test("an item in a quote indents after the quote", () => {
    expect(run(indentListItem, "> - ‸a")).toBe("> \t- ‸a");
  });
  test("it is one undo step", () => {
    const s = session("- a\n- ‸b");
    indentListItem(s);
    undo(s);
    expect(s.marked).toBe("- a\n- ‸b");
  });
});
