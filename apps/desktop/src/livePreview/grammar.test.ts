import { expect, test } from "vitest";
import { nodeTexts, parseText, randomMarkdown, rng } from "../test-support/livePreview";
import { findFrontmatter } from "./grammar";

test("frontmatter is a node only when the first line opens it and a later line closes it", () => {
  expect(nodeTexts("---\ntitle: x\n---\nbody", "Frontmatter")).toEqual(["---\ntitle: x\n---"]);
  expect(nodeTexts("---\n---\nbody", "Frontmatter")).toEqual(["---\n---"]);
  expect(nodeTexts("---\ntitle: x\n", "Frontmatter")).toEqual([]);
  expect(nodeTexts("\n---\ntitle: x\n---\n", "Frontmatter")).toEqual([]);
  expect(nodeTexts("--- \ntitle: x\n---\n", "Frontmatter")).toEqual([]);
  expect(nodeTexts("text\n---\nmore\n---\n", "Frontmatter")).toEqual([]);
  expect(findFrontmatter("---\na\n---")).toEqual({ closeStart: 6, closeEnd: 9 });
});

test("the dialect nodes parse as whole constructs", () => {
  expect(nodeTexts("a ==b== c", "Highlight")).toEqual(["==b=="]);
  expect(nodeTexts("a <u>b</u> c", "Underline")).toEqual(["<u>b</u>"]);
  expect(nodeTexts("a %%note%% b", "Annotation")).toEqual(["%%note%%"]);
  expect(nodeTexts("a ^[note] b", "Footnote")).toEqual(["^[note]"]);
  expect(nodeTexts("a ^[x [y] z] b", "Footnote")).toEqual(["^[x [y] z]"]);
});

test("an unclosed %% is plain text and an unclosed ^[ is not a footnote", () => {
  expect(nodeTexts("a %%b and then **bold**", "Annotation")).toEqual([]);
  expect(nodeTexts("a %%b and then **bold**", "StrongEmphasis")).toEqual(["**bold**"]);
  expect(nodeTexts("a ^[b", "Footnote")).toEqual([]);
});

test("inside an Annotation nothing else parses", () => {
  expect(nodeTexts("%%a **bold** note%%", "StrongEmphasis")).toEqual([]);
  expect(nodeTexts("%%a **bold** note%%", "Annotation")).toEqual(["%%a **bold** note%%"]);
});

test("a Footnote inside bold stays a Footnote and the bold still parses", () => {
  const text = "**bold ^[note]**";
  expect(nodeTexts(text, "StrongEmphasis")).toEqual([text]);
  expect(nodeTexts(text, "Footnote")).toEqual(["^[note]"]);
});

test("the GFM pieces v0.1.0 renders are in the tree", () => {
  expect(nodeTexts("a ~~b~~ c", "Strikethrough")).toEqual(["~~b~~"]);
  expect(nodeTexts("see https://example.com/x now", "URL")).toEqual(["https://example.com/x"]);
  expect(nodeTexts("| a | b |\n|---|---|\n| 1 | 2 |", "Table").length).toBe(1);
});

test("the tree covers the whole text for 400 random Documents", () => {
  const next = rng(20261210);
  for (let i = 0; i < 400; i++) {
    const text = randomMarkdown(next, 1 + Math.floor(next() * 60));
    const { state, tree } = parseText(text);
    expect(tree.length).toBe(state.doc.length);
  }
});
