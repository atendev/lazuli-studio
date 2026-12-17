import { expect, test } from "vitest";
import { planOf } from "../test-support/livePreview";

// Each case lists the plan with the cursor on a later line (off the element) and, where it matters, on it.

const OFF = (text: string): string[] => planOf(`${text}\n\nend`);

test.each([
  ["**b**", "0-5 mark lp-strong", ["0-2 hide", "3-5 hide"]],
  ["*i*", "0-3 mark lp-em", ["0-1 hide", "2-3 hide"]],
  ["***bi***", "0-8 mark lp-em", ["0-1 hide"]],
  ["~~s~~", "0-5 mark lp-strike", ["0-2 hide", "3-5 hide"]],
  ["<u>u</u>", "0-8 mark lp-underline", ["0-3 hide", "4-8 hide"]],
  ["`c`", "0-3 mark lp-icode", ["0-1 hide", "2-3 hide"]],
])("%s renders and hides its marks off the cursor", (text, cls, hides) => {
  const plan = OFF(text);
  expect(plan).toContain(cls);
  for (const h of hides) expect(plan).toContain(h);
  expect(planOf(text, 1).some((p) => p.includes("hide"))).toBe(false);
});

test("bold italic parses as one strong and one em, each with its own marks", () => {
  const plan = OFF("***bi***");
  expect(plan.filter((p) => p.includes("lp-strong") || p.includes("lp-em"))).toHaveLength(2);
});

test("links: inline link renders, external gets the underline, no URL or label stays plain", () => {
  const ext = OFF("[a](https://x.org)");
  expect(ext).toContain("1-2 mark lp-link lp-link-ext");
  expect(ext).toContain("0-1 hide");
  expect(ext).toContain("2-18 hide");
  expect(OFF("[a](doc)")).toContain("1-2 mark lp-link");
  expect(OFF("[a](doc)")).not.toContain("1-2 mark lp-link lp-link-ext");
  expect(OFF("[a]")).toEqual([]);
  expect(OFF("[](https://x.org)").some((p) => p.includes("lp-link"))).toBe(false);
});

test("bare URL, <url> and reference link", () => {
  expect(OFF("see https://x.org now")).toContain("4-17 mark lp-link lp-link-ext");
  const auto = OFF("<https://y.org>");
  expect(auto).toContain("1-14 mark lp-link lp-link-ext");
  expect(auto).toContain("0-1 hide");
  const ref = OFF("[c][d]\n\n[d]: https://z.org");
  expect(ref).toContain("1-2 mark lp-link");
  expect(ref).toContain("0-1 hide");
  expect(ref).toContain("2-6 hide");
});

test("backslash escape hides the backslash off the cursor and a hard break gets its class", () => {
  expect(OFF("a \\* b")).toContain("2-3 hide");
  expect(planOf("a \\* b", 3).some((p) => p.includes("hide"))).toBe(false);
  expect(OFF("a  \nb").some((p) => p.includes("lp-hardbreak"))).toBe(true);
});

test("the cursor reveals one element at a time", () => {
  const text = "*a* **b**";
  const inBold = planOf(text, 6);
  expect(inBold).toContain("0-1 hide");
  expect(inBold).toContain("2-3 hide");
  expect(inBold.some((p) => p.startsWith("4-6 hide") || p.startsWith("8-9 hide"))).toBe(false);
});
