---
type: task
blocked_by: []
assets: ["075-ui-audit-findings.md"]
claimed_by: wfm-alpha-build-master-1797491809
claimed_at: 2026-12-17T07:37Z
---

## Question

Does a rename that ends with Escape still commit on blur in the real Tauri webview (finding F16)?

## What is known

- Finding F16 in [UI audit findings](../assets/075-ui-audit-findings.md) was unconfirmed live. [081](./081-binder-rename-escape-vs-blur-no-layout-jump-keep-field-open-on-error.md) fixed it with a `cancelled` ref inside `RenameField`, so blur never commits an Escape.
- React drops a blur fired during unmount, so Chromium (Vitest) cannot show the bug either way. The new Playwright test for blur with an error has not run on this host.

## Done when

- [x] The built app (or a WebKit run) shows Escape cancelling the rename with no commit, and a blur on a bad name keeping the field open.
- [x] Any difference found is fixed or becomes a ticket.

## Answer

Confirmed for the `RenameField` component on WebKitGTK (the engine the Tauri webview uses on Linux), with a stand-in parent. No code change.

**How.** The built Tauri app and WebKitGTK's WebDriver are not on this host. WebKitGTK's own `MiniBrowser` (`/usr/lib/webkit2gtk-4.1/MiniBrowser`) is. I ran the real `RenameField` from `BinderRows.tsx` in it, inside an isolated virtual KWin (own session bus and XDG dirs, socket `wl-agent`, X11 backend, real key events through `xdotool`). A throwaway harness page mounted the field the way `ProjectWindow` does: Escape sets editing to false, so the field unmounts; `onCommit` and `onCancel` post to a local log. The harness and the servers are removed; nothing is committed. User agent: `AppleWebKit/605.1.15 Version/60.5` (WebKitGTK 4.1 from the system package; exact patch version not recorded). The harness was deleted after the run and the log is not kept, so the run is not reproducible from the repo.

**Seen.**

- Escape on a valid draft: `CANCEL` logged, no `COMMIT`. The field unmounts and focus drops to the body. The run does not show whether WebKit fires a blur during that unmount; it does not matter, because the `cancelled` ref guards both cases.
- Escape on an empty (bad) draft: `CANCEL`, no `COMMIT`.
- Tab (keyboard blur, not a mouse click) on an empty draft: no commit, and the field is the active element afterwards. The run does not tell whether focus left and came back or never left.
- Tab (blur) on a valid draft ("abc"): `COMMIT abc`, and focus moves on to the next input.

For the component, F16 does not reproduce: Escape never commits, and a blur on a bad name keeps the field open.

**Not confirmed.** This was the field component with a stand-in parent, not the built app. The Tauri webview, the real `ProjectWindow` wiring, the Playwright mocked blur test, and macOS and Windows webviews were not run.

**Human check on a built app (Linux, macOS, Windows).**

1. Open a project, select a Document in the binder, press Enter or use Rename. Type a new name, press Escape. Expect the old name to stay and no save or rename.
2. Rename again, type a new name, click another focusable control, such as another binder row or the editor text, or press Tab. Expect the new name to commit.
3. Rename again, clear the name, click another focusable control or press Tab. Expect the field to stay open and take focus back, with the bad styling on it (`aria-invalid`; where the problem text shows is the parent's wiring and was not checked).
4. Same as 3, then press Escape. Expect the field to close with the old name.

Timing: wall 2m, active 2m, user 0s, wait 0s, blocked 0s | implement 2m | tools 10 (0 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 70k | cost $0.42 sonnet-5-5
