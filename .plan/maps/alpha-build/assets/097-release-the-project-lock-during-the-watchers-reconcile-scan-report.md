# 097 decision report: release the project lock during the watcher's reconcile scan

Result: the watcher now scans the disk with the Project lock released and applies the result under a short lock. Measured on 3000 files, lock hold fell from about 406 ms to about 6 ms (snapshot 0.7 ms, apply 5 ms). Local gates pass: fmt, clippy -D warnings, cargo test --workspace (446 pass). WebKit, Playwright and the smoke suite do not run on this host, and no CI ran (GitHub runs fail with a billing error).

## Decisions

1. Staleness check. Options: compare the binder version only, or compare values only, or add a counter. Chosen: an `AtomicU64` `rev` bumped on every binder write, hash-cache write and Document base change, plus a value check of binder and index. Why: a value check alone misses an ABA write that restores equal values. Decided by implementer after council round 1 (both seats blocked on ABA).
2. Apply refuses with `None` when stale and the watcher rescans, up to 3 scans, the last under the lock. Why: a busy UI cannot starve the watcher. Implementer.
3. Scan errors are retried like stale scans, not returned. Council round 1 blocking item, fixed.
4. Step 7 (recreating a vanished Folder's directory) is deferred to apply for unlocked scans and rolled back if a later create fails; locked scans create eagerly as before. Why: an unlocked scan must not write. Implementer.
5. One guard is held through reload, reconcile, missing events, BinderChanged and the changed event, and a binder reloaded from outside is reconciled under the lock. Why: no command may see a reloaded binder unreconciled, and events must follow the apply with no gap. Council round 1 blocking item (split lock windows) and gemini round 2 items, fixed.

## Audit

Round 1: claude 6 DISAPPROVE, gemini 5 DISAPPROVE (ABA, scan error not retried, split lock windows; all fixed). Round 2: claude 7, gemini 8, both APPROVE. Round 3 (confirm): claude 8 APPROVE, gemini 9 APPROVE. gpt seat skipped (Copilot credits 18).

## Declined minor problems

- Apply does not bump `rev` for an index-only apply. The value check still catches net changes.
- Section-dir `create_dir_all` runs in the unlocked scan. It is idempotent and the same as before.
- No direct test for `reconcile_scanning`. The scan, apply and refusal paths have four unit tests and the watcher tests cover the loop.
- Claude round 3: the diff alone cannot show that every Document byte write bumps `rev`. Writes go through `set_base`, which bumps; value checks cover the rest.
