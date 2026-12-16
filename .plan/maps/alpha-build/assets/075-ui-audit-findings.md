# 075 UI audit findings (partial, in progress)

Method so far: Vite dev server plus a mock-IPC proxy driven in T3 preview (light and dark), and a read of `styles.css`, `findTheme.ts`, `livePreview.css`, `Modal.tsx`, `NewProjectDialog.tsx`. Corners, window edge and input anatomy belong to ticket 074 and are not repeated.

Columns: id | surface | skill | severity (writer notice) | fix kind (DS = design system, APP, both) | finding

| id | surface | skill | sev | fix | finding |
|----|---------|-------|-----|-----|---------|
| F01 | Fonts, whole app | make-interfaces-feel-better | high | both | `Inter` and `Literata` are named in `tokens.css` but no `@font-face` or font file ships. `document.fonts` is empty and `fc-list` has neither, so every writer sees a system fallback for the manuscript and UI. DS: decide bundling (woff2, subset) and the fallback stack. APP: add the faces. |
| F02 | Binder | fix-layout-shift | med | APP | `.binder` is `overflow-y:auto` and the `.grip` sits at `right:-3px`, so `scrollWidth` 262 > `clientWidth` 259. A horizontal scrollbar shows at the bottom of the Binder (seen in the screenshot). The grip also scrolls with the tree because it is absolutely placed inside the scroller. Move the grip out of the scroller. |
| F03 | Binder rows | emil-design-eng | low | both | Row height is 28px in `styles.css` but `--lz-row-height` is 26px. Pick one and use the token. |
| F04 | Dialogs (all) | emil-design-eng, interrupt-ui | med | both | `.dialog` and `.scrim` have no enter or exit motion (`animation: none`). Add a token pair (scale .96 and opacity, `--lz-duration-base`, `--lz-ease-out`), no exit delay, reduced-motion off. Scrim colour `rgba(10,12,16,.42)` is hard-coded, so add `--lz-scrim`. |
| F05 | Dialogs (all) | break-ui | med | APP | `Modal` has no focus trap and does not return focus to the opener on close. Escape works only while focus is inside the dialog. |
| F06 | Motion tokens | animation-performance | low | both | `.chev` uses `transition: transform 0.12s` and `findTheme` uses `120ms`. Neither uses `--lz-duration-*` or an easing token, and `prefers-reduced-motion` does not reach them. |
| F07 | Buttons | make-interfaces-feel-better | med | both | `.btn` has no `:active` press state and no `:focus-visible` tuning. `.btn.danger` has no hover. `.btn.secondary:hover` ignores `[disabled]`. Disabled is opacity .45 for all variants, which drops contrast on the label to below AA. |
| F08 | Find card | make-interfaces-feel-better | low | both | Controls are 26px (`findTheme`) against `--lz-control-md` 28px. Sizes, 8px padding and 12px offsets are literals, not tokens. The card appears with no motion. |
| F09 | Live preview | break-ui | low | APP | Task list items render as raw `[ ]` and `[x]` and a table renders as raw pipes. Confirm against `docs/markdown-dialect.md` whether v0.1.0 means this. |
| F10 | Start screen | make-interfaces-feel-better | low | both | The first recent row always shows the hover fill (`.rlist li:first-child .rrow`), so it reads as selected with no keyboard cue. Either make Enter open it with a visible focus style, or drop the fill. |
| F11 | Title bar | fix-layout-shift | low | APP | `.tb-name` uses `line-height: 37px` as a magic number tied to the 1px edge, so it would break when ticket 074 changes the edge. Use the bar height token and centre with flex. |

## Still to audit (for the next thread)
Binder (context menu near the viewport edge, rename with a long name, drag, Trash empty state), the in-app menu bar open states, Find and Replace states, Save failed and Outside change dialogs, About, Keyboard shortcuts, focus mode, empty states, a very long Project name in the title bar, a tall and a narrow window, scrollbars, and the interrupt checks (open and close a menu or dialog mid-transition).

## Design-system proposal list (draft)
1. Fonts: bundle or specify (F01).
2. Dialog motion and scrim token (F04).
3. Motion tokens used everywhere, including reduced motion (F06).
4. Button states: active, danger hover, disabled contrast (F07).
5. One row and control height set (F03, F08).
