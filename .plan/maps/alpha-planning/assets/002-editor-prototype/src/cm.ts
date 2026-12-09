import { EditorState, StateField, RangeSetBuilder, type Range } from "@codemirror/state";
import { EditorView, Decoration, ViewPlugin, WidgetType, keymap, type DecorationSet, type ViewUpdate } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { syntaxTree } from "@codemirror/language";
import type { MarkdownConfig } from "@lezer/markdown";

/** Where the YAML frontmatter ends (offset just past the closing fence), or 0. */
export function frontmatterEnd(text: string): number {
  if (!text.startsWith("---\n")) return 0;
  const m = /\n(---|\.\.\.)[ \t]*(\n|$)/.exec(text.slice(3));
  return m ? 3 + m.index + m[0].length - (m[2] === "\n" ? 1 : 0) : 0;
}

function inlineRegex(name: string, mark: string, first: number, re: RegExp, openLen: number, closeLen: number): MarkdownConfig {
  return {
    defineNodes: [{ name }, { name: mark }],
    parseInline: [{
      name, before: "Link",
      parse(cx, next, pos) {
        if (next !== first) return -1;
        const m = re.exec(cx.slice(pos, Math.min(cx.end, pos + 400)));
        if (!m) return -1;
        const end = pos + m[0].length;
        return cx.addElement(cx.elt(name, pos, end, [cx.elt(mark, pos, pos + openLen), cx.elt(mark, end - closeLen, end)]));
      },
    }],
  };
}
const Wikilink = inlineRegex("Wikilink", "WikilinkMark", 91, /^\[\[[^\]\n]+\]\]/, 2, 2);
const Highlight = inlineRegex("Highlight", "HighlightMark", 61, /^==[^=\n]+==/, 2, 2);
const Comment = inlineRegex("Comment", "CommentMark", 37, /^%%[^%\n]+%%/, 2, 2);
const FootnoteRef: MarkdownConfig = {
  defineNodes: [{ name: "FootnoteRef" }],
  parseInline: [{
    name: "FootnoteRef", before: "Link",
    parse(cx, next, pos) {
      if (next !== 91 || cx.char(pos + 1) !== 94) return -1;
      const m = /^\[\^[^\]\s]+\](?!:)/.exec(cx.slice(pos, Math.min(cx.end, pos + 60)));
      return m ? cx.addElement(cx.elt("FootnoteRef", pos, pos + m[0].length)) : -1;
    },
  }],
};

class Sup extends WidgetType {
  constructor(readonly t: string) { super(); }
  eq(o: Sup) { return o.t === this.t; }
  toDOM() { const s = document.createElement("sup"); s.className = "fnref"; s.textContent = this.t; return s; }
}
class Pill extends WidgetType {
  constructor(readonly n: number) { super(); }
  eq(o: Pill) { return o.n === this.n; }
  toDOM(view: EditorView) {
    const s = document.createElement("div");
    s.className = "fm-pill"; s.textContent = `Properties · ${this.n}`;
    s.onmousedown = (e) => { e.preventDefault(); view.dispatch({ selection: { anchor: 0 } }); view.focus(); };
    return s;
  }
}

const hide = Decoration.replace({});
const cls = (c: string) => Decoration.mark({ class: c });
const line = (c: string) => Decoration.line({ class: c });

/** Frontmatter collapses to a pill whenever the selection is outside it. Needs a state field: it covers line breaks. */
const frontmatterField = StateField.define<DecorationSet>({
  create: (s) => build(s),
  update: (v, tr) => (tr.docChanged || tr.selection ? build(tr.state) : v),
  provide: (f) => EditorView.decorations.from(f),
});
function build(state: EditorState): DecorationSet {
  const end = frontmatterEnd(state.doc.toString().slice(0, 4000));
  if (!end) return Decoration.none;
  const sel = state.selection.ranges;
  if (sel.some((r) => r.from <= end && r.to >= 0 && r.from <= end)) return Decoration.none;
  const n = state.doc.sliceString(0, end).split("\n").length - 2;
  return Decoration.set([Decoration.replace({ widget: new Pill(n), block: true }).range(0, end)]);
}

/** Inline and line decorations; only the viewport is walked. */
const livePreview = ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  constructor(view: EditorView) { this.decorations = this.compute(view); }
  update(u: ViewUpdate) {
    if (u.docChanged || u.viewportChanged || u.selectionSet || u.transactions.length) this.decorations = this.compute(u.view);
  }
  compute(view: EditorView): DecorationSet {
    const { state } = view;
    const sel = state.selection.ranges;
    const fmEnd = frontmatterEnd(state.doc.sliceString(0, 4000));
    const out: Range<Decoration>[] = [];
    const touches = (from: number, to: number) => sel.some((r) => r.from <= to && r.to >= from);
    const lineTouches = (from: number, to: number) => {
      const a = state.doc.lineAt(from).from, b = state.doc.lineAt(to).to;
      return touches(a, b);
    };
    const doc = state.doc;
    for (const { from, to } of view.visibleRanges) {
      syntaxTree(state).iterate({
        from, to,
        enter: (n) => {
          if (n.to <= fmEnd) return false;
          const name = n.name;
          let m: RegExpExecArray | null;
          if ((m = /^ATXHeading(\d)$/.exec(name))) {
            const l = doc.lineAt(n.from);
            out.push(line("h" + m[1]).range(l.from));
            return;
          }
          if (name === "HeaderMark" && n.node.parent && /^ATXHeading/.test(n.node.parent.name)) {
            if (!lineTouches(n.from, n.to)) out.push(hide.range(n.from, Math.min(n.to + 1, doc.lineAt(n.from).to)));
            else out.push(cls("syn").range(n.from, n.to));
            return;
          }
          if (name === "HorizontalRule") {
            if (!lineTouches(n.from, n.to)) { out.push(line("hr").range(doc.lineAt(n.from).from)); out.push(hide.range(n.from, n.to)); }
            return;
          }
          if (name === "StrongEmphasis") out.push(cls("cm-strong").range(n.from, n.to));
          else if (name === "Emphasis") out.push(cls("cm-em").range(n.from, n.to));
          else if (name === "Strikethrough") out.push(cls("cm-strike").range(n.from, n.to));
          else if (name === "InlineCode") out.push(cls("cm-code").range(n.from, n.to));
          else if (name === "Highlight") out.push(cls("hl").range(n.from, n.to));
          else if (name === "Comment") out.push(cls("cmt").range(n.from, n.to));
          else if (name === "Wikilink" || name === "Link") {
            out.push(cls("wl").range(n.from, n.to));
            if (!touches(n.from, n.to)) {
              if (name === "Wikilink") {
                const t = doc.sliceString(n.from, n.to);
                const bar = t.indexOf("|");
                out.push(hide.range(n.from, bar >= 0 ? n.from + bar + 1 : n.from + 2));
                out.push(hide.range(n.to - 2, n.to));
              } else {
                const url = n.node.getChild("URL");
                const marks = n.node.getChildren("LinkMark");
                if (marks.length >= 2 && url) {
                  out.push(hide.range(n.from, n.from + 1));
                  out.push(hide.range(marks[1].from, n.to));
                }
              }
            }
            return;
          } else if (name === "FootnoteRef") {
            if (!touches(n.from, n.to)) out.push(Decoration.replace({ widget: new Sup(doc.sliceString(n.from + 2, n.to - 1)) }).range(n.from, n.to));
            else out.push(cls("syn").range(n.from, n.to));
            return;
          } else if (name === "EmphasisMark" || name === "CodeMark" || name === "StrikethroughMark" || name === "HighlightMark" || name === "CommentMark") {
            const p = n.node.parent!;
            if (!touches(p.from, p.to)) out.push(hide.range(n.from, n.to));
            else out.push(cls("syn").range(n.from, n.to));
          } else if (name === "Blockquote") {
            const first = doc.lineAt(n.from);
            const callout = /^>\s*\[!/.test(first.text);
            for (let p = first.number; p <= doc.lineAt(n.to).number; p++) {
              const l = doc.line(p);
              out.push(line(callout ? "callout" : "quote").range(l.from));
            }
          } else if (name === "QuoteMark") {
            if (!lineTouches(n.from, n.to)) out.push(hide.range(n.from, Math.min(n.to + 1, doc.lineAt(n.from).to)));
            else out.push(cls("syn").range(n.from, n.to));
          }
        },
      });
      for (let p = doc.lineAt(from).number; p <= doc.lineAt(to).number; p++) {
        const l = doc.line(p);
        if (l.to <= fmEnd) continue;
        if (/^\[\^[^\]\s]+\]:/.test(l.text)) out.push(line("fndef").range(l.from));
        const b = / \^[\w-]+$/.exec(l.text);
        if (b) out.push(cls("blockid").range(l.from + b.index, l.to));
      }
    }
    return Decoration.set(out, true);
  }
}, { decorations: (v) => v.decorations });

const wrap = (m: string) => (view: EditorView) => {
  const changes = view.state.changeByRange((r) => {
    const t = view.state.sliceDoc(r.from, r.to);
    const has = t.startsWith(m) && t.endsWith(m) && t.length >= 2 * m.length;
    if (has) return { changes: [{ from: r.from, to: r.from + m.length }, { from: r.to - m.length, to: r.to }], range: r };
    return { changes: [{ from: r.from, insert: m }, { from: r.to, insert: m }], range: r.empty ? r.map(view.state.changes({ from: r.from, insert: m + m }), 1) : r };
  });
  view.dispatch(changes);
  return true;
};

export function createCM(parent: HTMLElement, doc: string, onChange: () => void) {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      selection: { anchor: Math.min(doc.length, frontmatterEnd(doc) + 1) },
      extensions: [
        history(),
        keymap.of([{ key: "Mod-b", run: wrap("**") }, { key: "Mod-i", run: wrap("*") }, ...defaultKeymap, ...historyKeymap]),
        markdown({ base: markdownLanguage, extensions: [Wikilink, Highlight, Comment, FootnoteRef] }),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ spellcheck: "true", autocorrect: "on", lang: "en" }),
        frontmatterField,
        livePreview,
        EditorView.updateListener.of((u) => u.docChanged && onChange()),
        EditorView.theme({
          ".h1": { fontSize: "1.9em", fontWeight: "700", lineHeight: "1.25" },
          ".h2": { fontSize: "1.45em", fontWeight: "700", lineHeight: "1.3" },
          ".h3": { fontSize: "1.2em", fontWeight: "700" },
          ".cm-strong": { fontWeight: "700" }, ".cm-em": { fontStyle: "italic" }, ".cm-strike": { textDecoration: "line-through" },
          ".cm-code": { fontFamily: "ui-monospace, monospace", fontSize: ".9em" },
          ".hr": { borderBottom: "1px solid var(--rule)", height: "1.7em" },
          ".quote": { borderLeft: "3px solid var(--rule)", paddingLeft: "1rem", color: "var(--muted)" },
        }),
      ],
    }),
  });
  return {
    view,
    getText: () => view.state.doc.toString(),
    setText: (t: string) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: t }, selection: { anchor: Math.min(t.length, frontmatterEnd(t) + 1) } }),
    insertAfter(needle: string, text: string) {
      const i = view.state.doc.toString().indexOf(needle);
      if (i < 0) throw new Error("needle not found: " + needle);
      view.dispatch({ changes: { from: i + needle.length, insert: text } });
    },
    boldWord(word: string) {
      const i = view.state.doc.toString().indexOf(word);
      view.dispatch({ selection: { anchor: i, head: i + word.length } });
      wrap("**")(view);
    },
    typeAt(pos: number, ch: string) { view.dispatch({ changes: { from: pos, insert: ch }, selection: { anchor: pos + ch.length } }); },
    setSpellcheck(on: boolean) { view.contentDOM.setAttribute("spellcheck", String(on)); },
    placeMiddle() { const p = view.state.doc.length >> 1; view.dispatch({ selection: { anchor: p }, scrollIntoView: true }); },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}
