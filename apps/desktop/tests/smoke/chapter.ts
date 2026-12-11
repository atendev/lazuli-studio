// A long chapter for the live preview and restore checks. It is the generator of
// src/livePreview/perf.test.ts (ticket 018) with a known first line, so a spec can tell when the
// editor shows it. Node side only: the specs write it to disk.

export const OPENING_LINE = "Opening line of the long chapter.";

const FORMS = [
  "plain words that make up a sentence in the manuscript voice",
  "**bold words** in a sentence of plain text",
  "*italic words* and a few more plain words",
  "***both*** at once with ~~strike~~ and <u>underline</u>",
  "`inline code` next to [an external link](https://example.com/a) and https://example.org/bare",
  "a reference [link][r1] and a backslash \\* escape and a ==🔵highlight== here",
  "a note%%kept words%% and a footnote^[kept footnote text] in the line",
];

/** About `words` words of Markdown with every v0.1.0 form, starting with OPENING_LINE after the properties. */
export function chapter(words: number): string {
  const out: string[] = ["---", "title: Chapter", "tags: [a, b]", "---", "", OPENING_LINE, ""];
  let count = 0;
  let n = 0;
  while (count < words) {
    n++;
    if (n % 40 === 1) out.push(`## Section ${n}`, "");
    if (n % 25 === 0) out.push("> a quoted passage with **bold** inside", "");
    if (n % 30 === 0) out.push("- first item", "  - nested item", "- second item", "");
    if (n % 35 === 0) out.push("```js", "const a = 1;", "```", "");
    if (n % 50 === 0) out.push("***", "");
    const para = [0, 1, 2, 3, 4, 5, 6].map((i) => FORMS[(i + n) % FORMS.length]).join(" ");
    out.push(para, "");
    count += para.split(/\s+/).length;
  }
  out.push("[r1]: https://example.com/ref", "");
  return out.join("\n");
}
