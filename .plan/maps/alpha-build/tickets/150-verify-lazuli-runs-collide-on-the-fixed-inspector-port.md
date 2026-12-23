---
type: task
blocked_by: []
assets: []
---

## Question

Can two `verify-lazuli` runs at once collide on the inspector port 19222, and should each run pick a free port?

## What is known

- `scripts/vlib.py` uses `VERIFY_INSPECTOR_PORT`, default 19222. Parallel runs share it.
- One EOFError during a parallel run while resolving ticket 145 may come from this; not proven.
