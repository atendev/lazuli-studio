# Decision report: Empty Trash is missing from the in-app File menu

| Question | Options | Choice | By |
|---|---|---|---|
| Add the item to File, or rewrite row 33? | Add to File; rewrite row 33 to Edit > Empty Trash… | Rewrite row 33. `docs/v010-scope.md` (menu list and accelerator table) puts Empty Trash in Edit, and `menu.rs` follows it. | main thread |
| Why no toast from the Trash context menu? | app bug; disabled item | Disabled item on an empty Trash (ticket 080). No change. | main thread |
| Which build proves row 33? | v0.1.0 release AppImage; fresh build of this branch | Fresh build. | main thread |
| Missing menu item in the driver | let `click_el` raise; record a failed row | Record a failed row (both seats, round 1). | council, implementer |

Verification: `run.sh <AppImage> binder` in a virtual KWin session, inspector port 19303: rows 30 to 34 PASS, run again after the round 1 fix. The missing-item branch of the driver was not run.

Audit: APPROVE at round 2. claude 9, gemini 9, gpt skipped (Copilot credits 17 <= 20). Declined problems: none.

Skipped gates: no user confirmation of requirements (auto mode). Commit gate: committed without asking, per the parent's brief.
