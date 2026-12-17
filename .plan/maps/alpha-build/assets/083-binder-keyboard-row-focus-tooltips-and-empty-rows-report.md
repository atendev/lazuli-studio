# 083 decision report

| Question | Options | Choice | By |
|---|---|---|---|
| Enter on a row | rename (old) / open / toggle | Folder: toggle. Document: select (already opens). F2 renames. | main thread |
| Row focus ring | ring tree / ring selected row | Inset ring on `.brow.sel` under `.tree:focus-visible`; tree ring only with no selection. | main thread (078 group 3) |
| Row focus holder | rows focusable / tree holds focus | Tree holds focus (`onFocus` on tree redirects row focus), `aria-activedescendant` names the row. | main thread |
| Selected fill | one fill / by tree focus | `--lz-bg-selected` while tree has focus, `--lz-bg-selected-inactive` otherwise; token moved from the 078 scoped block to `:root`. | main thread |
| Section header hover | keep / drop | Dropped (headers do nothing on click). | main thread |
| Tooltip | DS tooltip / native title | Native `title` set on mouseenter only when truncated; `aria-label` on every row. | main thread |
| Indent | uncapped / capped | Capped at 6 levels (96px). | main thread |
| Empty rows | text / role | "Nothing here yet", "Trash is empty", `role="none"`, no tabindex, drop target. | main thread (078 group 7) |
| Trash Delete / Put Back key | add / skip | Skipped: no accelerator in scope; context menu has Put Back. | main thread |
| EditorPane "UTF-8 / 16 MB" jargon (F67 part) | fix / skip | Skipped: outside Binder files. | main thread |
| Empty Trash at count 0 | — | Already disabled in the menu; kept. | main thread |

Audit: single-mode (Claude seat only; Gemini and GPT out of quota). Round 1 APPROVE, claude 8/10. Fixed: hover beating the inactive selected fill. Declined minors (5): `aria-activedescendant` from a ref, preventDefault on a no-op ArrowLeft, typeahead test timing, aria-label duplicating the name, redundant mouseover dispatch in a test.

Not run: WebKit, Playwright (new spec in `tests/e2e/binder.spec.ts` unrun). Light/dark visual check not done; computed-style tests cover the fill and ring only.
Gates: tsc, biome (9 known warnings, `binder.css:68` is a `noDescendingSpecificity` one), Vitest 700/700 (one wordCount perf flake passed on rerun).
