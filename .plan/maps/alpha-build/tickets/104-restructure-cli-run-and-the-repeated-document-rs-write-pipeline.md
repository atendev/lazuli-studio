---
type: task
blocked_by: []
assets: ["076-thermo-review.md"]
claimed_by: wfm-alpha-build-master-1797467793
claimed_at: 2026-12-17T00:37:08Z
---

## Question

Can the 220-line CLI `run()` become one function per command, and `document.rs` share one write pipeline?

## What is known

- Findings B11, A4 in the [thermo-nuclear review](../assets/076-thermo-review.md).
- `lazuli-cli/src/main.rs:158-376` is one `run()` match: `open + resolve_item + report_item` repeats in nine arms and stdin-to-string repeats twice. One function per command plus a `with_item` helper; move the hidden `SaveLoop` harness behind a debug-only subcommand.
- `unwrap_or_default()` at `main.rs` 348, 386 and 487 prints `null` when serialising fails (A4); propagate the error.
- `document.rs` (221-362) repeats the open-id check, disk read, `OpenDocument` build and encode, size check, atomic write and hash three times; extract `write_text`, `open_for`, `read_disk`.
- Keep the assert_cmd and document tests green.

## Done when

- [ ] The change is made with the gates in `scripts/ci.ts` passing and no behaviour change except where a bug is named above.
- [ ] The line counts and risks above are re-checked against the code before editing; lines can drift by a few.

Timing: wall 6m, active 4m, user 0s, wait 1m, blocked 0s | implement 3m, audit 2m (1 round) | tools 22 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 107k | cost $0.82 sonnet-5-5 + $0.01 haiku-5-5

## Resolution

`run()` is one function per command with `with_item`, `open_item` and `read_stdin` helpers; `SaveLoop` is debug-only; the three `unwrap_or_default` calls that printed `null` now propagate through `to_value`. `document.rs` shares `read_disk`, `write_text` and `open_for` across open, save and resolve. No behaviour change. Council round 1: claude 9, gemini 8. Report: assets/104-restructure-cli-run-and-the-repeated-document-rs-write-pipeline-report.md.

Decisions line: CLI `run()` split per command, SaveLoop debug-only, serialise errors propagate; document.rs write pipeline shared via `read_disk`/`write_text`/`open_for`.
