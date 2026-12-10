---
type: grilling
blocked_by: ["002", "005"]
assets:
  - 014-grilling-round1.md
  - 014-live-preview-mock.html
  - 014-live-preview-scope-v010-report.md
---

## Question

Which Markdown forms does the CodeMirror 6 live preview render in v0.1.0, and which show as source? Open: lists, tables, embeds, multi-line `%%` blocks, task lists, and how a kept form that the editor only half understands should look.

## Done when

- [x] Each dialect feature is marked rendered, shown as source, or later, for v0.1.0.
- [x] The rule for a form the editor only partly understands is written down.

## Answer

Resolved 2026-12-09 in auto mode. The grilling subagent (sonnet) made the non-visual calls (`assets/014-grilling-round1.md`). The user picked the four visual options from the mock (`assets/014-live-preview-mock.html`, https://claude.ai/artifact/9p94WhB157ZbNFu1qawrHU). The full spec is in `docs/markdown-dialect.md` under "Live preview in v0.1.0", and the styling is in `design-system/components.md` under "Live preview, v0.1.0".

**Every dialect form has a v0.1.0 mark.** The feature table in `docs/markdown-dialect.md` covers each row (new Table row; Image and Annotation rows updated). A second table covers the forms the dialect did not list: fenced code renders; indented code, math, tags, HTML and link reference definitions are source; setext headings, escapes, hard breaks, reference links and bare URLs render.

- **Lists** render: a bullet glyph off the cursor line, numbers exactly as written and never renumbered, hanging indent. Toggle commands, Enter continues, Tab and Shift-Tab follow the Document's existing indentation.
- **Task lists** render as list items with `[ ]` or `[x]` as text. No checkbox.
- **Tables** show as a source block. Rendering them comes later.
- **Images** in the Project render as a block under their line and keep their place when the cursor shows the source. Missing files and remote images show as source. Other embeds show as source.
- **`%%`**: only a closed pair counts. A multi-line block shows whole as a source block. An unclosed `%%` is plain text, unlike Obsidian, and this affects only the display.

**The partial rule** has eight parts. A form renders only when the parse tree has the whole construct. Extra characters show as source in place. Inside a kept span everything is source. A kept form inside a rendered construct shows as source inside it. Only rendered markers hide. The cursor never moves other lines. An embed is its own construct. Unedited saves stay byte-identical. Apart from the eight rules, a hover tooltip marks kept spans.

**Visual choices** (user): kept source = D, syntax in small muted mono with the writer's words in secondary serif. Source blocks = B, a tinted panel with tables and math in mono. Default highlight = B, a new `--lz-highlight-mark` token. Scene break = A, centred spaced asterisks. Contrast fixes: syntax in a source block uses secondary, and syntax inside a highlight uses primary.

Also written: `design-system/tokens.css`, `foundations/color.md`, `open-questions.md`, `README.md` (Markdown visibility row), `CONTEXT.md` (Kept form), `docs/needed-screens.md`.

Decisions line: [Live preview scope](./tickets/014-live-preview-scope-v010.md) — CodeMirror 6 renders whole parsed constructs only and shows the rest as source; lists and task lists render (task boxes as text), tables, math, tags, HTML and multi-line `%%` show as source blocks or spans, project images render, remote images and other embeds are source; only closed `%%` pairs count; kept syntax in small muted mono, source blocks on a tinted panel, new `--lz-highlight-mark` token.

Audit: council-audit, two seats (Gemini out of quota), APPROVE at round 2: claude 8, gpt 10. Report: `assets/014-live-preview-scope-v010-report.md`.

Timing: wall 2h44m, active 10m, user 2h33m, wait 0s, blocked 0s | grill 2h38m, implement 1m, audit 1m (2 rounds), fix 42s | tools 71 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 153k | cost $5.03 opus-5-5 + $0.13 sonnet-5-5 + $0.01 haiku-5-5
