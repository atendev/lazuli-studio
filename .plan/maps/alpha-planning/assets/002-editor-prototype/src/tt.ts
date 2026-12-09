import { Editor, Node, Mark, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TableKit } from "@tiptap/extension-table";

export function splitFrontmatter(text: string): { front: string; body: string } {
  if (!text.startsWith("---\n")) return { front: "", body: text };
  const m = /\n(---|\.\.\.)[ \t]*(\n|$)/.exec(text.slice(3));
  if (!m) return { front: "", body: text };
  const end = 3 + m.index + m[0].length;
  return { front: text.slice(0, end), body: text.slice(end) };
}

const Highlight = Mark.create({
  name: "obsHighlight",
  markdownTokenName: "obsHighlight",
  parseHTML: () => [{ tag: "mark" }],
  renderHTML: ({ HTMLAttributes }) => ["mark", HTMLAttributes, 0],
  markdownTokenizer: {
    name: "obsHighlight", level: "inline", start: (s: string) => s.indexOf("=="),
    tokenize(src, _t, lexer) {
      const m = /^==([^=\n]+)==/.exec(src);
      return m ? { type: "obsHighlight", raw: m[0], text: m[1], tokens: lexer.inlineTokens(m[1]) } : undefined;
    },
  },
  parseMarkdown: (token, h) => h.applyMark("obsHighlight", h.parseInline(token.tokens || [])),
  renderMarkdown: (node, h) => `==${h.renderChildren(node)}==`,
});

const Comment = Mark.create({
  name: "obsComment",
  markdownTokenName: "obsComment",
  parseHTML: () => [{ tag: "span.cmt-node" }],
  renderHTML: ({ HTMLAttributes }) => ["span", mergeAttributes(HTMLAttributes, { class: "cmt-node" }), 0],
  markdownTokenizer: {
    name: "obsComment", level: "inline", start: (s: string) => s.indexOf("%%"),
    tokenize(src, _t, lexer) {
      const m = /^%%([^%\n]+)%%/.exec(src);
      return m ? { type: "obsComment", raw: m[0], text: m[1], tokens: lexer.inlineTokens(m[1]) } : undefined;
    },
  },
  parseMarkdown: (token, h) => h.applyMark("obsComment", h.parseInline(token.tokens || [])),
  renderMarkdown: (node, h) => `%%${h.renderChildren(node)}%%`,
});

const Wikilink = Node.create({
  name: "wikilink", group: "inline", inline: true, atom: true,
  addAttributes: () => ({ target: { default: "" }, alias: { default: null } }),
  parseHTML: () => [{ tag: "span.wl-node" }],
  renderHTML: ({ node }) => ["span", { class: "wl-node" }, node.attrs.alias || node.attrs.target],
  markdownTokenName: "wikilink",
  markdownTokenizer: {
    name: "wikilink", level: "inline", start: (s: string) => s.indexOf("[["),
    tokenize(src) {
      const m = /^\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/.exec(src);
      return m ? { type: "wikilink", raw: m[0], target: m[1], alias: m[2] ?? null } : undefined;
    },
  },
  parseMarkdown: (token, h) => h.createNode("wikilink", { target: (token as any).target, alias: (token as any).alias }),
  renderMarkdown: (node) => `[[${node.attrs?.target}${node.attrs?.alias ? "|" + node.attrs.alias : ""}]]`,
});

const FootnoteRef = Node.create({
  name: "footnoteRef", group: "inline", inline: true, atom: true,
  addAttributes: () => ({ id: { default: "" } }),
  parseHTML: () => [{ tag: "sup.fn" }],
  renderHTML: ({ node }) => ["sup", { class: "fn" }, node.attrs.id],
  markdownTokenName: "footnoteRef",
  markdownTokenizer: {
    name: "footnoteRef", level: "inline", start: (s: string) => s.indexOf("[^"),
    tokenize(src) {
      const m = /^\[\^([^\]\s]+)\](?!:)/.exec(src);
      return m ? { type: "footnoteRef", raw: m[0], id: m[1] } : undefined;
    },
  },
  parseMarkdown: (token, h) => h.createNode("footnoteRef", { id: (token as any).id }),
  renderMarkdown: (node) => `[^${node.attrs?.id}]`,
});

const FootnoteDef = Node.create({
  name: "footnoteDef", group: "block", content: "inline*",
  addAttributes: () => ({ id: { default: "" } }),
  parseHTML: () => [{ tag: "p.fndef" }],
  renderHTML: ({ node }) => ["p", { class: "fndef", "data-id": node.attrs.id }, 0],
  markdownTokenName: "footnoteDef",
  markdownTokenizer: {
    name: "footnoteDef", level: "block", start: (s: string) => s.search(/^\[\^[^\]\s]+\]:/m),
    tokenize(src, _t, lexer) {
      const m = /^\[\^([^\]\s]+)\]:[ \t]*([^\n]*)(?:\n|$)/.exec(src);
      return m ? { type: "footnoteDef", raw: m[0], id: m[1], tokens: lexer.inlineTokens(m[2]) } : undefined;
    },
  },
  parseMarkdown: (token, h) => h.createNode("footnoteDef", { id: (token as any).id }, h.parseInline(token.tokens || [])),
  renderMarkdown: (node, h) => `[^${node.attrs?.id}]: ${h.renderChildren(node.content || [])}`,
});

export function createTT(parent: HTMLElement, text: string, onChange: () => void) {
  let front = "";
  const editor = new Editor({
    element: parent,
    extensions: [StarterKit.configure({ underline: false }), Markdown, TableKit, Highlight, Comment, Wikilink, FootnoteRef, FootnoteDef],
    editorProps: { attributes: { spellcheck: "true", autocorrect: "on", lang: "en" } },
    onUpdate: () => onChange(),
  });
  const setText = (t: string) => {
    const s = splitFrontmatter(t);
    front = s.front;
    editor.commands.setContent(s.body, { contentType: "markdown" } as any);
  };
  setText(text);
  const findPos = (needle: string): number => {
    let found = -1;
    editor.state.doc.descendants((n, pos) => {
      if (found >= 0 || !n.isText) return;
      const i = n.text!.indexOf(needle);
      if (i >= 0) found = pos + i;
    });
    if (found < 0) throw new Error("needle not found: " + needle);
    return found;
  };
  return {
    editor,
    getText: () => front + editor.getMarkdown(),
    getFrontmatter: () => front,
    setText,
    insertAfter(needle: string, t: string) { editor.chain().insertContentAt(findPos(needle) + needle.length, t).run(); },
    boldWord(word: string) { const p = findPos(word); editor.chain().setTextSelection({ from: p, to: p + word.length }).toggleBold().run(); },
    typeAt(_pos: number, ch: string) { editor.chain().insertContent(ch).run(); },
    setSpellcheck(on: boolean) { editor.view.dom.setAttribute("spellcheck", String(on)); },
    placeMiddle() { const p = editor.state.doc.content.size >> 1; editor.chain().setTextSelection(p).scrollIntoView().run(); },
    focus: () => editor.commands.focus('start'),
    destroy: () => editor.destroy(),
  };
}
