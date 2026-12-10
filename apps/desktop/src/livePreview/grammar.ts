import { defineLanguageFacet, Language, LanguageSupport } from "@codemirror/language";
import type { Input } from "@lezer/common";
import {
  type BlockContext,
  parser as baseParser,
  type DelimiterType,
  GFM,
  type InlineContext,
  type MarkdownConfig,
} from "@lezer/markdown";

/**
 * The one grammar of the Lazuli dialect: CommonMark and the GFM pieces v0.1.0 needs, plus the forms
 * Obsidian adds. Later tickets extend this file with more node types, never a second grammar.
 *
 * Node names this file adds: `Frontmatter`, `Underline`, `Highlight`, `Annotation` and `Footnote`, each
 * with its `…Mark` children for the delimiters; `WikiLink`, `Embed` (with `WikiMark`), `FootnoteRef`,
 * `AnnotationBlock` and `MathBlock`.
 */

const MAX_FRONTMATTER_SCAN = 64 * 1024;

/** Where the frontmatter block of the Document being parsed ends, found once per parse in `wrap`. */
const frontmatterOf = new WeakMap<object, { closeStart: number; closeEnd: number }>();

/**
 * The same rule as the core's `frontmatter` module: a `---` line on the very first line, closed by a later
 * `---` line. An unclosed block is not a block.
 */
export function findFrontmatter(text: string): { closeStart: number; closeEnd: number } | null {
  if (!(text.startsWith("---\n") || text.startsWith("---\r\n"))) return null;
  let pos = text.indexOf("\n") + 1;
  while (pos <= text.length) {
    let end = text.indexOf("\n", pos);
    if (end < 0) end = text.length;
    const lineEnd = text.charCodeAt(end - 1) === 13 ? end - 1 : end;
    if (end > pos && text.slice(pos, lineEnd) === "---")
      return { closeStart: pos, closeEnd: lineEnd };
    if (end >= text.length) return null;
    pos = end + 1;
  }
  return null;
}

function readHead(input: Input): string {
  return input.read(0, Math.min(input.length, MAX_FRONTMATTER_SCAN));
}

const Frontmatter: MarkdownConfig = {
  defineNodes: ["Frontmatter"],
  wrap: (inner, input) => {
    const found = findFrontmatter(readHead(input));
    if (found) frontmatterOf.set(inner, found);
    return inner;
  },
  parseBlock: [
    {
      name: "Frontmatter",
      before: "HorizontalRule",
      parse(cx: BlockContext) {
        const found = frontmatterOf.get(cx);
        if (!found || cx.lineStart !== 0 || cx.depth > 1) return false;
        while (cx.lineStart < found.closeStart) {
          if (!cx.nextLine()) return false;
        }
        cx.nextLine();
        cx.addElement(cx.elt("Frontmatter", 0, found.closeEnd));
        return true;
      },
    },
  ],
};

const PUNCT = /[!-/:-@[-`{-~\p{P}]/u;

function delimiter(cx: InlineContext, type: DelimiterType, pos: number, len: number): number {
  const before = cx.slice(pos - 1, pos);
  const after = cx.slice(pos + len, pos + len + 1);
  const spaceBefore = /\s|^$/.test(before);
  const spaceAfter = /\s|^$/.test(after);
  const punctBefore = PUNCT.test(before);
  const punctAfter = PUNCT.test(after);
  return cx.addDelimiter(
    type,
    pos,
    pos + len,
    !spaceAfter && (!punctAfter || spaceBefore || punctBefore),
    !spaceBefore && (!punctBefore || spaceAfter || punctAfter),
  );
}

const HighlightDelim: DelimiterType = { resolve: "Highlight", mark: "HighlightMark" };
const UnderlineDelim: DelimiterType = { resolve: "Underline", mark: "UnderlineMark" };

const Highlight: MarkdownConfig = {
  defineNodes: ["Highlight", "HighlightMark"],
  parseInline: [
    {
      name: "Highlight",
      parse(cx, next, pos) {
        if (next !== 61 || cx.char(pos + 1) !== 61 || cx.char(pos + 2) === 61) return -1;
        return delimiter(cx, HighlightDelim, pos, 2);
      },
      after: "Emphasis",
    },
  ],
};

const Underline: MarkdownConfig = {
  defineNodes: ["Underline", "UnderlineMark"],
  parseInline: [
    {
      name: "Underline",
      before: "HTMLTag",
      parse(cx, next, pos) {
        if (next !== 60) return -1;
        const head = cx.slice(pos, pos + 4).toLowerCase();
        if (head.startsWith("<u>"))
          return cx.addDelimiter(UnderlineDelim, pos, pos + 3, true, false);
        if (head === "</u>") return cx.addDelimiter(UnderlineDelim, pos, pos + 4, false, true);
        return -1;
      },
    },
  ],
};

/** Only a closed `%%…%%` pair is an Annotation. An unclosed `%%` stays plain text. */
const Annotation: MarkdownConfig = {
  defineNodes: ["Annotation", "AnnotationMark"],
  parseInline: [
    {
      name: "Annotation",
      before: "Emphasis",
      parse(cx, next, pos) {
        if (next !== 37 || cx.char(pos + 1) !== 37) return -1;
        const close = cx.slice(pos + 2, cx.end).indexOf("%%");
        if (close < 0) return -1;
        const end = pos + 2 + close + 2;
        return cx.addElement(
          cx.elt("Annotation", pos, end, [
            cx.elt("AnnotationMark", pos, pos + 2),
            cx.elt("AnnotationMark", end - 2, end),
          ]),
        );
      },
    },
  ],
};

/** `^[note]`, with nested brackets and `\]` allowed. */
const Footnote: MarkdownConfig = {
  defineNodes: ["Footnote", "FootnoteMark"],
  parseInline: [
    {
      name: "Footnote",
      before: "Link",
      parse(cx, next, pos) {
        if (next !== 94 || cx.char(pos + 1) !== 91) return -1;
        let depth = 1;
        for (let i = pos + 2; i < cx.end; i++) {
          const ch = cx.char(i);
          if (ch === 92) i++;
          else if (ch === 91) depth++;
          else if (ch === 93 && --depth === 0) {
            return cx.addElement(
              cx.elt("Footnote", pos, i + 1, [
                cx.elt("FootnoteMark", pos, pos + 2),
                cx.elt("FootnoteMark", i, i + 1),
              ]),
            );
          }
        }
        return -1;
      },
    },
  ],
};

/**
 * `[[Name]]`, `[[Name|text]]`, `[[Name#Heading]]` and the embed `![[file]]`, all on one line. The embed is
 * its own construct, never a link with a `!` (partial rule 7). A target may not hold `[` or `]`.
 */
const WikiLinks: MarkdownConfig = {
  defineNodes: ["WikiLink", "Embed", "WikiMark"],
  parseInline: [
    {
      name: "WikiLink",
      before: "Link",
      parse(cx, next, pos) {
        const embed = next === 33;
        if (
          embed
            ? cx.char(pos + 1) !== 91 || cx.char(pos + 2) !== 91
            : next !== 91 || cx.char(pos + 1) !== 91
        )
          return -1;
        const open = pos + (embed ? 3 : 2);
        for (let i = open; i < cx.end; i++) {
          const ch = cx.char(i);
          if (ch === 10 || ch === 13 || ch === 91) return -1;
          if (ch === 93) {
            if (i === open || cx.char(i + 1) !== 93) return -1;
            return cx.addElement(
              cx.elt(embed ? "Embed" : "WikiLink", pos, i + 2, [
                cx.elt("WikiMark", pos, open),
                cx.elt("WikiMark", i, i + 2),
              ]),
            );
          }
        }
        return -1;
      },
    },
  ],
};

/** `[^id]`: the marker of a reference footnote. Its `[^id]: text` line is a link reference definition. */
const FootnoteRef: MarkdownConfig = {
  defineNodes: ["FootnoteRef"],
  parseInline: [
    {
      name: "FootnoteRef",
      before: "Link",
      parse(cx, next, pos) {
        if (next !== 91 || cx.char(pos + 1) !== 94) return -1;
        for (let i = pos + 2; i < cx.end; i++) {
          const ch = cx.char(i);
          if (ch === 93)
            return i === pos + 2 ? -1 : cx.addElement(cx.elt("FootnoteRef", pos, i + 1));
          if (ch === 91 || ch === 32 || ch === 9 || ch === 10 || ch === 13) return -1;
        }
        return -1;
      },
    },
  ],
};

/**
 * A multi-line `%%…%%` or `$$…$$` block: a line that opens the marker without closing it, and the first
 * later marker. Blank lines inside stay inside. An opener with no closer is plain text, so typing `%%` never
 * turns the rest of the Document into source (partial rule 1).
 */
function sourceBlock(name: "AnnotationBlock" | "MathBlock", marker: string): MarkdownConfig {
  const closeOf = (cx: BlockContext, line: { text: string; pos: number }): number => {
    if (cx.depth > 1 || line.pos > 3) return -1;
    const rest = line.text.slice(line.pos);
    if (!rest.startsWith(marker) || rest.indexOf(marker, marker.length) >= 0) return -1;
    const input = (cx as unknown as { input: Input }).input;
    const after = cx.lineStart + line.text.length;
    const tail = input.read(after, Math.min(input.length, after + MAX_BLOCK_SCAN));
    const at = tail.indexOf(marker);
    if (at < 0) return -1;
    const nl = tail.indexOf("\n", at);
    return nl < 0 ? Math.min(input.length, after + tail.length) : after + nl;
  };
  return {
    defineNodes: [name],
    parseBlock: [
      {
        name,
        before: "HorizontalRule",
        parse(cx: BlockContext, line) {
          const end = closeOf(cx, line);
          if (end < 0) return false;
          const from = cx.lineStart;
          const current = (cx as unknown as { line: { text: string } }).line;
          while (cx.lineStart + current.text.length < end) {
            if (!cx.nextLine()) break;
          }
          cx.nextLine();
          cx.addElement(cx.elt(name, from, end));
          return true;
        },
        endLeaf: (cx, line) => closeOf(cx, line) >= 0,
      },
    ],
  };
}

const MAX_BLOCK_SCAN = 256 * 1024;

/** The Lezer language every live preview extension reads. */
export const lazuliLanguage = new Language(
  defineLanguageFacet(),
  baseParser.configure([
    GFM,
    Frontmatter,
    sourceBlock("AnnotationBlock", "%%"),
    sourceBlock("MathBlock", "$$"),
    Highlight,
    Underline,
    Annotation,
    Footnote,
    FootnoteRef,
    WikiLinks,
  ]),
  [],
  "lazuli-markdown",
);

export function lazuliMarkdown(): LanguageSupport {
  return new LanguageSupport(lazuliLanguage);
}
