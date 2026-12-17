import { undo } from "@codemirror/commands";
import { describe, expect, test } from "vitest";
import { run, session } from "../test-support/formatting";
import { parseText } from "../test-support/livePreview";
import { toggleDocumentLink, toggleLink } from "./links";

test("the grammar parses an empty link as a Link with four marks", () => {
  const { tree } = parseText("[]()");
  let marks = 0;
  let link = false;
  tree.iterate({
    enter(n) {
      if (n.name === "Link") link = true;
      if (n.name === "LinkMark") marks++;
    },
  });
  expect(link).toBe(true);
  expect(marks).toBe(4);
});

describe("link", () => {
  test("wraps the selection and puts the caret in the address", () => {
    expect(run(toggleLink, "a «word» b")).toBe("a [word](‸) b");
  });
  test("an empty caret writes an empty link", () => {
    expect(run(toggleLink, "a ‸ b")).toBe("a [‸]() b");
  });
  test("a selected address becomes the address", () => {
    expect(run(toggleLink, "«https://x.org»")).toBe("[‸](https://x.org)");
  });
  test("a selection in a link takes the link off and keeps the text", () => {
    expect(run(toggleLink, "a [«word»](https://x.org) b")).toBe("a «word» b");
  });
  test("a caret inside a link takes it off too", () => {
    expect(run(toggleLink, "a [wo‸rd](https://x.org) b")).toBe("a «word» b");
  });
  test("wrap then unwrap returns the text", () => {
    const s = session("a «word» b");
    toggleLink(s);
    const text = s.state.doc.toString();
    expect(text).toBe("a [word]() b");
    const t = session("a [«word»]() b");
    toggleLink(t);
    expect(t.state.doc.toString()).toBe("a word b");
  });
  test("brackets or a blank line in the selection leave it alone", () => {
    for (const text of ["«a [b] c»", "«one\n\ntwo»"]) {
      const s = session(text);
      expect(toggleLink(s)).toBe(false);
      expect(s.marked).toBe(text);
    }
  });
  test("edge spaces stay outside", () => {
    expect(run(toggleLink, "a« word »b")).toBe("a [word](‸) b");
  });
  test("lines outside the selection never change", () => {
    const out = run(toggleLink, "one\n«two»\nthree");
    expect(out.split("\n")[0]).toBe("one");
    expect(out.split("\n")[2]).toBe("three");
  });
  test("code blocks are left alone", () => {
    const text = "```\n«x»\n```";
    expect(run(toggleLink, text)).toBe(text);
  });
  test("it is one undo step", () => {
    const s = session("a «word» b");
    toggleLink(s);
    undo(s);
    expect(s.marked).toBe("a «word» b");
  });
});

describe("Document link", () => {
  test("wraps the selection in double brackets and keeps it selected", () => {
    expect(run(toggleDocumentLink, "a «Scene» b")).toBe("a [[«Scene»]] b");
  });
  test("an empty caret writes an empty pair", () => {
    expect(run(toggleDocumentLink, "a ‸")).toBe("a [[‸]]");
  });
  test("twice returns the original", () => {
    const s = session("a «Scene» b");
    toggleDocumentLink(s);
    s.dispatch(s.state.update({ selection: { anchor: 4, head: 9 } }));
    toggleDocumentLink(s);
    expect(s.state.doc.toString()).toBe("a Scene b");
  });
  test("unwraps and keeps the text", () => {
    expect(run(toggleDocumentLink, "a [[«Scene»]] b")).toBe("a Scene‸ b");
  });
  test("unwrapping an aliased link keeps the shown text", () => {
    expect(run(toggleDocumentLink, "a [[Scene|«the scene»]] b")).toBe("a the scene‸ b");
  });
  test("brackets or a line break in the selection leave it alone", () => {
    for (const text of ["«a [b]»", "«one\ntwo»"]) {
      const s = session(text);
      expect(toggleDocumentLink(s)).toBe(false);
    }
  });
  test("it is one undo step", () => {
    const s = session("a «word»");
    toggleDocumentLink(s);
    undo(s);
    expect(s.marked).toBe("a «word»");
  });
});
