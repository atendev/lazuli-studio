import { expect, test } from "vitest";
import { planOf } from "../test-support/livePreview";

// The cursor sits at the end of the text unless a test says otherwise, so the last line is the touched one.

test("ATX heading: the line class is always set, the marker hides only off the cursor line", () => {
  const text = "# Title\n\nbody";
  expect(planOf(text)).toContain("0-0 line lp-h lp-h1");
  expect(planOf(text)).toContain("0-2 hide");
  expect(planOf(text, 3)).not.toContain("0-2 hide");
  expect(planOf(text, 3)).toContain("0-0 line lp-h lp-h1");
});

test("setext heading: text lines render, the underline stays visible as a marker line", () => {
  const plan = planOf("Set\n===\n\nbody");
  expect(plan).toContain("0-0 line lp-h lp-h1");
  expect(plan).toContain("4-4 line lp-setext-rule");
  expect(plan.some((p) => p.includes("hide") && p.startsWith("4-"))).toBe(false);
});

test("block quote: every line gets the rule, the marker hides off the cursor line", () => {
  const plan = planOf("> a\n> b\n\nend");
  expect(plan.filter((p) => p.includes("lp-quote"))).toHaveLength(2);
  expect(plan).toContain("0-2 hide");
  expect(planOf("> a\n> b\n\nend", 1)).not.toContain("0-2 hide");
});

test("fenced code: fence lines keep their height and hide their text until the cursor is inside", () => {
  const text = "```js\ncode\n```\n\nend";
  const off = planOf(text);
  expect(off).toContain("0-0 line lp-code lp-code-first lp-fence");
  expect(off).toContain("6-6 line lp-code");
  expect(off).toContain("11-11 line lp-code lp-code-last lp-fence");
  expect(off).toContain("0-5 mark lp-fence-hidden");
  expect(planOf(text, 8).some((p) => p.includes("lp-fence-hidden"))).toBe(false);
});

test("lists: a bullet widget off the cursor line, numbers as written, hanging indent by depth", () => {
  const text = "- a\n  - b\n1. n\n\nend";
  const plan = planOf(text);
  expect(plan).toContain("0-2 widget bullet");
  expect(plan).toContain("6-8 widget bullet");
  expect(plan).toContain("4-6 hide");
  expect(plan).toContain("10-13 mark lp-num");
  expect(plan.some((p) => p.includes("--lp-depth:2"))).toBe(false);
  expect(planOf(text, 1)).not.toContain("0-2 widget bullet");
});

test("scene break: a centred widget off the cursor line, the source stays in the file", () => {
  const plan = planOf("***\n\nend");
  expect(plan).toContain("0-0 line lp-scene");
  expect(plan).toContain("0-3 widget scene");
  expect(planOf("***\n\nend", 1)).not.toContain("0-3 widget scene");
});

test("an indented code block is kept as source, not decorated as a block", () => {
  const plan = planOf("    code\n\nend");
  expect(plan).toEqual(["4-8 mark lp-kept"]);
});
