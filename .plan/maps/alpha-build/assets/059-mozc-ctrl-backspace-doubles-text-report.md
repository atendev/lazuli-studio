# 059: decision report, Mozc Ctrl+Backspace doubles text

## Decisions

| # | Question | Options | Choice and reason | Who |
|---|---|---|---|---|
| 1 | What should Ctrl+Backspace after a commit do? | A: the word disappears. B: the word turns back into an open composition, shown once, as in Kate. | B. | User |
| 2 | What is the cause? | CodeMirror or Lazuli's keymap; WebKitGTK. | WebKitGTK 2.54.2 never connects `delete-surrounding`, so Mozc's request to delete the committed word is dropped. The real app's Wayland log shows the request arriving, the same keys work in Kate and a GTK TextView, and a plain WebKitGTK page doubles too (event log). | Implementer |
| 3 | Where to fix it? | Forward the delete request from Rust; remove the old copy in the page. | In the page. WebKit pushes surrounding text only when GTK asks, so fcitx's byte count is stale and a forwarded delete would be wrong. | Implementer |
| 4 | Which event does the delete? | `beforeinput`; `compositionupdate`. | `compositionupdate`. Deleting in `beforeinput` saved the right file but left the reopened word unpainted until Enter. | Implementer |
| 5 | How to listen for keys? | CodeMirror `eventObservers`; listeners on the content element. | Own listeners. CodeMirror skips key events during a composition, so the Control release was missed and `a` Enter, Ctrl+Backspace, Enter, `a` Enter saved `あ` instead of `ああ` in the built app. | Implementer |
| 6 | When may the plugin delete text? | On any matching composition; only under strict conditions. | Only when Control is down, the composition is exactly the last committed text, and that text sits right before an empty caret. Any other key, a click or blur forgets the commit. | Implementer |
| 7 | The Control release test passed on the old code too. Fix it or delete it? | Delete it and rest on the in-app run; make it discriminate. | Fixed. The test edits the line as an input method does, so CodeMirror counts as composing. On the old listeners (`c7f14de`) it fails with `expected '' to be 'あ'`; on the current code 8 of 8 pass. | Implementer, from the claude seat's finding |

## Audit

- Rounds 1 and 2 (first council): gemini APPROVE 8 (round 1). Claude DISAPPROVE 6 in round 2, one blocking problem (decision 7).
- Round 3 (new council, two seats; gpt skipped, Copilot credits 18): claude APPROVE 8, gemini APPROVE 8, no blocking problems. Verdict: APPROVE.

## Declined minor problems

- Claude, round 3: the `delete-surrounding` claim rests on source reading and a manual signal emit, not a runtime log. Declined: the real-app log shows the request arriving and never applied, which is the cause the ticket asks for; the source line explains it.
- Claude, round 3: the fail-on-old-code claim is self-reported. Declined: it was run in the implementer's thread, and the seats may not run tests.
- Claude, round 3: Ctrl+Backspace with the IME off has no unit test. Declined: without a composition the plugin does nothing to a key, and the built-app check and checklist row 7a cover it.
- Gemini, round 3: on a platform where `delete-surrounding` works, typing the same word twice and then pressing Ctrl+Backspace would delete both copies (`imeUndo.ts`, `removeCopy`). Declined for this ticket: it needs a working IME delete, which the shipping Linux WebKitGTK does not have. Surfaced as a follow-up ticket.

## Checks

- Chromium: 531 of 531 browser tests, `tsc` and `biome` clean. WebKit cannot run on this machine; CI covers it.
- Built AppImage with real Mozc on a virtual desktop: plain text, heading, bold, repeated word and IME off are right (event log). The AppImage rebuilt from this branch has a byte-identical web bundle to the one tested.
