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
