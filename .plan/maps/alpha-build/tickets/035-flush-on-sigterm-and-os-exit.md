---
type: task
blocked_by: ["014"]
assets: []
claimed_by: wfm-alpha-build-master-1796905455
claimed_at: 2026-12-10 12:24 UTC
---

## Question

Flush open Documents when the app gets SIGTERM or an OS exit request, instead of exiting without a save.

## Decisions used

- [IPC for documents and events](./014-ipc-document-and-events.md): `flush_request` and `flush_done` run before every window close and before Quit. SIGTERM and OS exit requests were left without a flush for v0.1.0.

## Tests

- A test window stub answers `flush_done` after a simulated exit request, and the exit waits for it or for the 10 s timeout.

## Done when

- [ ] An OS exit request (logout, shutdown) runs the same flush as Quit where the platform allows it.
- [ ] **Done test:** the stub test above passes. SIGTERM behaviour is checked by hand on Linux.

## Notes

Surfaced by ticket 014. Not a v0.1.0 blocker: auto-save runs every few seconds, so the loss window is small.
