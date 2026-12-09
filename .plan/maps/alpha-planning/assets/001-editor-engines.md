# 001 Editor engines for Obsidian-flavoured Markdown

Researched 2026-12-09. Facts carry a source link. Lines marked **Inference** are my reading of the facts and are not stated by a source. Nothing here is a recommendation.

Obsidian syntax to preserve (source: [Obsidian flavored Markdown](https://obsidian.md/help/obsidian-flavored-markdown)): wikilinks `[[Link]]`, embeds `![[Link]]`, block references `![[Link#^id]]`, block IDs `^id`, footnotes `[^id]`, comments `%%Text%%`, highlights `==Text==`, callouts `> [!note]`. Properties (YAML frontmatter) were not covered on that page.

## 1. Summary table

| Engine | Model | Unchanged lines byte-identical? | Obsidian syntax out of the box |
|---|---|---|---|
| TipTap + `@tiptap/markdown` | ProseMirror JSON, re-serialised to Markdown | No by design, with parse-then-serialise | CommonMark/GFM only; extras via custom tokenizers |
| TipTap + `tiptap-markdown` (community) | Same | No | Same; now deprecated |
| `prosemirror-markdown` | ProseMirror doc, markdown-it parse | No | CommonMark only; repo archived |
| Milkdown | ProseMirror + remark (mdast) | No | CommonMark/GFM; frontmatter is an open feature request |
| CodeMirror 6 + decorations (Obsidian's approach) | Document stays plain Markdown text; rendering is decorations | Yes. The text is the document | Whatever the grammar and decorations you write cover; nothing is lost on save |
| ProseMirror + source maps (GitLab approach) | ProseMirror doc plus original source | Partly. Unchanged blocks and marks keep source | Same as the base parser |

## 2. TipTap / ProseMirror with a Markdown serializer

### Packages
- The official `@tiptap/markdown` extension converts Markdown to TipTap JSON and back, uses MarkedJS, and is tagged Beta ("may change", "may have unsupported edge cases"). Source: [TipTap Markdown docs](https://tiptap.dev/docs/editor/markdown).
- It says comments are not supported yet and may be lost when Markdown replaces a document that contains them. Tables allow one child node per cell. Source: same page.
- The docs page and the custom-tokenizer page do not mention frontmatter. Sources: [Markdown docs](https://tiptap.dev/docs/editor/markdown), [custom tokenizer](https://tiptap.dev/docs/editor/markdown/advanced-usage/custom-tokenizer).
- `tiptap-markdown` (community) says TipTap shipped an official extension in 3.7.0 and recommends it. The author does not plan to address open issues or PRs (23 issues, 3 PRs open). Its `html` option defaults to true. The README says nothing on round-trip fidelity. Source: [aguingand/tiptap-markdown](https://github.com/aguingand/tiptap-markdown).
- `prosemirror-markdown` targets a CommonMark schema, parses with markdown-it, and its default parser handles CommonMark "without inline HTML". Serializer options are `escapeExtraCharacters` and `tightLists`. The GitHub repo is archived and read-only, with development moved to code.haverbeke.berlin. Source: [ProseMirror/prosemirror-markdown](https://github.com/ProseMirror/prosemirror-markdown).

### Round-trip fidelity
- The flow is parse to a node tree, then serialise. **Inference:** unchanged text gets re-emitted by the serializer, so bytes can change for any construct that has several valid spellings (for example `*` vs `-` bullets, emphasis markers, blank-line counts).
- Evidence the serializer normalises and has had round-trip bugs: the `@tiptap/markdown` changelog lists fixes for blank lines dropped after block elements (3.29.0), multiple blank lines collapsing (3.17.1), empty paragraphs needing `&nbsp;` markers (3.20.2), overlapping bold/italic (3.20.3, 3.23.0), backslash escapes dropped (3.25.0), and an unclosed `<b>` being dropped with its text kept (3.30.0). Source: [@tiptap/markdown changelog](https://tiptap.dev/docs/resources/changelog/markdown).
- A TipTap issue reports Markdown serialisation changing a nested ordered-list hierarchy. Source: [ueberdosis/tiptap#8182](https://github.com/ueberdosis/tiptap/issues/8182).
- Extending syntax: add a `markdownTokenizer` (name, `inline`/`block` level, `start`, `tokenize`), then `parseMarkdown` and `renderMarkdown`. The docs show `==text==` highlight as the example. They give no complete wikilink or callout example, but show the `[[...]]` regex and a `:::note` block pattern. Returning `undefined` lets the standard parser handle the text. Source: [custom tokenizer docs](https://tiptap.dev/docs/editor/markdown/advanced-usage/custom-tokenizer).

### Obsidian syntax status
- Frontmatter: no built-in handling documented. You would split it off before parsing and store it yourself. **Inference.**
- `==highlight==`: documented as an example custom extension (above). Wikilinks, callouts: buildable with the same tokenizer pattern; no ready example. `%%comments%%`, block IDs `^id`, footnotes: not documented; would need custom nodes. Without them they pass through as text or are normalised by the parser. **Inference.**

### Source-preserving variant (GitLab Content Editor)
- GitLab's Content Editor keeps unchanged Markdown by using parser source maps. An earlier merge request was closed because the previous parser's source maps were inaccurate. A new Rust-based parser with accurate block and inline source maps made it feasible. Sources: [gitlab issue 455457](https://gitlab.com/gitlab-org/gitlab/-/issues/455457), [MR 160721](https://gitlab.com/gitlab-org/gitlab/-/merge_requests/160721).
- MR 160721 (merged, behind a `preserve_markdown` feature flag) preserves `**` vs `__`, `<b>` vs `<strong>`, and whitespace around bold/italic/strike/link marks. Limits: inline diff has no source map; inline code and math need serializer changes that depend on dropping `prosemirror-markdown`; HTML nodes have no source map. Source: [MR 160721](https://gitlab.com/gitlab-org/gitlab/-/merge_requests/160721).
- A ProseMirror forum poster asked how to map transactions to offset edits on a plain-text buffer of the source and noted Markdown's complicated rules for markup positions. Source: [discuss.prosemirror.net thread](https://discuss.prosemirror.net/t/how-to-map-prosemirror-transactions-to-offset-based-changes-in-a-plain-text/8107). The search result did not show a settled answer.
- **Inference:** this approach needs a Markdown parser that gives exact source ranges for every Obsidian construct. In Lazuli's case that could be a Rust parser (backend cost does not matter). Not verified here: whether any off-the-shelf Rust parser gives exact ranges for wikilinks, callouts and so on.

### Performance
- ProseMirror forum threads attribute large-document slowness mostly to browser DOM cost; reports concern Chrome on macOS; spellcheck off helps; hundreds of decorations slow typing; hiding off-screen nodes with decorations helped; no benchmark for a 10k-word document was found. Sources: [Performance Issues with ProseMirror and Chrome](https://discuss.prosemirror.net/t/performance-issues-with-prosemirror-and-chrome/2498), [Chrome jank in a 50k character document](https://discuss.prosemirror.net/t/chrome-jank-on-2020-mac-in-a-50k-character-document/5133), [Lazy rendering for ProseMirror](https://discuss.prosemirror.net/t/lazy-rendering-for-prosemirror/1486).
- Whole-document rendering (no viewport virtualisation) is the stated model; **Inference:** a long chapter means all of its DOM is live.

### IME, spellcheck, WebKitGTK
- ProseMirror/TipTap use the browser's contenteditable, so IME and spellcheck behaviour is WebKitGTK's own. **Inference** from the architecture; no TipTap-specific WebKitGTK issue was found (searched `ueberdosis/tiptap` and `ProseMirror/prosemirror` for WebKitGTK/webkit2gtk, none).
- Platform facts that apply to any contenteditable engine are in section 6.

### Scrivenings
- **Inference:** one ProseMirror doc holding a node per file (an `isolating` section node with a file-ID attribute), serialised per section on save. Not verified against a source. Search for a TipTap multi-document example was not done.

## 3. Milkdown

- Self-described as "a plugin-driven WYSIWYG markdown Editor, inspired by Typora, built on top of prosemirror and remark." 12.1k stars, 17 open issues. Source: [Milkdown/milkdown](https://github.com/Milkdown/milkdown).
- Its transformer turns ProseMirror nodes into a remark (mdast) tree, then into Markdown. Source: [@milkdown/transformer docs mirror](https://tessl.io/registry/tessl/npm-milkdown--transformer/7.15.0/files/docs/serializer.md) (third-party mirror of the package docs).
- The remark stringifier states: "complete roundtripping is impossible"; output follows CommonMark with configurable markers (bullet, emphasis, strong, fence). Source: [mdast-util-to-markdown](https://github.com/syntax-tree/mdast-util-to-markdown). **Inference:** unchanged lines are not byte-identical.
- Open and recent round-trip bugs in the Milkdown tracker: autolink backslashes double on every round-trip ([#2349](https://github.com/Milkdown/milkdown/issues/2349), closed); parser drops an outer mark on nested same-type marks ([#2525](https://github.com/Milkdown/milkdown/issues/2525), closed); inline math saved so it reopens as plain text ([#2516](https://github.com/Milkdown/milkdown/issues/2516), [#2534](https://github.com/Milkdown/milkdown/issues/2534), closed); `remarkPreserveEmptyLinePlugin` deletes user-written inline `<br>` ([#2428](https://github.com/Milkdown/milkdown/issues/2428), closed); limited HTML tags and entities ([#1249](https://github.com/Milkdown/milkdown/issues/1249), open).
- Frontmatter: open feature request ([#1712](https://github.com/Milkdown/milkdown/issues/1712)). A commenter posted their own plugin using `remark-frontmatter` and `js-yaml`. Official plugin list in the repo has no frontmatter, wikilink or callout plugin ([packages/plugins](https://github.com/Milkdown/milkdown/tree/main/packages/plugins): automd, block, clipboard, collab, cursor, diff, emoji, highlight, history, indent, listener, prism, slash, streaming, tooltip, trailing, upload; presets commonmark and gfm). The `highlight` plugin's exact syntax was not checked.
- remark-based wikilink plugins exist in the unified ecosystem (for example [remark-wikirefs](https://npmjs.com/package/remark-wikirefs)); whether they plug into Milkdown's transformer was not verified.
- Marker-reveal: issue #645 asked for Typora/Obsidian-style syntax reveal at the cursor. Maintainer said it would come progressively; a commenter built a decoration version, and the maintainer noted the hard part is that "you'll lose user's original input as markdown because of the parse and serialize transform steps." Source: [Milkdown#645](https://github.com/Milkdown/milkdown/issues/645).
- Performance: a closed bug reports `remarkLineBreak` quadratic on long runs of spaces (50k spaces took about 4 s). Source: [Milkdown#2503](https://github.com/Milkdown/milkdown/issues/2503). No 10k-word benchmark found. Same contenteditable caveats as section 2.
- Scrivenings: not documented. **Inference:** same as ProseMirror (one doc, sections), plus its collab plugin exists but is not a multi-file feature.

## 4. CodeMirror 6 with live-preview decorations

### How Obsidian does it
- Obsidian's Live Preview became the default editor in desktop v0.13.8 (Dec 2021) and runs on CodeMirror 6; the old CM5 editor remained as a "Legacy Editor" toggle. Sources: [Obsidian changelog 0.13.8](https://obsidian.md/changelog/2021-12-09-desktop-v0.13.8/), [0.13.0](https://obsidian.md/changelog/2021-11-10-desktop-v0.13.0/).
- Obsidian's extension docs list four decoration kinds: mark, widget, replace, line. Replace decorations hide or replace part of the document. View plugins are cheaper but only see the viewport; state fields are for decorations outside the viewport or ones that change the layout (such as line breaks). Sources: [Decorations](https://docs.obsidian.md/Plugins/Editor/Decorations), [Viewport](https://docs.obsidian.md/Plugins/Editor/Viewport).
- A forum answer says Obsidian's own Live Preview uses a state field that provides replace widgets when the cursor does not overlap the target. This is a forum report, not official docs. Source: [Obsidian forum](https://forum.obsidian.md/t/editor-widget-decoration-for-custom-file-wikilink-embed/108350) (summarised in the search result; the thread was not opened).

### Fidelity
- The document is the Markdown text. Decorations only change display, so saving writes the text unchanged. **Inference** from the model, and consistent with codemirror-rich-markdoc's note that "the source text stays in the document" (see below).
- Nothing is lost on save: frontmatter, `%%comments%%`, callouts, wikilinks, `==highlight==`, footnotes all remain as characters. The cost is that each one needs a parse rule and a decoration to look rendered. Obsidian syntax is not in `@codemirror/lang-markdown` by default (the lezer Markdown parser supports extensions). **Inference.** Not verified in this research: exact set of GFM/extension flags in `@codemirror/lang-markdown`.

### CM6 rules that shape a live-preview build
- Decorations from a function are computed after the viewport and "must not introduce block widgets or replacing decorations that cover line breaks"; only directly provided sets can influence vertical layout. Source: [CodeMirror reference](https://codemirror.net/docs/ref/) (`EditorView.decorations`).
- For ranges that should act as atomic units for the cursor, also supply them to `EditorView.atomicRanges`, which does not stop programmatic selection into them. Source: same page.
- `EditorState.changeFilter` and `readOnly` allow protecting ranges (relevant to Scrivenings). Source: same page.

### Libraries
- `codemirror-rich-markdoc`: uses lezer-markdown; for headings, lists, links, fenced code and inline formatting it wraps syntax characters in a hidden class and keeps source in the doc; tables, blockquotes and Markdoc tags are replaced by block widgets and revert to source when the cursor enters. Known issues: no proper image syntax, `[foo]` wrongly rendered as a link, ATX heading spacing assumed, arrow-key navigation into rendered blocks lands at the wrong end, all replaced regions recomputed on every operation, nested Markdoc tags broken. 3 commits, early stage. Source: [segphault/codemirror-rich-markdoc](https://github.com/segphault/codemirror-rich-markdoc).
- `codemirror-live-markdown` (Obsidian-style Live Preview for CM6): hides syntax outside the cursor range; has math (KaTeX), GFM tables, code blocks, images, links. README does not mention wikilinks or callouts. Archived and read-only. Source: [blueberrycongee/codemirror-live-markdown](https://github.com/blueberrycongee/codemirror-live-markdown).
- `ink-mde`: CM6 editor with "hybrid plain-text Markdown rendering", GFM, optional Vim mode, experimental plugin API for custom grammars; last push to default branch Oct 2024 per an aggregator. The README does not explain how hybrid rendering works. Sources: [ink-mde README](https://cdn.jsdelivr.net/npm/ink-mde@0.34.0/README.md), [search summary of activity](https://awesome.ecosyste.ms/projects/github.com%2Fdavidmyersdev%2Fink-mde). The direct GitHub URL guessed first returned 404; the repo path was not confirmed (the aggregator listing names `davidmyersdev/ink-mde`).
- **Inference:** none of these three ships Obsidian callouts/wikilinks/comments; all would be written by us.

### Performance
- CM6 renders only the viewport plus a margin and cannot be told to render the whole document; the docs say infinite margin hurts big documents. Source: [CodeMirror forum threads](https://discuss.codemirror.net/t/how-can-make-sure-the-whole-document-is-always-rendered-in-codemirror6/5241). The huge-document example (millions of lines) notes highlighting may pause during fast scroll because parsing is budgeted. Source: [CM huge document example](https://codemirror.net/examples/million/).
- Obsidian recommends limiting syntax-tree walks to `view.visibleRanges` in view plugins. Source: [Decorations](https://docs.obsidian.md/Plugins/Editor/Decorations).
- rich-markdoc recomputes all replaced regions on each operation (see above), a known cost of the naive approach.
- No 10k-word measurement found; **Inference:** 10k words is small for CM6's design.

### IME, spellcheck
- CM6 is also contenteditable. Recent IME bugs, all fixed by the maintainer: composition at the boundary of syntax highlight nodes garbled content on Chrome and Safari (fixed in 6.39.7) ([codemirror/dev#1650](https://github.com/codemirror/dev/issues/1650)); IME composition inside a decoration treated first letters as raw input (patched) ([#1654](https://github.com/codemirror/dev/issues/1654)); Chinese IME deleting preceding text in Chrome ([#1684](https://github.com/codemirror/dev/issues/1684)). **Inference:** decoration-heavy editing is where IME bugs show up, so test CJK composition next to hidden markers.
- `EditorView.contentAttributes` sets DOM attributes on the editable element ([reference](https://codemirror.net/docs/ref/)), which is where a `spellcheck` attribute would go. The reference text fetched did not document spellcheck itself.
- No WebKitGTK-specific CM6 issue found (searched `codemirror/dev`).

### Scrivenings
- **Inference:** two shapes. (a) One document that is the concatenation of the files, with separator lines as block widgets, `changeFilter` protecting the separators, and a mapping from ranges back to files on save. (b) One editor with swapped states. The first matches the "one continuous view" requirement. The CM `changeFilter`/`readOnly` facets above are the primary-source support for protecting ranges.

## 5. Other source-preserving approaches

- **ProseMirror with Markdown as text plus decorations.** A commenter on Milkdown#645 built "ygg-md-editor-pm" where input stays plain text in ProseMirror and decorations render it; the Milkdown maintainer described the trade-off as losing ProseMirror's marks ecosystem. A reply reported an edge-case bug (`**123*a*` then delete). Sources: [Milkdown#645](https://github.com/Milkdown/milkdown/issues/645), demo link in that thread. Maturity unknown.
- **Block-level source preservation.** GitLab's source-map approach above, which re-serialises only changed blocks.
- **Plain CodeMirror 6** (section 4) is the only candidate where unchanged lines are identical by construction.

## 6. Tauri on Linux (WebKitGTK), applies to all contenteditable engines

- wry 0.29.0 calls `set_enable_preedit(false)` on every Linux webview with no opt-out, so CJK users do not see inline composition in `input`, `textarea` or `contenteditable`; some reporters saw nothing committed. PR #1724 adds an opt-in `with_input_method_preedit(bool)` (default false). Open, not merged. Maintainer wants Wayland and older WebKitGTK testing before enabling by default. A commenter confirmed inline preedit works on GNOME/Wayland with fcitx5 and Mozc when enabled, and warned it exposes app-side bugs (unpaired `compositionend`, Monaco jitter). Some projects re-enable preedit at runtime after webview creation. Source: [tauri-apps/wry#1724](https://github.com/tauri-apps/wry/pull/1724).
- Tauri v2 on Linux: IME window appears away from the input in Fcitx/Mozc and iBus/Mozc (open). Source: [tauri#11412](https://github.com/tauri-apps/tauri/issues/11412).
- Compose key not respected on Linux (KDE) (open). Source: [tauri#15859](https://github.com/tauri-apps/tauri/issues/15859).
- WebKit bugs: IME candidate window not following the cursor under fcitx/iBus, still reproducing on GNOME Wayland and Xorg per a 2024 comment ([WebKit 218148](https://bugs.webkit.org/show_bug.cgi?id=218148)); Hangul fails with contentEditable plus designMode ([64674](https://bugs.webkit.org/show_bug.cgi?id=64674)); delete-surrounding applied before the preceding commit ([327694](https://bugs.webkit.org/show_bug.cgi?id=327694)).
- Spellcheck: WebKitGTK spellcheck is backed by Enchant, per WebKit bug reports; an embedder can disable it. Source: [WebKit bug 51587 thread and related](https://www2.webkit.org/show_bug.cgi?id=51587) (not opened in full; claim taken from search summary). A missing Enchant or dictionary install is a likely cause of no spellcheck. **Inference**; not verified on a current Tauri build.
- Chrome-specific ProseMirror lag does not transfer to WebKitGTK (reports are about Chrome on macOS); no WebKitGTK ProseMirror benchmark was found.

## Gaps

- No measured 10k-word typing latency for any engine in WebKitGTK. Needs a prototype on a real Tauri Linux build.
- Exact round-trip diffs on a real Obsidian file for each serializer were not run. Needs a test corpus run through `@tiptap/markdown`, Milkdown and prosemirror-markdown (`git diff` on the output).
- Whether `@codemirror/lang-markdown` or lezer-markdown extensions give hooks for wikilinks, callouts, `%%comments%%`, `^id`: not checked (README/docs not read).
- Official `@tiptap/markdown` behaviour with `%%comments%%`, callouts, footnotes: not tested; docs only say comments are unsupported.
- Milkdown docs (milkdown.dev) were not readable via the fetch tool, so Milkdown claims rely on the GitHub repo, issues and package docs mirror.
- Whether remark wikilink/frontmatter/callout plugins integrate with Milkdown's transformer: unverified.
- Obsidian internals beyond public docs (how Live Preview treats the cursor line, frontmatter handling): official docs were thin; only forum summaries found. A staff forum post was not located.
- WebKitGTK spellcheck status in current Tauri builds and CM6 spellcheck attribute behaviour: unverified.
- ink-mde internals (how hybrid rendering is built) not documented in README; repo not read.
- Scrivenings designs are inferences; no existing example for either engine was found or searched deeply.
- The `ygg-md-editor-pm` source-preserving ProseMirror demo: maturity and code availability unknown.
- Whether any Rust Markdown parser gives exact source ranges for Obsidian syntax: not researched.
