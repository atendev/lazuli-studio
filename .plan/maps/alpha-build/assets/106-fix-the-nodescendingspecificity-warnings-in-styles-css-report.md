# 106 report: noDescendingSpecificity

Branch t3/fix-nodescendingspecificity-warnings. CSS only; no .ts/.tsx touched. Council: single-mode (Claude seat only; Gemini and GPT out of quota).

| Decision | Choice | By |
|---|---|---|
| Fix method | Reorder only, no value or selector change. Move the lower-specificity rule above the higher one, or the higher one below. Only moves where the crossed rules share no property. | implementer |
| binder.css | Moved `.tree:focus-visible .brow.sel` (outline only) below `.tree:focus-within .brow.sel`. Smallest diff, so a merge with 116 stays clean. | implementer |
| dialogs.css | Moved `.fld .row .inp` (flex) below `.inp:disabled`. | implementer |
| menuBar.css | Moved `.menu.app button:focus` (outline) above the `.titlebar[data-unfocused]` menu button rule. | implementer |
| titleBar.css | Moved `.frame-body`, `.frame-body > *`, `.titlebar` and `.frame .scrim` above the `.frame[data-edge="line"]` rules. | implementer |

Warnings: the ticket said 10 in styles.css; the current count was 7 across four files. Now 0. `biome ci` exits 0 with two unrelated unused-suppression warnings in MenuBar.tsx and ProjectWindow.tsx (not CSS, out of scope).

Proof of no visual change: a temporary Chromium vitest-browser test (not committed) rendered synthetic DOM for every affected selector (sel and sel+drop rows, focused trees, inputs normal, invalid, disabled, readonly, focused, menu buttons focused and active, frames edge=line, focus-on, plain, titlebar controls close and all, scrim) and dumped every computed property of every element, old CSS vs new, in 9 focus states. Deep-equal. A negative control with injected overrides differed, so the check bites. Screenshots were not taken; computed-style equality is the stronger proof. WebKit, Playwright and the smoke suite do not run on this host.

Gates (apps/desktop, Chromium): tsc ok; vitest 757 pass (one flaky file passed on rerun); contrast ok, 88 pairs.

Audit: single-mode, round 1, claude 8, APPROVE. Declined minor: the titlebar `data-controls` variants and scrim were in fact covered by the test DOM.
