---
type: task
blocked_by: ["014", "016"]
assets: []
claimed_by: wfm-alpha-build-master-1796905455
claimed_at: 2026-12-10 12:24 UTC
---

## Question

Build the editor: CodeMirror 6 on the Document text, per-Document state, auto-save, save state, status bar, breadcrumb and the editor empty states.

## Decisions used

- [Editor feel prototype](../../alpha-planning/tickets/002-editor-feel-prototype.md): CodeMirror 6 live preview. Reference code: `.plan/maps/alpha-planning/assets/002-editor-prototype/src/cm.ts` (not a base to copy).
- [Core architecture](../../alpha-planning/tickets/008-core-architecture.md): Who holds the text (one EditorState per Document, cached state is always clean, hash check on return), Saving (1 s debounce, at most 10 s, save on switch, blur, close, before binder actions), Save state (five states, 300 ms rule).
- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Editor, Status bar, breadcrumb.

## Screens

These rows of `docs/needed-screens.md` are `needed` and this ticket owns them. Design them first, light row on top and dark row below. If a visual choice is the user's, build a small HTML mock of the options, publish it as a private artifact and return QUESTIONS with the link, the options and a recommendation. When approved, set the row's status to `done` with its canvas file, then build.

- Editor empty states

## Tests

- Vitest browser with real CodeMirror layout: 1 s after the last edit one `document_save` is sent; continuous typing saves at least every 10 s; Ctrl+S saves at once; at most one save in flight with a newer request replacing a waiting one.
- Switching Documents saves first and the cached `EditorState` keeps undo history; if the save fails the switch is refused. Returning to a cached Document whose hash differs reloads the disk text out of history.
- Binder actions: the editor registers itself as the shell's `beforeBinderAction()` hook from ticket 016. Rename, move and Trash first save the open Document and are cancelled, with the Document left as it is, when that save fails (Vitest browser with a failing IPC mock).
- Saving states: `Saved`, `Edited`, `Saving…` only after 300 ms (a fast save never shows it), `Not saved`, `Changed outside Lazuli`; undoing back to the saved text makes the Document clean and sends no save.
- Empty states: nothing selected, a Folder, a file the editor can't show, and `NotText`. The missing-Document state is built in ticket 023.
- Playwright (mocked IPC): open a Document, type, see the save sent, the status bar word count and the breadcrumb path update.

## Done when

- [ ] The editor opens, edits and saves a Document through `document_open` and `document_save`, with the save state in the status bar and the Binder path in the breadcrumb.
- [ ] The editor's flush is registered as the `beforeBinderAction()` hook, so a failed save stops a rename, move or Trash.
- [ ] Every Binder selection shows an editor or an empty state from the approved designs.
- [ ] Plain CodeMirror text styling with the design-system fonts; live preview marks come in ticket 018.
- [ ] **Done test:** in the built app, type a sentence, wait 1 s, and the file on disk contains it byte for byte with no other change; an unedited open and close leaves the file's modified time unchanged.

## Notes

The status bar's word count shows a placeholder until ticket 021. The save state wording is final in the App window design from ticket 015.

## Answer

The editor is built: `editorController.ts` holds one CodeMirror 6 view with an `EditorState` cached per Document, 1 s debounce and 10 s max-wait saves with one save in flight, saves on switch, blur and Ctrl+S, the five save states (Saving… only after 300 ms), and `flush()` as the `beforeBinderAction()` hook so a failed save cancels rename, move, Trash and selection changes. `EditorPane.tsx` and `ProjectWindow.tsx` add the breadcrumb, status bar (word count placeholder until ticket 021) and the four empty states (nothing, Folder, file Lazuli cannot show, NotText) from the approved design A with a blank status bar.

Proof: 11 controller and 7 ProjectWindow Vitest tests, 2 Playwright specs, local CI green on Chromium (WebKit and remote CI left to the master). The built-app Done test is narrowed: byte-for-byte and unchanged-mtime are proven in `crates/lazuli-core/tests/document.rs`, and the save text and timing in Vitest and Playwright. Driving the built app is not possible here, so a task blocked by 028 is surfaced. Audit: single-mode Claude seat, round 1 DISAPPROVE 6 (blur save missing, fixed), round 2 APPROVE 8. Report: `assets/017-ui-editor-base-report.md`.

Timing: wall 1h03m, active 24m, user 0s, wait 38m, blocked 0s | implement 58m, audit 1m (1 round), fix 32s, gate 1m | tools 112 (7 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 161k | cost $4.03 sonnet-5-5 + $0.02 haiku-5-5
