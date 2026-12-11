---
type: grilling
blocked_by: ["028"]
assets: []
claimed_by: wfm-alpha-build-master-1796993785
claimed_at: 2026-12-11T12:58:00Z
---

## Question

On Wayland the app cannot read or set a window's position, so restore on reopen proves only the size there. Decide whether v0.1.0 accepts a size-only restore on Wayland, or adds a compositor-specific route.

## Decisions used

- [UI restore state](./026-ui-restore-state.md): position is stored in physical pixels and size in logical; only size is proven on Wayland.
- [v0.1.0 feature scope](../../alpha-planning/tickets/007-v010-feature-scope.md): Restore on reopen.

## Done when

- [ ] A decision is recorded: size-only on Wayland (and the release checklist says so), or a named route with its cost.

## Notes

Surfaced by ticket 026. Probably "size-only"; take it after ticket 028 shows how the built app behaves on a real Wayland session.
