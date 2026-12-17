import { undo } from "@codemirror/commands";
import { describe, expect, test } from "vitest";
import { run, session } from "../test-support/formatting";
import {
  toggleBold,
  toggleBoldItalic,
  toggleCode,
  toggleHighlight,
  toggleItalic,
  toggleStrikethrough,
  toggleUnderline,
} from "./inline";

const MARKS = [
  ["bold", toggleBold, "**"],
  ["italic", toggleItalic, "*"],
  ["strikethrough", toggleStrikethrough, "~~"],
  ["inline code", toggleCode, "`"],
  ["highlight", toggleHighlight, "=="],
] as const;

describe.each(MARKS)("%s", (_name, command, mark) => {
  test("wraps a selection and keeps it selected", () => {
    expect(run(command, "a «word» here")).toBe(`a ${mark}«word»${mark} here`);
  });

  test("toggling twice returns the original text", () => {
    const s = session("a «word» here");
    command(s);
    command(s);
    expect(s.marked).toBe("a «word» here");
  });

  test("a selection that is already marked loses the mark", () => {
    expect(run(command, `a ${mark}«word»${mark} here`)).toBe("a «word» here");
  });

  test("a caret in a word inside the mark removes it", () => {
    expect(run(command, `a ${mark}wo‸rd${mark} here`)).toBe("a wo‸rd here");
  });

  test("an empty caret writes a pair and sits between", () => {
    expect(run(command, "a ‸ b")).toBe(`a ${mark}‸${mark} b`);
  });

  test("an empty pair is taken back by the same key", () => {
    expect(run(command, `a ${mark}‸${mark} b`)).toBe("a ‸ b");
  });

  test("the second press at the end of a mark steps out of it", () => {
    expect(run(command, `a ${mark}word‸${mark} b`)).toBe(`a ${mark}word${mark}‸ b`);
  });

  test("lines outside the selection never change", () => {
    const out = run(command, "one\n«two»\nthree");
    expect(out.split("\n")[0]).toBe("one");
    expect(out.split("\n")[2]).toBe("three");
  });

  test("a selection over several lines marks each line on its own", () => {
    expect(run(command, "«one\ntwo»")).toBe(`${mark}«one${mark}\n${mark}two»${mark}`);
  });

  test("a list marker and edge spaces stay outside the mark", () => {
    expect(run(command, "«- one »")).toBe(`«- ${mark}one${mark} »`);
  });

  test("it is one undo step", () => {
    const s = session("a «word» here");
    command(s);
    undo(s);
    expect(s.marked).toBe("a «word» here");
  });

  test("code blocks are left alone", () => {
    const text = "```\n«x»\n```";
    expect(run(command, text)).toBe(text);
  });

  test("several carets each get a pair", () => {
    expect(run(command, "‸a ‸b")).toBe(`${mark}‸${mark}a ${mark}‸${mark}b`);
  });
});

describe("bold italic", () => {
  test("wraps in ***", () => {
    expect(run(toggleBoldItalic, "a «word»")).toBe("a ***«word»***");
  });
  test("twice returns the original", () => {
    const s = session("a «word»");
    toggleBoldItalic(s);
    toggleBoldItalic(s);
    expect(s.marked).toBe("a «word»");
  });
  test("adds the missing mark to bold text", () => {
    expect(run(toggleBoldItalic, "**«w»**")).toBe("***«w»***");
  });
});

describe("underline", () => {
  test("wraps in <u>", () => {
    expect(run(toggleUnderline, "a «word»")).toBe("a <u>«word»</u>");
  });
  test("twice returns the original", () => {
    const s = session("a «word»");
    toggleUnderline(s);
    toggleUnderline(s);
    expect(s.marked).toBe("a «word»");
  });
  test("removes from a marked selection", () => {
    expect(run(toggleUnderline, "a <u>«word»</u>")).toBe("a «word»");
  });
  test("an empty caret writes a pair", () => {
    expect(run(toggleUnderline, "a ‸")).toBe("a <u>‸</u>");
  });
  test("lands inside bold, so Obsidian still reads both", () => {
    expect(run(toggleUnderline, "«**word**»")).toBe("«**<u>word</u>**»");
  });
  test("bold over an underline wraps the whole underline", () => {
    expect(run(toggleBold, "<u>«word»</u>")).toBe("**<u>«word»</u>**");
  });
});

describe("code", () => {
  test("a backtick inside takes a longer fence", () => {
    expect(run(toggleCode, "a «b`c»")).toBe("a ``«b`c»``");
  });
  test("a leading backtick gets a space", () => {
    expect(run(toggleCode, "«`a»")).toBe("`` «`a»``");
  });
});

describe("highlight", () => {
  test("a coloured highlight loses its Palette emoji with the mark", () => {
    expect(run(toggleHighlight, "==🟡«word»==")).toBe("«word»");
  });
});
