# 082 decision report

Audit: single-mode (Claude seat only; Gemini and GPT out of quota). Round 1 DISAPPROVE-ish (APPROVE 7/10, gate needs 8), round 2 APPROVE 8/10. Minor problems declined: 2 (shortcut-help entry and live-region announcement; render-time ref write matches the file's existing pattern).

| Question | Options | Choice | By |
|---|---|---|---|
| Drop line shape (F21) | in-flow block / absolute | Absolute in `.trow`, `--lz-dropline-height`, 6px lead-in dot (`--lz-dropline-dot`), top edge for "before", bottom edge for "after"; tokens moved from the 078 block to `:root`; bottom-half drops now show a line too (they showed none) | implementer |
| Folder drop fill | accent-subtle / bg-selected | `--lz-bg-selected` per components.md group 7 | implementer |
| Drag feedback (F22) | none / dim + grab + dataTransfer | `effectAllowed=move`, `setData`, `dropEffect=move`, `.dragging` opacity .5 (deferred one tick so the ghost is taken first), `cursor: grab` on draggable rows | implementer |
| Auto-scroll (F23) | per-event / rAF loop | rAF loop while dragging, speed from `edgeScrollSpeed` (32px zone, max 16px/frame) on the nearest scrolling ancestor | implementer |
| Leave handling (F23) | clear on dragend only / dragleave | Clear on dragleave out of the tree; a null relatedTarget with the pointer still inside the tree is ignored (WebKit) | implementer, audit |
| Spring-open (F23) | none / 600ms | 600ms over a closed Folder's "into" zone; timer reads `onExpanded` via refs so a parent render does not restart it | implementer, audit |
| Keyboard move (F24) | Alt+Arrow / Move to… menu | Alt+Up/Down among siblings, Alt+Right into the Folder above (opens it), Alt+Left out after the parent. Pure `keyboardMove` in binderModel. No menu entries (would reshuffle every menu test and index) | implementer |
| Put Back by drag (F24) | draggable Trash rows / skip | Skipped: Put Back restores to the original place, so a drop position has no meaning; the menu Put Back stays | implementer, audit agreed |
| Undo toast on Trash drop (F24) | toast / confirm / skip | Skipped: the app has no toast surface; Trashed Items stay recoverable by Put Back. Surfaced as a ticket | implementer, audit agreed |
| Custom drag image (F22) | setDragImage / default | Default ghost kept | implementer |

Checks run: tsc, biome ci (9 existing warnings, binder.css one is pre-existing), vitest chromium 720 pass, `bun test scripts`, contrast. Light and dark: rendered in the Vitest chromium browser (drop line and folder fill screenshots, both themes), no virtual KWin. Not run: WebKit, Playwright, smoke suite (not available on this host). Not verified live: ghost dimming and null `relatedTarget` in the real Tauri webview.
