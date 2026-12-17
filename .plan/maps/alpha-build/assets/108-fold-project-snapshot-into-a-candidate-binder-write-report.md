# 108 decision report

## Decisions

1. **Does the fold simplify `Project::rewrite`?** Yes. `snapshot()` and the `(Binder, Index)` tuple are gone; `commit` takes a candidate `Binder`, writes it, and swaps on success, so a failed write leaves `self.binder` untouched and no rollback of tree state is needed. Chosen by: implementer. Net -10 lines (30 +, 40 -), two files.
2. **Index handling.** The `mutate` closures of `rewrite` take only `&mut Binder`, so the index never changed there; it is no longer cloned. `item_create` is the only caller that changes it: it now sets the entry and writes the index after the binder commit succeeds (options: keep a cloned index for rollback, or set after commit; chose set after, since a failed write then never touches it). Implementer.
3. **Reconcile apply.** It repeated the same clone-and-restore. Folded in the same way: write `outcome.binder`, swap on success, then assign the index. Options: leave it (smaller diff) or fold it (one pattern). Chose fold. Implementer.
4. **`write_binder`.** Kept as a wrapper over new `write_binder_of(&Binder)`, which bumps the rev and writes atomically as before (rev bump still happens before the write, also on failure).

## Gates (local; CI cannot run)
fmt, clippy `-D warnings`, `cargo test --workspace`: 446 pass, 0 fail. TS gates, WebKit, Playwright not run (Rust-only change, none on this host).

## Audit
Two-seat council (Claude haiku + Gemini; GPT out of quota). Round 1: Claude APPROVE 9, no problems. Gemini APPROVE 10, no problems. No minor problems declined.
