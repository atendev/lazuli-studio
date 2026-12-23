---
type: task
blocked_by: []
assets: []
claimed_by: wfm-alpha-build-master-1798015127
claimed_at: 2026-12-23T10:12:48Z
---

## Question

Can two `verify-lazuli` runs at once collide on the inspector port 19222, and should each run pick a free port?

## What is known

- `scripts/vlib.py` uses `VERIFY_INSPECTOR_PORT`, default 19222. Parallel runs share it.
- One EOFError during a parallel run while resolving ticket 145 may come from this; not proven.

## Answer

Yes. Runs shared the host's loopback, so two runs on port 19222 read each other's inspector: one died with `EOFError`. Each session process now picks a free port for the inspector (`free_port()` in `vlib.py`) and for Obsidian's debug port, which had the same fault at 9333. `VERIFY_INSPECTOR_PORT` still pins the inspector port. Two parallel `setup obsidian` runs pass rows S2, S4 to S5 and 22 to 26 in both.

Timing: wall 7m, active 6m, user 0s, wait 55s, blocked 0s | implement 5m, audit 1m (1 round) | tools 27 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 112k | cost $0.65 sonnet-5-6 + $0.25 opus-5-5
