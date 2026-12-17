import { undo } from "@codemirror/commands";
import { describe, expect, test } from "vitest";
import { run, session } from "../test-support/formatting";
import { insertSceneBreak, setHeading, toggleQuote } from "./blocks";

describe("headings", () => {
  test.each([1, 2, 3, 4, 5, 6])("level %i writes the hashes", (level) => {
    expect(run(setHeading(level), "a ‸line\nnext")).toBe(`${"#".repeat(level)} a ‸line\nnext`);
  });

  test.each([1, 2, 3, 4, 5, 6])("level %i twice returns the paragraph", (level) => {
    const s = session("a ‸line");
    setHeading(level)(s);
    setHeading(level)(s);
    expect(s.marked).toBe("a ‸line");
  });

  test("another level replaces the hashes", () => {
    expect(run(setHeading(2), "# ‸one")).toBe("## ‸one");
  });

  test("paragraph takes the hashes off, and leaves a plain line alone", () => {
    expect(run(setHeading(0), "### ‸one")).toBe("‸one");
    expect(run(setHeading(0), "‸one")).toBe("‸one");
  });

  test("a selection over lines sets every line, and no other", () => {
    expect(run(setHeading(1), "zero\n«one\ntwo»\nthree")).toBe("zero\n# «one\n# two»\nthree");
  });

  test("a line that ends the selection at its start is left out", () => {
    expect(run(setHeading(1), "«one\n»two")).toBe("# «one\n»two");
  });

  test("blank lines inside a multi-line selection stay blank", () => {
    expect(run(setHeading(1), "«one\n\ntwo»")).toBe("# «one\n\n# two»");
  });

  test("a heading inside a quote or a list keeps its prefix", () => {
    expect(run(setHeading(2), "> ‸one")).toBe("> ## ‸one");
  });

  test("a setext heading is left as written", () => {
    const text = "One\n‸===";
    expect(run(setHeading(2), text)).toBe(text);
  });

  test("a fenced code line is left as written", () => {
    const text = "```\n‸x\n```";
    expect(run(setHeading(1), text)).toBe(text);
  });

  test("it is one undo step", () => {
    const s = session("a ‸line");
    setHeading(1)(s);
    undo(s);
    expect(s.marked).toBe("a ‸line");
  });
});

describe("block quote", () => {
  test("quotes the line, and twice returns the original", () => {
    const s = session("a ‸line");
    toggleQuote(s);
    expect(s.marked).toBe("> a ‸line");
    toggleQuote(s);
    expect(s.marked).toBe("a ‸line");
  });

  test("quotes each selected line and nothing else", () => {
    expect(run(toggleQuote, "zero\n«one\ntwo»\nthree")).toBe("zero\n> «one\n> two»\nthree");
  });

  test("a mixed selection quotes every line", () => {
    expect(run(toggleQuote, "«> one\ntwo»")).toBe("> «> one\n> two»");
  });

  test("an all-quoted selection loses one level", () => {
    expect(run(toggleQuote, "«> one\n> two»")).toBe("«one\ntwo»");
    expect(run(toggleQuote, "«>> one»")).toBe("«> one»");
  });

  test("a blank line between quoted lines gets a bare >", () => {
    expect(run(toggleQuote, "«one\n\ntwo»")).toBe("> «one\n>\n> two»");
  });

  test("a caret on a blank line quotes it", () => {
    expect(run(toggleQuote, "‸")).toBe("> ‸");
  });
});

describe("scene break", () => {
  test("writes * * * with a blank line each side, mid-paragraph", () => {
    expect(run(insertSceneBreak, "before ‸after")).toBe("before \n\n* * *\n\n‸after");
  });

  test("on a blank line between paragraphs it adds only the break", () => {
    expect(run(insertSceneBreak, "one\n\n‸\n\ntwo")).toBe("one\n\n* * *‸\n\ntwo");
  });

  test("at the end of a line it leaves the text before alone", () => {
    expect(run(insertSceneBreak, "one‸\ntwo")).toBe("one\n\n* * *\n‸\ntwo");
  });

  test("in an empty Document it is just the break", () => {
    expect(run(insertSceneBreak, "‸")).toBe("* * *‸");
  });

  test("lines outside the break are unchanged", () => {
    const out = run(insertSceneBreak, "alpha\n\nmid‸dle\n\nomega");
    expect(out.startsWith("alpha\n\nmid")).toBe(true);
    expect(out.endsWith("dle\n\nomega")).toBe(true);
  });

  test("it is one undo step", () => {
    const s = session("a ‸b");
    insertSceneBreak(s);
    undo(s);
    expect(s.marked).toBe("a ‸b");
  });

  test("does nothing in a code block", () => {
    const text = "```\n‸x\n```";
    expect(run(insertSceneBreak, text)).toBe(text);
  });
});
