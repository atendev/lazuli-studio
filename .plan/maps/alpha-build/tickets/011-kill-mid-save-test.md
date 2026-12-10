---
type: task
blocked_by: ["007", "002"]
assets: []
claimed_by: wfm-alpha-build-master-1796871024
claimed_at: 2026-12-10T08:30:00Z
---

## Question

Add the data-safety test: kill a process partway through a save and prove the file is the old version or the new one, never a mix.

## Decisions used

- [Testing and release](../../alpha-planning/tickets/009-testing-and-release.md): Data safety test.

## Tests

- Integration test in `crates/lazuli-core/tests/`: the hidden `lazuli save-loop <project> <item>` runs as a child process, saving alternating 1 MB texts forever. The test kills it with `std::process::Child::kill` at 200 random moments over 100 rounds.
- After every kill the target equals text A or text B byte for byte. After the next `project_open`, no temp file is left beside the target.
- The test runs on Windows, macOS and Linux with the other core tests.

## Done when

- [ ] `save-loop` exists as a hidden CLI command.
- [ ] **Done test:** the test passes locally on Linux over 100 rounds, and in CI on all three systems on a push to `main`.

Timing: wall 8m, active 8m, user 0s, wait 0s, blocked 0s | implement 7m, audit 1m (1 round) | tools 27 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 107k | cost $0.94 sonnet-5-5 + $0.01 haiku-5-5

## Answer

The hidden `lazuli save-loop <project> <item>` saves two generated 1 MiB texts alternately and prints `saved` after each save. The test is `crates/lazuli-cli/tests/kill_mid_save.rs`, in `lazuli-cli` and not `lazuli-core/tests/`, because the binary belongs to the CLI crate. CI already runs both crates on Windows and macOS.

It runs 100 rounds of 2 kills, 200 in all. Kill 0 is at a random moment in a window measured by a probe child. Kill 1 waits for the core's temp file to appear beside the target, then kills after 0 to 1.5 ms, so 100 kills land mid-write. After every kill the target equals text A or B byte for byte, and after `lazuli tree` (a project open) no `.lazuli-write-*` file is left. Guards fail the test if no kill caught a write or left a temp file. Mutation checks (plain `fs::write`; temp file plus in-place write) both fail the test.

Passes on Linux over 100 rounds (about 25 s in debug); `LAZULI_BROWSER=chromium bun run ci` passes. Windows and macOS are not run here; the first CI run on them is the check. Excluded: a test hook in core, and a core-crate test. Audit: round 1, single Claude seat, APPROVE 8. Decision report: [011-kill-mid-save-test-report.md](../assets/011-kill-mid-save-test-report.md).
