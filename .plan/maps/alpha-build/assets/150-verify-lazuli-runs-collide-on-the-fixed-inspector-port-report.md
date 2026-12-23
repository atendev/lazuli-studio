# Decision report: verify-lazuli runs collide on the fixed inspector port

## Decisions

1. **Do two runs collide?** Yes. Two `setup` runs sharing one port: run A died with `EOFError` (the error seen during ticket 145), run B had menu rows blocked. Run B's failure also happens with that old AppImage without a collision, so only run A proves it. Who: implementer.
2. **Fix.** Options: a free port per session process, a per-run offset, or documenting `VERIFY_INSPECTOR_PORT`. Chosen: free port picked by binding port 0 (`free_port()` in `vlib.py`). Who: implementer.
3. **Env override.** Kept. `VERIFY_INSPECTOR_PORT` still pins the port. Who: implementer.
4. **Obsidian's debug port 9333.** Same fault, so it uses `free_port()` too. Who: implementer.

## Evidence

After the fix, two `setup obsidian` runs at once on an AppImage built from this branch: S2, S4, S4b, S4c, S5 and 22 to 26 pass in both. S1 and S3 are blocked only because no `--release-dir` was given.

## Audit

Claude seat: APPROVE, 8. Gemini seat: APPROVE, 8. GPT seat skipped (Copilot credits 17, at or under 20).

Declined minor problems:

- The port can be taken between `free_port()` releasing it and the app binding it, and nothing checks that the Obsidian and inspector ports differ. The window is small and the kernel hands out ephemeral ports from a wide range. Raised by both seats.
- Only run A proves the collision. It matches the error the ticket reported.
