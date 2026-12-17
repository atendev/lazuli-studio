---
type: task
blocked_by: []
assets: ["082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move-report.md"]
claimed_by: wfm-alpha-build-master-1797496533
claimed_at: 2026-12-17T08:36Z
---

## Question

Does the Binder drag ghost stay undimmed and does a null relatedTarget on dragleave leave the drop line steady on the real Tauri webview?

## What is known

- Surfaced by [082](./082-binder-drag-and-drop-drop-line-feedback-auto-scroll-keyboard-move.md): Vitest on chromium cannot show the webview behaviour. Likely needs a built app; may end as a note, like [109](./109-confirm-the-binder-rename-escape-vs-blur-on-the-tauri-webview.md). Run it with 109.

## Done when

- [x] Ghost, harness Binder (`#nofocus`): written down, undimmed in two live captures.
- [x] Drag-start defect found on WebKitGTK: fix ticket surfaced.
- [ ] Ghost on the unmodified Binder: open (no drag starts there), covered by the surfaced re-run ticket.
- [ ] Null `relatedTarget` mid-drag with the pointer still over the Binder: open (never seen), covered by the surfaced re-run ticket.

## Answer

**Scope first: every ghost and drop-line run used the harness with the tree's focus redirect switched off (`#nofocus`). With the redirect running, no drag starts on WebKitGTK at all, so none of these runs show the unmodified Binder.**

Partly answered. Checked on WebKitGTK (the engine the Tauri webview uses on Linux), with the real `Binder` and a stand-in parent. Two partial answers, plus one defect that blocks the drag itself. No code changed.

**Provenance.** The ghost capture and both drop-line runs (R and L) used the real `Binder` with the harness's `#nofocus` switch on (a capture-phase `focusin` swallow on the tree, so the focus redirect from the defect below does not run). With the redirect running, no drag started, so no drag evidence exists for the unmodified Binder on WebKitGTK. The drop-line and ghost results therefore describe the Binder as it would behave once the defect is fixed.

**Ghost: undimmed in two live captures (harness Binder).** Second attempt, round with a control: the harness page carries two static reference rows, one plain `.brow` and one `.brow.dragging`. Two drags (Alpha, Charlie) were captured mid-drag, between `dragstart` and `dragend` in the log. Darkest text pixel (grey average, `118-png-darkest.py.txt`):

| Capture | Normal ref | Dimmed ref (0.5) | Source row (dragging) | Ghost | Untouched row |
| --- | --- | --- | --- | --- | --- |
| `118-ghost-live-1.png` | 31 | 142 | 136 | 27 | 30 |
| `118-ghost-live-2.png` | 31 | 142 | 136 | 27 | 30 |

The source row reads as dimmed (136 against 142) in the same frame where the ghost reads as solid (27 against 31), so the capture is live and the ghost is not dimmed. A third run captured only the drop and is not counted. The earlier single capture (first attempt) taken after a drop agrees (31).

**Drop line on dragleave: not confirmed for the null-relatedTarget case.** In the two runs logged (R and L), every `dragleave` during the drag had a non-null `relatedTarget`, and the line only moved between rows (`-dropline` then `+dropline` within 1 ms). A null `relatedTarget` appeared only as the last event of a drag, at the pointer's final position (just after `dragend` in R, just before it at the window's left edge in L). In R, leaving to the right pane cleared the line at once. In L the line stayed until `dragend`, because the null leave landed inside the tree box and the `inside` guard keeps the line then. I could not hold a drag alive past a null leave, so a null leave mid-drag with the pointer still over the Binder was not seen, and the flicker question stays open. A surfaced ticket ("Re-run the Binder drag ghost and null-leave check once drags start on WebKit", blocked by the drag-start fix) carries it; the human check below covers it by hand meanwhile.

**Defect: on WebKitGTK a drag never starts from a Binder row.** Pressing on a row and moving fires `mousedown` and `mousemove` but no `dragstart`: 0 of 4 baseline runs started a drag, while a plain `draggable` div in the same page did. Each of five variants that stops the tree's `onFocus` redirect (`Binder.tsx`, `e.currentTarget.focus()` on a row's focus) let the drag start (5 of 5): no `tabindex` on the tree, none on the rows, none on either, no `role="treeitem"`, and swallowing `focusin`. So the likely cause is the redirect moving focus during the press. That inference rests on those variants, not on a WebKit source check. The fix ticket ("Binder rows must start a drag on WebKit: stop the focus redirect cancelling it") is named in the report's Surfaced list.

**Method.** WebKitGTK `MiniBrowser` (`AppleWebKit/605.1.15 Version/60.5`) in an isolated virtual KWin (own `dbus-run-session`, own XDG dirs, socket `wl-agent`, `XwaylandEisNoPrompt`, X11 backend), real mouse events from `xdotool`. A throwaway Vite harness rendered the real `Binder` with a fake api and logged every drag event and dropline change. The harness and its task script are kept as text in assets (`118-harness-*.txt`); nothing was added to the source tree.

**Not confirmed.**

- The built Tauri app, the real `ProjectWindow` wiring, and macOS (WKWebView) and Windows (WebView2).
- Drag drops under X11 input are unreliable here: the drag session ended or dropped by itself within a few seconds, and a screenshot taken mid-drag ends it. So the drop line during a long hover, auto-scroll and spring-open were not exercised.
- Tauri's `dragDropEnabled` is not set in `src-tauri`, so it takes the default (true). I recall Tauri's docs saying that on Windows this turns off HTML5 drag and drop inside the page; I did not fetch the docs or run Windows, so it is unverified. A surfaced ticket asks for the check.
- Dark mode was not checked; the ticket is about event behaviour and the ghost's opacity.

**Human check on a built app (Linux, macOS, Windows).** Drag a Binder row onto another: the ghost looks solid, the source row dims, the line follows the pointer without blinking. Drag out of the window and back. Expect the line to clear on leaving the Binder.

## Handoff

Branch `t3/binder-drag-ghost-dragleave-check`. Attempt 2 (opus), audit rounds used in attempt 2: 0 of 5.
Done: master's three asks are written into the Answer (Done-when split, `#nofocus` scope line at the top, two new live ghost captures with a dimmed control, in assets). Harness removed from the source tree; server stopped.
Left, in order: 1) re-read the Answer once; the older "Provenance" paragraph now partly repeats the scope line, so trim it; 2) council single-mode, rounds 1-5; 3) write `assets/118-check-the-binder-drag-ghost-and-dragleave-on-the-tauri-webview-report.md`; 4) Timing close; 5) a new commit `plan: ...` with no wip and no co-author line, then push; 6) delete this section in that commit; return DONE with the Surfaced list from attempt 1.
Read first: this ticket file only.
