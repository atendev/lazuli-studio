# Decision report: 011 kill mid-save test

Audit: round 1, single seat (Claude/haiku), APPROVE 8. Gemini skipped (weekly quota used up) and GPT skipped (Copilot credits 18, at or under 20).

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| Where does the test live? The ticket says `lazuli-core/tests/`, but the `lazuli` binary belongs to `lazuli-cli`. | Core test that builds the binary itself; core test with a CLI dev-dependency; test in `lazuli-cli/tests/` | `crates/lazuli-cli/tests/kill_mid_save.rs`. CI already runs `-p lazuli-core -p lazuli-cli` on Windows and macOS, and assert_cmd's `cargo_bin` finds the binary. | implementer |
| Which texts does `save-loop` save? | Flags for two files; texts generated in the command | Generated: 1 MiB of `A line 0000001\n` and `B line …` lines. The test regenerates them (a short duplicate). A mismatch fails the test loudly. | implementer |
| When are kills made? One kill with a fixed delay saw no saves in debug builds (first save takes about 100 ms). | Fixed delay; delay calibrated from a probe child; poll the child's output | A probe child measures first-save and per-save time. The window is first save plus two saves. | implementer |
| Does the test prove anything about the write itself? A random-time kill rarely lands inside a 1 MB write. | More kills; hook in core; poll for the temp file | Per round, kill 0 is at a random moment in the window, and kill 1 waits until the core's temp file exists beside the target, then kills after 0 to 1.5 ms. 100 of the 200 kills land mid-write. Guards assert at least one kill was caught writing and at least one left a temp file. | implementer |
| Is the test able to fail? | Trust it; mutation check | Two mutations run and reverted: plain `fs::write` trips the "caught writing" guard; temp file plus in-place `fs::write` fails with "neither text A nor text B" in round 1. | implementer |

Test count: 2 kills per round, 100 rounds, so 200 kills. The ticket's "200 random moments" is read as 200 kills at random moments, 100 of them timed from the temp file's appearance.

Declined minor (one seat): later saves are sampled only through the temp-file path, so kill 0's window is narrow. Every save runs the same `atomic::write` path as the first, and the temp-file kills sample each save the same way.
Fixed minor: `save_loop_is_hidden_from_help` now asserts `snapshot` is listed, so it proves the help lists commands.

Platform notes: no shelling out, no unix-only code, paths normalised to `/`, no directory fsync, no exact timing. Timing is measured at run time. The test is reliable on Linux (run locally). Windows and macOS are unrun here. Their only OS-specific risk is that `wait_for_temp_file` might never see the short-lived temp file. It spins on `read_dir` for up to four windows plus 2 s, and the guards fail the test only if none of the 100 attempts catches it.
