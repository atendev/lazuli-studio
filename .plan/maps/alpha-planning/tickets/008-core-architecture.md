---
type: grilling
blocked_by: ["002", "004", "006"]
assets: []
claimed_by: wayfinder-master-1796859488
claimed_at: 2026-12-09T23:39:00Z
---

## Question

How do the Rust core and the UI divide the work in v0.1.0? The core owns every disk read and write. Open: who holds the live document text while editing, the save model (auto-save interval, explicit save, both), what counts as dirty, how outside edits from Obsidian are detected and resolved, and the command and event list at the boundary.

## Done when

- [ ] The command and event list for v0.1.0 is written down.
- [ ] The save model and the outside-edit conflict policy are decided.
- [ ] The core's module list and the CLI harness commands are named.
