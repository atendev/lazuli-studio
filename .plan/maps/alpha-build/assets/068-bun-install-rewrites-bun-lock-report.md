# Ticket 068: bun install rewrites bun.lock

## Decisions

1. **Which fix: commit the lockfile, or pin the workspace version back to 0.0.0.**
   Options: (a) commit the rewritten `bun.lock`; (b) revert `apps/desktop/package.json` to 0.0.0.
   Choice: (a). Maker: implementer (main thread). `apps/desktop/package.json` is 0.1.0 since `87afbc8 release: prepare 0.1.0`, so the lockfile was stale; the ticket also says to commit the current lockfile.
2. **How to prove "clean checkout, no tracked file changes".**
   Options: `bun install` in the working tree only; a fresh clone.
   Choice: both. In the working tree `bun install` produced exactly the one-line diff (`apps/desktop` version 0.0.0 -> 0.1.0). After the commit: `bun install` and `bun install --frozen-lockfile` print no changes. A fresh `git clone` of the branch, then a full `bun install` (493 packages installed), left 0 dirty files; `bun install --lockfile-only` also left 0. The first clone attempt under /tmp hit a disk quota, so the full-install clone ran under `~/.cache` and was deleted afterwards.
   Maker: implementer.
3. **Scope.** Only `bun.lock` changed. `release.yml` runs `bun install --frozen-lockfile` in three jobs, so the stale lockfile would have failed those. No other file needed a change.

## Audit

Council auto mode, two seats (gpt skipped: Copilot credits 18 <= 20). Round 1.
- claude (haiku): APPROVE, 8. One minor problem: the clone check used `--lockfile-only`, so a full install was not directly shown.
- gemini (gemini-4-neon): APPROVE, 9. No problems.

The claude seat's minor problem was fixed with evidence, not declined: the full `bun install` in a fresh clone ran afterwards and left 0 dirty files (decision 2). Declined problems: none.

Verdict: APPROVE in round 1 of 5.
