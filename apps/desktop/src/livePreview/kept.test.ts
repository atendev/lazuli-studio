import { expect, test } from "vitest";
import { parseText, planOf } from "../test-support/livePreview";
import { KEPT_HINT, keptHintAt } from "./decorations";

const OFF = (text: string): string[] => planOf(`${text}\n\nend`);

test("partial rule: bold keeps ^[note] as characters inside the bold", () => {
  const plan = OFF("**bold ^[note]**");
  expect(plan).toContain("0-16 mark lp-strong");
  expect(plan).toContain("0-2 hide");
  expect(plan).toContain("7-14 mark lp-kept");
  expect(plan).toContain("7-9 mark lp-kept-mark");
  expect(plan).toContain("13-14 mark lp-kept-mark");
  expect(plan).toContain("9-13 mark lp-kept-words");
});

test("partial rule: a %% annotation shows every character and renders nothing inside it", () => {
  const plan = OFF("%%a **bold** note%%");
  expect(plan).toContain("0-19 mark lp-kept");
  expect(plan.some((p) => p.includes("lp-strong") || p.includes("hide"))).toBe(false);
});

test("partial rule: an unclosed %% is plain text and the rest still renders", () => {
  const plan = OFF("%%a **bold**");
  expect(plan.some((p) => p.includes("lp-kept"))).toBe(false);
  expect(plan).toContain("4-12 mark lp-strong");
});

test("multi-line annotations and tables are source blocks", () => {
  const ann = OFF("%%a\nb%%");
  expect(ann).toContain("0-0 line lp-source-block lp-source-first");
  expect(ann).toContain("4-4 line lp-source-block lp-source-last");
  const table = OFF("| a | b |\n|---|---|\n| 1 | 2 |");
  expect(table.filter((p) => p.includes("lp-source-mono"))).toHaveLength(3);
});

test("kept forms: html, comments, task marker, callout head, reference definition, math and tags", () => {
  expect(
    OFF("a <b>x</b>").filter((p) => p.includes("lp-kept lp-kept-mark") || p.endsWith("lp-kept")),
  ).not.toEqual([]);
  expect(OFF("<!-- c -->").some((p) => p.endsWith("lp-kept"))).toBe(true);
  expect(OFF("- [ ] t")).toContain("2-5 mark lp-kept");
  expect(OFF("> [!note] Title\n> body")).toContain("2-9 mark lp-kept lp-kept-mark");
  expect(OFF("[d]: https://z.org").some((p) => p.endsWith("lp-kept"))).toBe(true);
  expect(OFF("$x$ and #tag")).toEqual([]);
});

test("the hover hint text is the one the design system fixes", () => {
  expect(KEPT_HINT).toBe("Kept as written. Lazuli does not render this yet.");
});

function hintAt(text: string, pos: number): string | null {
  const tip = keptHintAt(parseText(text).state, pos);
  return tip ? (tip.create({} as never).dom.textContent ?? null) : null;
}

test("the hover hint shows on a kept span and nowhere else", () => {
  const text = "plain %%a note%% plain";
  expect(hintAt(text, text.indexOf("note"))).toBe(KEPT_HINT);
  expect(hintAt(text, 2)).toBeNull();
  expect(hintAt(text, text.length)).toBeNull();
});

test("the hover hint never shows on frontmatter", () => {
  const text = "---\nnote: %%not kept%% and ^[x]\n---\n\nbody";
  expect(hintAt(text, text.indexOf("%%") + 3)).toBeNull();
  expect(hintAt(text, text.indexOf("^[") + 1)).toBeNull();
});
