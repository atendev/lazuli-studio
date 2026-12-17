import { expect, test } from "vitest";
import {
  BINDER_DEFAULT,
  BINDER_MAX,
  BINDER_MIN,
  clampBinderWidth,
  dropTarget,
  edgeScrollSpeed,
  folderIds,
  isWithin,
  keyboardMove,
  kindOf,
  renameProblem,
  titleOf,
  visibleRows,
} from "./binderModel";
import type { BinderDto, NodeDto } from "./bindings";

const doc = (id: string, name: string): NodeDto => ({ id, name });
const folder = (id: string, name: string, children: NodeDto[] = []): NodeDto => ({
  id,
  name,
  children,
});
const tree = (
  manuscript: NodeDto[],
  research: NodeDto[] = [],
  trash: NodeDto[] = [],
): BinderDto => ({
  manuscript,
  research,
  trash,
  missing: [],
});

test("kindOf tells a Folder, a Document, an image, a PDF and any other file apart", () => {
  expect(kindOf(folder("f", "Part 1"))).toBe("folder");
  expect(kindOf(doc("d", "Chapter 1.md"))).toBe("document");
  expect(kindOf(doc("d", "Chapter 1.MD"))).toBe("document");
  expect(kindOf(doc("d", "Chapter 1.5.md"))).toBe("document");
  expect(kindOf(doc("d", "Chapter 1.5"))).toBe("other");
  expect(kindOf(doc("n", "Chapter 1"))).toBe("other");
  expect(kindOf(doc("e", ".md"))).toBe("other");
  expect(kindOf(doc("i", "map.PNG"))).toBe("image");
  expect(kindOf(doc("p", "paper.pdf"))).toBe("pdf");
  expect(kindOf(doc("o", "data.csv"))).toBe("other");
});

test("titleOf drops .md from a Document and keeps the name of anything else", () => {
  expect(titleOf(doc("d", "Chapter 1.md"))).toBe("Chapter 1");
  expect(titleOf(doc("d", "Chapter 1.5.md"))).toBe("Chapter 1.5");
  expect(titleOf(doc("p", "paper.pdf"))).toBe("paper.pdf");
  expect(titleOf(folder("f", "Part 1.md"))).toBe("Part 1.md");
});

test("visibleRows hides the children of a Folder that is closed", () => {
  const t = tree([folder("f", "Part", [doc("a", "A")]), doc("b", "B")]);
  expect(visibleRows(t, new Set()).map((r) => r.node.id)).toEqual(["f", "b"]);
  const open = visibleRows(t, new Set(["f"]));
  expect(open.map((r) => [r.node.id, r.depth, r.parent])).toEqual([
    ["f", 0, null],
    ["a", 1, "f"],
    ["b", 0, null],
  ]);
});

test("folderIds and isWithin walk every section", () => {
  const t = tree([folder("f", "Part", [folder("g", "Inner")])], [folder("r", "Notes")]);
  expect(folderIds(t).sort()).toEqual(["f", "g", "r"]);
  expect(isWithin(t, "f", "g")).toBe(true);
  expect(isWithin(t, "f", "f")).toBe(true);
  expect(isWithin(t, "g", "f")).toBe(false);
});

test("renameProblem names each blocked character and a case-only clash", () => {
  const siblings = [doc("a", "Chapter 1.md"), doc("b", "Chapter 2.md")];
  expect(renameProblem(siblings, "b", "a:b")).toBe("A name can't contain : so choose another.");
  expect(renameProblem(siblings, "b", "chapter 1")).toBe("Name is already used here.");
  expect(renameProblem(siblings, "b", "Chapter 2")).toBeNull();
  expect(renameProblem(siblings, "b", "CHAPTER 2")).toBeNull();
  expect(renameProblem(siblings, "b", "  ")).toContain("empty");
  expect(renameProblem([...siblings, doc("c", "Notes")], "b", "Notes")).toBeNull();
  expect(renameProblem([...siblings, doc("c", "Notes.md")], "b", "notes")).toBe(
    "Name is already used here.",
  );
});

test("dropTarget gives the final index for a move inside one parent", () => {
  const t = tree([doc("a", "A"), doc("b", "B"), doc("c", "C")]);
  const rows = visibleRows(t, new Set());
  expect(dropTarget(t, rows, "a", "c", 0.9)).toMatchObject({
    parent: { section: "manuscript" },
    index: 2,
  });
  expect(dropTarget(t, rows, "a", "c", 0.1)).toMatchObject({ index: 1, before: "c" });
  expect(dropTarget(t, rows, "c", "a", 0.1)).toMatchObject({ index: 0 });
  expect(dropTarget(t, rows, "c", "a", 0.9)).toMatchObject({ index: 1 });
  expect(dropTarget(t, rows, "a", "a", 0.5)).toBeNull();
});

test("dropTarget puts an Item into a Folder, across sections, and never inside itself", () => {
  const t = tree(
    [doc("a", "A"), folder("f", "F", [doc("x", "X"), folder("g", "G")])],
    [doc("r", "R")],
  );
  const rows = visibleRows(t, new Set(["f"]));
  expect(dropTarget(t, rows, "a", "f", 0.5)).toMatchObject({
    parent: { item: "f" },
    index: 2,
    into: "f",
  });
  expect(dropTarget(t, rows, "x", "f", 0.5)).toMatchObject({ parent: { item: "f" }, index: 1 });
  expect(dropTarget(t, rows, "a", "r", 0.1)).toMatchObject({
    parent: { section: "research" },
    index: 0,
  });
  expect(dropTarget(t, rows, "f", "g", 0.5)).toBeNull();
  expect(dropTarget(t, rows, "g", "x", 0.9)).toMatchObject({ parent: { item: "f" }, index: 1 });
});

test("clampBinderWidth keeps the width inside its limits", () => {
  expect(clampBinderWidth(null)).toBe(BINDER_DEFAULT);
  expect(clampBinderWidth(Number.NaN)).toBe(BINDER_DEFAULT);
  expect(clampBinderWidth(10)).toBe(BINDER_MIN);
  expect(clampBinderWidth(9000)).toBe(BINDER_MAX);
  expect(clampBinderWidth(300.4)).toBe(300);
});

test("keyboardMove gives the final slot for up, down, in and out, and null when it cannot move", () => {
  const t = tree(
    [folder("f", "F", [doc("x", "X.md"), doc("y", "Y.md")]), doc("b", "B.md"), doc("c", "C.md")],
    [],
    [doc("t", "T.md")],
  );
  const rows = visibleRows(t, new Set(["f"]));
  const m = (id: string, key: "up" | "down" | "in" | "out") => keyboardMove(t, rows, id, key);
  expect(m("b", "up")).toEqual({ parent: { section: "manuscript" }, index: 0 });
  expect(m("b", "down")).toEqual({ parent: { section: "manuscript" }, index: 2 });
  expect(m("f", "up")).toBeNull();
  expect(m("c", "down")).toBeNull();
  expect(m("y", "up")).toEqual({ parent: { item: "f" }, index: 0 });
  expect(m("b", "in")).toEqual({ parent: { item: "f" }, index: 2 });
  expect(m("c", "in")).toBeNull();
  expect(m("x", "in")).toBeNull();
  expect(m("x", "out")).toEqual({ parent: { section: "manuscript" }, index: 1 });
  expect(m("b", "out")).toBeNull();
  expect(m("t", "up")).toBeNull();
});

test("edgeScrollSpeed is zero in the middle and ramps toward the edges", () => {
  expect(edgeScrollSpeed(200, 0, 400)).toBe(0);
  expect(edgeScrollSpeed(0, 0, 400)).toBe(-16);
  expect(edgeScrollSpeed(31, 0, 400)).toBe(-1);
  expect(edgeScrollSpeed(400, 0, 400)).toBe(16);
  expect(edgeScrollSpeed(384, 0, 400)).toBe(8);
});
