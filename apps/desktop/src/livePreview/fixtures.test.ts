import { expect, test } from "vitest";
import table from "../../../../fixtures/dialect/live-preview.json";
import { planOf } from "../test-support/livePreview";

interface Row {
  form: string;
  text: string;
  cursor: number | null;
  project?: string[];
  plan: string[];
}

const rows = table.rows as Row[];

test("the fixture table covers every form v0.1.0 renders", () => {
  const forms = rows.map((r) => r.form.toLowerCase()).join("|");
  for (const form of [
    "atx heading",
    "setext heading",
    "bold",
    "italic",
    "bold italic",
    "strikethrough",
    "inline code",
    "underline",
    "block quote",
    "fenced code",
    "bullet list",
    "ordered list",
    "scene break",
    "external link",
    "bare url",
    "reference link",
    "backslash escape",
    "hard break",
    "highlight",
    "<mark>",
    "coloured highlight",
    "document link",
    "missing document link",
    "comment",
    "annotation",
    "callout",
    "task item",
    "footnote reference",
    "footnote definition",
    "table",
    "math block",
    "multi-line %% block",
    "tag",
    "html tag",
    "image embed",
    "markdown image",
    "missing image",
    "remote image",
    "other embed",
  ]) {
    expect(forms).toContain(form);
  }
});

test.each(rows.map((r) => [r.form, r] as const))("%s", (_name, row) => {
  expect(planOf(row.text, row.cursor ?? row.text.length, row.project)).toEqual(row.plan);
});
