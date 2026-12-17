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

- [x] Ghost, harness Binder (`#nofocus`): written down, undimmed in two live captures (one measured against a dimmed control, one by eye).
- [x] Drag-start defect found on WebKitGTK: fix ticket surfaced.
- [ ] Ghost on the unmodified Binder: open (no drag starts there), covered by the surfaced re-run ticket.
- [ ] Null `relatedTarget` mid-drag with the pointer still over the Binder: open (never seen), covered by the surfaced re-run ticket.

## Answer

**Scope first: every ghost and drop-line run used the harness with the tree's focus redirect switched off (`#nofocus`). With the redirect running, no drag starts on WebKitGTK at all, so none of these runs show the unmodified Binder.**

Partly answered. Checked on WebKitGTK (the engine the Tauri webview uses on Linux), with the real `Binder` and a stand-in parent. Two partial answers, plus one defect that blocks the drag itself. No code changed.

**Provenance.** `#nofocus` is a capture-phase `focusin` swallow on the tree, so the focus redirect from the defect below does not run. The ghost and drop-line results therefore describe the Binder as it would behave once that defect is fixed.

**Ghost: undimmed in two live captures (harness Binder), one of them measured.** Second attempt, with a control: the harness page carries two static reference rows, one plain `.brow` and one `.brow.dragging`. Two drags (Alpha, Charlie) were captured mid-drag: each capture's on-page log shows that drag's `dragstart` and `+dragging opacity=0.5` with no `dragend` after it. Darkest text pixel (grey average) inside boxes placed on each row's text from a per-row profile, from `118-png-darkest-live.py.txt` (boxes listed in the script):

| Capture | Normal ref | Dimmed ref (0.5) | Source row (dragging) | Ghost | Untouched row (Bravo) |
| --- | --- | --- | --- | --- | --- |
| `118-ghost-live-1.png` (Alpha) | 31 | 142 | 135 | 26 | 30 |
| `118-ghost-live-2.png` (Charlie) | 31 | 142 | 135 | not measured | 30 |

In capture 1 the source row reads as dimmed (135 against 142) in the same frame where the ghost reads as solid (26 against 31), so the ghost is not dimmed. In capture 2 the ghost sits on the log's black text, so a darkest-pixel number would measure the log; read by eye, its "Charlie" label is as dark as the plain rows while the source row is grey. A third run captured only the drop and is not counted. The first attempt's single capture, taken after a drop with `118-png-darkest.py.txt`, agrees (31).

**Drop line on dragleave: not confirmed for the null-relatedTarget case.** In the two runs logged (R and L), every `dragleave` during the drag had a non-null `relatedTarget`, and the line only moved between rows (`-dropline` then `+dropline` within 1 ms). A null `relatedTarget` appeared only as the last event of a drag, at the pointer's final position (just after `dragend` in R, just before it at the window's left edge in L). In R, leaving to the right pane cleared the line at once. In L the line stayed until `dragend`, because the null leave landed inside the tree box and the `inside` guard keeps the line then. I could not hold a drag alive past a null leave, so a null leave mid-drag with the pointer still over the Binder was not seen, and the flicker question stays open. A surfaced ticket ("Re-run the Binder drag ghost and null-leave check once drags start on WebKit", blocked by the drag-start fix) carries it; the human check below covers it by hand meanwhile.

**Defect: on WebKitGTK a drag never starts from a Binder row.** Pressing on a row and moving fires `mousedown` and `mousemove` but no `dragstart`: 0 of 4 baseline runs started a drag, while a plain `draggable` div in the same page did. Each of five variants that stops the tree's `onFocus` redirect (`Binder.tsx`, `e.currentTarget.focus()` on a row's focus) let the drag start (5 of 5): no `tabindex` on the tree, none on the rows, none on either, no `role="treeitem"`, and swallowing `focusin`. So the likely cause is the redirect moving focus during the press. That inference rests on those variants, not on a WebKit source check. The fix ticket ("Binder rows must start a drag on WebKit: stop the focus redirect cancelling it") is named in the report's Surfaced list.

**Method.** WebKitGTK `MiniBrowser` (`AppleWebKit/605.1.15 Version/60.5`) in an isolated virtual KWin (own `dbus-run-session`, own XDG dirs, socket `wl-agent`, `XwaylandEisNoPrompt`, X11 backend), real mouse events from `xdotool`. A throwaway Vite harness rendered the real `Binder` with a fake api and logged every drag event and dropline change. The harness and its task script are kept as text in assets (`118-harness-*.txt`); nothing was added to the source tree.

**Not confirmed.**

- The built Tauri app, the real `ProjectWindow` wiring, and macOS (WKWebView) and Windows (WebView2).
- Drag drops under X11 input are unreliable here: the drag session ended or dropped by itself within a few seconds, and a screenshot taken mid-drag ends it. So the drop line during a long hover, auto-scroll and spring-open were not exercised.
- Tauri's `dragDropEnabled` is not set in `src-tauri`, so it takes the default (true). I recall Tauri's docs saying that on Windows this turns off HTML5 drag and drop inside the page; I did not fetch the docs or run Windows, so it is unverified. A surfaced ticket asks for the check.
- Dark mode was not checked; the ticket is about event behaviour and the ghost's opacity.

**Human check on a built app (Linux, macOS, Windows).** Drag a Binder row onto another: the ghost looks solid, the source row dims, the line follows the pointer without blinking. Drag out of the window and back. Expect the line to clear on leaving the Binder.

Timing: wall 26m, active 26m, user 0s, wait 19s, blocked 0s | implement 19m, audit 2m (2 rounds), fix 3m | tools 88 (17 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 154k | cost $1.70 sonnet-5-5 + $2.80 opus-5-5 + $0.05 haiku-5-5
