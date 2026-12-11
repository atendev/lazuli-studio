# 048 Built-app Save failed check: decision report

Audit: APPROVE, round 1, single mode (Claude seat 8; Gemini weekly quota out, Copilot credits 18). One minor problem, declined (see D5).

## What is proven in the built app, and what is not

Proven by `apps/desktop/tests/smoke/savefailed.spec.ts` (WebKit, CI's Linux job only; this host has no WebKitWebDriver, tauri-driver or Xvfb):

- The Project folders (`Manuscript/`, `.lazuli/`, `.lazuli/snapshots/...`) go read-only mid-session, the next save fails, the Save failed dialog shows, the status bar says "Not saved" and the typed text stays in the editor.
- Retry on the locked folder shows "Still can't save" and changes nothing on disk.
- Save a copy: the button is pressed for real, the real `save_copy` command runs and the file is on disk with the typed text. The Project stays locked and untouched. A proxy answers only `plugin:dialog|save` with a path.
- Keep editing, then SIGTERM: the shell asks the window to flush, the flush fails, the app stays up and the dialog returns with Close anyway. Close anyway writes exactly one `rescue/<project>/*.md` under the app-data dir with the typed text, writes nothing into the locked Project, and the app exits.

NOT proven:

- The native GTK save dialog itself and the `dialog:allow-save` capability in `capabilities/default.json`. The proxy replaces that one IPC command, so a missing capability or a broken native dialog would not show up here. That half needs a person at a real desktop (release checklist, ticket 030).
- The spec has not run on WebKit on this host. `tests/e2e/savefailedPage.spec.ts` proves the page helpers on the mocked UI in Chromium (`LAZULI_BROWSER=chromium`, passes). CI's Linux job is the real check.

No app defect found while writing the spec.

## Decisions

D1. Where the check lives. Options: the tauri-driver smoke suite (ticket 028) or the release checklist (ticket 030). Chosen: smoke suite, since the dialog, Save a copy's IPC and the rescue file are all readable by WebDriver and the disk. Made by: implementer. Verdict: approved.

D2. How to make the folder read-only. Options: chmod 0o555 on the folders a save and a snapshot write into, or mount tricks. Chosen: chmod on `Manuscript/`, `.lazuli/`, `.lazuli/snapshots` and each snapshot id folder, restored in an `after` hook so the run folder can be removed. Made by: implementer.

D3. Root. A process that ignores permissions would pass for the wrong reason. Options: skip, or fail. Chosen: `requireEnforcedPermissions` probes a read-only folder and fails loudly. CI runs as a normal user. Made by: implementer.

D4. The native save dialog. WebDriver cannot answer it. Options: skip Save a copy, or stub the one IPC command. Chosen: stub through a Proxy over an empty target (Tauri's `invoke` is read-only), so the button, `save_copy` and the write run for real. Made by: implementer. The gap is stated above.

D5. Close anyway needs a quit that stops. Chosen: SIGTERM the app found by `findOwnProcess` (reads /proc, matches `LAZULI_DATA_DIR`). The last test calls `this.skip()` off Linux. Council minor problem: that skip. Declined: `editor.spec.ts` gates its SIGTERM test the same way, and the no-skip rule is for the root case, which fails loudly. Made by: main thread. Declined problems: 1.

D6. Helpers. `savefailedPage.ts` holds the page-side functions (`dialogView`, `insertAtCursor`, `saveStatus`, `stubSaveDialog`, `saveDialogCalls`); `tests/e2e/savefailedPage.spec.ts` checks them on the mocked UI so a WebKit-only failure is not also a helper bug. Made by: implementer.

## Checks run here

`biome ci`, `tsc`, `bun test scripts` (23 pass), the Rust `a_read_only_project_...` test, and the Chromium e2e helper spec pass. No existing file was edited.
