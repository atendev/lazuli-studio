# Report: editor pane not-text hint without jargon (113)

Mode: single-mode audit (Claude seat only). Gemini and GPT are out of quota. Result: APPROVE, round 1, score 9, no problems, 0 declined.

Decisions (main thread):
- Copy: dropped "UTF-8" and "16 MB". New hint: "Lazuli can only open plain text files that aren’t very large, and this one is either not plain text or too big. It stays as it is and Lazuli never changes it. To edit it, open it in another app." Options weighed: keep the size ("16 MB") in plain form, or say "too big". Chose "too big", since the user cannot act on the number.
- Test: new `EditorPane.test.tsx` renders `EmptyState kind="not-text"` and checks the title, the reason, the action, and that the hint has no UTF-8 or MB.

Checks run locally: tsc, biome (EditorPane files), vitest on chromium (53 files, 711 tests pass). WebKit, Playwright, the smoke suite and the light/dark visual check did not run; this is a copy change. CI skipped (billing).
