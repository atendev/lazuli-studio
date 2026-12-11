import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import type { EditorState, Text } from "@codemirror/state";
import type { Tree } from "@lezer/common";

/**
 * The Document word count: the words a reader would see, counted from the editor's Lezer parse tree.
 * The rules are in `fixtures/word-count/README.md`, which the core counter has to pass as well.
 *
 * Two steps. `visibleText` cuts out what a reader does not see (frontmatter, Markdown marks, link targets,
 * `%%…%%` note text, images) and keeps the rest in order. `countWordsIn` counts words in that text.
 */

/** Nodes that disappear and leave their neighbours joined: `foo**bar**` reads as one word. */
const JOINED = new Set([
  "EmphasisMark",
  "StrikethroughMark",
  "UnderlineMark",
  "HighlightMark",
  "CodeMark",
  "FootnoteRef",
  "LinkMark",
  "LinkTitle",
  "LinkLabel",
  "HTMLTag",
  "Annotation",
]);

/** Nodes that disappear and leave a gap: the words next to them stay apart. */
const SPACED = new Set([
  "Frontmatter",
  "AnnotationBlock",
  "LinkReference",
  "FootnoteMark",
  "ListMark",
  "TaskMarker",
  "CodeInfo",
  "Image",
  "Embed",
  "Comment",
  "CommentBlock",
  "ProcessingInstruction",
  "ProcessingInstructionBlock",
]);

const HTML_TAG = /<\/?[A-Za-z][^>]*>/g;

/** What a wikilink shows: the text after the first `|`, or the whole inside when there is none. */
function wikiShown(inner: string): string {
  const bar = inner.indexOf("|");
  return bar < 0 ? inner : inner.slice(bar + 1);
}

/** The text of a Document as a reader sees it, cut from the parse tree. */
export function visibleText(doc: Text, tree: Tree): string {
  const text = doc.toString();
  const out: string[] = [];
  let at = 0;
  const put = (from: number, to: number, replacement: string): void => {
    if (from > at) out.push(text.slice(at, from));
    if (replacement) out.push(replacement);
    at = to;
  };
  tree.iterate({
    enter(node) {
      const name = node.name;
      if (JOINED.has(name)) {
        put(node.from, node.to, "");
        return false;
      }
      if (SPACED.has(name)) {
        put(node.from, node.to, " ");
        return false;
      }
      if (name === "WikiLink") {
        put(node.from, node.to, wikiShown(text.slice(node.from + 2, node.to - 2)));
        return false;
      }
      if (name === "URL") {
        // A link's target is cut. A bare URL or an `<autolink>` is what the reader sees, as one word.
        const parent = node.node.parent?.name;
        put(node.from, node.to, parent === "Link" ? "" : "x");
        return false;
      }
      if (name === "HTMLBlock") {
        put(node.from, node.to, text.slice(node.from, node.to).replace(HTML_TAG, ""));
        return false;
      }
      return undefined;
    },
  });
  if (at < text.length) out.push(text.slice(at));
  return out.join("");
}

const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}";
const UNIT = `(?:(?![${CJK}])[\\p{L}\\p{N}\\p{M}])`;
const JOIN = `(?:['’‐‑-]|(?<=\\p{N})[.,](?=\\p{N}))`;
/**
 * One word is a run of letters, digits and marks that may be joined by an apostrophe or a hyphen between
 * letters, or by a point or comma between digits. Each Han, Hiragana or Katakana character is one word.
 * Emoji, punctuation and dashes are not words and split the words around them.
 */
const WORD = new RegExp(`[${CJK}]|${UNIT}+(?:${JOIN}${UNIT}+)*`, "gu");

/** The number of words in text that is already cut down to what a reader sees. */
export function countVisibleWords(text: string): number {
  return text.match(WORD)?.length ?? 0;
}

const cache = new WeakMap<Text, number>();

/**
 * The word count of the state's Document. It is cached per `Text`, so a selection or save-state change
 * does not count again. An edit counts the whole Document again: Lezer re-parses only the changed part, and
 * the walk over the tree and the count take about 2 ms for 10k words.
 */
export function countWords(state: EditorState): number {
  const doc = state.doc;
  const known = cache.get(doc);
  if (known !== undefined) return known;
  const tree = ensureSyntaxTree(state, doc.length, 5000);
  // The parse did not finish in 5 s. Count the part that did, and do not cache it, so the next call tries again.
  if (!tree) return countVisibleWords(visibleText(doc, syntaxTree(state)));
  const count = countVisibleWords(visibleText(doc, tree));
  cache.set(doc, count);
  return count;
}
