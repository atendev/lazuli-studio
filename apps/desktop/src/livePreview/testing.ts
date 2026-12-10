import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState, type Extension } from "@codemirror/state";
import type { Tree } from "@lezer/common";
import { planDecorations } from "./decorations";
import { lazuliMarkdown } from "./grammar";

export function parseText(
  text: string,
  extra: Extension[] = [],
): { state: EditorState; tree: Tree } {
  const state = EditorState.create({ doc: text, extensions: [lazuliMarkdown(), ...extra] });
  const tree = ensureSyntaxTree(state, state.doc.length, 5000);
  if (!tree) throw new Error("the parse did not finish");
  return { state, tree };
}

/** `Name` for every node of that name, as the text it covers. */
export function nodeTexts(text: string, name: string): string[] {
  const { tree } = parseText(text);
  const out: string[] = [];
  tree.iterate({
    enter(node) {
      if (node.name === name) out.push(text.slice(node.from, node.to));
    },
  });
  return out;
}

/** A small seeded generator, so a failing case can be replayed from its seed. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x1_0000_0000;
  };
}

const PIECES = [
  "# ",
  "## ",
  "###### ",
  "> ",
  ">> ",
  "- ",
  "* ",
  "+ ",
  "1. ",
  "10) ",
  "- [ ] ",
  "---",
  "***",
  "* * *",
  "___",
  "===",
  "```",
  "```js",
  "~~~",
  "    ",
  "\t",
  "**",
  "*",
  "_",
  "__",
  "~~",
  "==",
  "==🔵",
  "%%",
  "%%🔴 ",
  "^[",
  "]",
  "[",
  "](",
  ")",
  "[[",
  "]]",
  "![[",
  "![",
  "`",
  "``",
  "<u>",
  "</u>",
  "<mark>",
  "<b>",
  "<!--",
  "-->",
  "\\",
  "\\*",
  "https://example.com/a?b=c",
  "<https://x.org>",
  "www.example.com",
  "[a]: https://x.org",
  "| a | b |",
  "|---|---|",
  "$",
  "$$",
  "#tag",
  "---\ntitle: x\n---",
  "…",
  "é",
  "日本語",
  "😀",
  " ",
  "  ",
  " ",
  "\n",
  "\n\n",
  "\n",
  "word",
  "words",
  "a",
  "b c",
  "Chapter two",
  "\r",
  "\u2028",
];

/** Random Markdown-ish text that leans on every delimiter the dialect knows. */
export function randomMarkdown(next: () => number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) out += PIECES[Math.floor(next() * PIECES.length)];
  return out;
}

/** The plan for `text` with the cursor at `cursor` (default: the end), one `from-to kind class` string per piece. */
export function planOf(text: string, cursor = text.length): string[] {
  const { state } = parseText(text);
  const withSel = state.update({ selection: { anchor: cursor } }).state;
  return planDecorations(withSel, [{ from: 0, to: withSel.doc.length }]).map(
    (p) =>
      `${p.from}-${p.to} ${p.kind}${p.cls ? ` ${p.cls}` : ""}${p.widget ? ` ${p.widget}` : ""}${p.image ? ` ${p.image.src}${p.image.width ? ` w${p.image.width}` : ""}` : ""}`,
  );
}
