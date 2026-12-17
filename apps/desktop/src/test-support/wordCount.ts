/** Test helper: a generated chapter and the count of its words, built together. */

/** What each form of the chapter shows a reader, counted by hand. The counter does not produce these. */
const FORMS: [text: string, words: number][] = [
  ["plain words that make up a sentence in the manuscript voice", 11],
  ["**bold words** in a sentence of plain text", 8],
  ["*italic words* and a few more plain words", 8],
  ["***both*** at once with ~~strike~~ and <u>underline</u>", 7],
  [
    "`inline code` next to [an external link](https://example.com/a) and https://example.org/bare",
    9,
  ],
  ["a reference [link][r1] and a backslash \\* escape and a ==🔵highlight== here", 11],
  ["a note%%kept words%% and a footnote^[kept footnote text] in the line", 11],
];

/** A chapter of about `words` words with every form, and the count of the words a reader sees, built alongside. */
export function chapter(words: number): { text: string; words: number } {
  const out: string[] = ["---", "title: Chapter title words", "tags: [a, b]", "---", ""];
  let shown = 0;
  let n = 0;
  while (shown < words) {
    n++;
    if (n % 40 === 1) {
      out.push(`## Section ${n}`, "");
      shown += 2;
    }
    if (n % 25 === 0) {
      out.push("> a quoted passage with **bold** inside", "");
      shown += 6;
    }
    if (n % 30 === 0) {
      out.push("- first item", "  - nested item", "- second item", "");
      shown += 6;
    }
    if (n % 35 === 0) {
      out.push("```js", "const a = 1;", "```", "");
      shown += 3;
    }
    if (n % 50 === 0) out.push("***", "");
    const picks = [0, 1, 2, 3, 4, 5, 6].map(
      (i) => FORMS[(i + n) % FORMS.length] as [string, number],
    );
    out.push(picks.map((p) => p[0]).join(" "), "");
    shown += picks.reduce((sum, p) => sum + p[1], 0);
  }
  out.push("[r1]: https://example.com/ref", "");
  return { text: out.join("\n"), words: shown };
}
