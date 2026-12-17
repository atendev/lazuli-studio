import { expect, test } from "vitest";
import { fitContextMenu, stepEnabled, typeAhead } from "./contextMenuModel";

const view = { width: 400, height: 300 };
const size = { width: 150, height: 80 };

test("a menu that fits stays where the pointer is", () => {
  expect(fitContextMenu({ x: 20, y: 30 }, size, view, 8)).toEqual({
    left: 20,
    top: 30,
    maxHeight: 284,
  });
});

test("a menu past the right or bottom edge is pulled back inside the margin", () => {
  const at = fitContextMenu({ x: 399, y: 299 }, size, view, 8);
  expect(at.left).toBe(400 - 150 - 8);
  expect(at.top).toBe(300 - 80 - 8);
});

test("a menu taller than the window is capped and pinned to the top margin", () => {
  const at = fitContextMenu({ x: 10, y: 200 }, { width: 150, height: 900 }, view, 8);
  expect(at.maxHeight).toBe(284);
  expect(at.top).toBe(8);
});

test("a menu wider than the window starts at the left margin", () => {
  expect(fitContextMenu({ x: 50, y: 10 }, { width: 500, height: 40 }, view, 8).left).toBe(8);
});

test("stepEnabled wraps and skips disabled choices", () => {
  const d = [false, true, false];
  expect(stepEnabled(d, 0, 1)).toBe(2);
  expect(stepEnabled(d, 2, 1)).toBe(0);
  expect(stepEnabled(d, 0, -1)).toBe(2);
  expect(stepEnabled(d, -1, 1)).toBe(0);
  expect(stepEnabled([true, true], 0, 1)).toBe(-1);
  expect(stepEnabled([], 0, 1)).toBe(-1);
});

test("typeAhead finds the next enabled label that starts with the letter", () => {
  const items = [
    { label: "New Document" },
    { label: "New Folder" },
    { label: "Rename", disabled: true },
  ];
  expect(typeAhead(items, 0, "n")).toBe(1);
  expect(typeAhead(items, 1, "N")).toBe(0);
  expect(typeAhead(items, 0, "r")).toBe(-1);
});
