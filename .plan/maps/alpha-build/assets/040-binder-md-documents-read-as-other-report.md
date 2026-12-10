# Ticket 040 decision report

| # | Question | Options | Choice | Who | Audit |
|---|---|---|---|---|---|
| 1 | Which side is wrong, `kindOf` or the core? | Change the core to send titles; change `kindOf` | `kindOf`. The core sends on-disk names, `item_rename` takes titles, and `tests/binder.rs:71` pins `Untitled.md`. | Implementer | Round 1 confirmed |
| 2 | What does an extension-less name become? | Document (old); `other` | `other`, as in the core, which never sends one as a Document. | Implementer | Round 1 noted, accepted |
| 3 | Show `.md` in the Binder? | Show the name; show the title | Title. Added `titleOf` for the row, rename field, breadcrumb and empty state. | Implementer | Round 1 confirmed |
| 4 | Rename clash check | Compare titles; compare on-disk names | On-disk names (title plus `.md`), as `check_free` does. A Document `A` beside a Folder `A` is allowed. | Implementer | Declined as minor: the core agrees |
| 5 | Mocks and fixtures | Patch the helpers; rewrite fixtures | Mocks send `.md` names. Test `doc` helpers append `.md` when a name has no dot. | Implementer | Round 1: mock create fixed |
| 6 | New Rust test? | Add; cite existing | Cite `tests/binder.rs:71`. | Implementer | - |

Audit: Claude seat (single-mode), round 1, APPROVE 8/10. Minor problems: mock create stored the bare name (fixed); Document beside same-name Folder (declined, matches the core); `.png` e2e (declined, `Binder.test.tsx` renders the image type).

**Built-app check (one bounded attempt, narrowed).** The debug binary built and launched on an isolated KWin (`dbus-run-session kwin_wayland --virtual`, own XDG dirs, `timeout`). A real `lazuli new` Project with `Chapter 1.md`, `map.png` and `paper.pdf` printed `Chapter 1.md` from `lazuli tree`, which confirms the cause with the real core. The second run, with `state.json` seeded to reopen the Document, was cut off by a host restart that cleared the scratch folder, so there is no screenshot of the Document open. The Done test is narrowed to Rust (existing contract test), Vitest and Playwright proof; the built-app open is ticket 028's.
