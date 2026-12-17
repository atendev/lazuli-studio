# 084 decision report

1. Grip out of scroller (F02). Options: move grip to a wrapper sibling, or keep it inside and clip. Chose: `.binder` is now a non-scrolling flex column holding `.binder-scroll` (scroller) and the grip. Main thread. Binder's `scrollerOf` finds the first overflow ancestor, so edge auto-scroll still works.
2. Scrollbars (F28). Moved design-system group 10 values (size, inset, thumb, thumb-hover, light and dark) from the scoped 078 block into `:root`. Global `*` rule with `scrollbar-width: thin`, `scrollbar-color`, plus `::-webkit-scrollbar` fallback in styles.css. `scrollbar-gutter: stable` on `.binder-scroll` so rows do not shift when the bar appears.
3. Row height (F03). Already done by ticket 089 (`--lz-row-height` 28px in `:root`, `.brow` uses it). Added a test only. Audit seat first flagged it as missing; rebutted with file:line.
4. Title bar (F11). Removed `line-height: 37px`; `.tb-name` gets `align-self: center` in the grid bar. Test checks centring within 0.5px.
5. Audit: single-mode (Claude seat only; Gemini and GPT out of quota). Round 1 DISAPPROVE 5 (two blocking, both rebutted), round 2 APPROVE 8. Declined minor: global `*` scrollbar selector (inert on non-scrollers); no screenshot.
6. Checks: no real WebKit or virtual-KWin screenshot. Light and dark covered by a Chromium test of `scrollbar-color` per theme.
