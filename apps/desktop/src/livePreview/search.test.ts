import { expect, test } from "vitest";
import { parseText } from "../test-support/livePreview";
import { planDecorations } from "./plan";

function planWithSelection(text: string, anchor: number, head: number): string[] {
  const { state } = parseText(text);
  const s = state.update({ selection: { anchor, head } }).state;
  return planDecorations(s, [{ from: 0, to: s.doc.length }]).map(
    (p) => `${p.from}-${p.to} ${p.kind}${p.cls ? ` ${p.cls}` : ""}`,
  );
}

// Find and replace (ticket 022) searches the document text and selects the match, so a match that sits
// in a hidden marker must show its source once it is the selection.
test("a selected match inside a hidden marker reveals that marker's source", () => {
  const text = "a **bold** word\n\nend";
  expect(planWithSelection(text, text.length, text.length)).toContain("2-4 hide");
  const at = text.indexOf("**");
  const plan = planWithSelection(text, at, at + 2);
  expect(plan.some((p) => p.includes("hide"))).toBe(false);
  expect(plan).toContain("2-10 mark lp-strong");
});

test("a selected match in a link's hidden target reveals the target", () => {
  const text = "a [t](https://x.org) c\n\nend";
  const at = text.indexOf("x.org");
  const plan = planWithSelection(text, at, at + 5);
  expect(plan.some((p) => p.includes("hide"))).toBe(false);
});
