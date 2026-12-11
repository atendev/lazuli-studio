---
type: task
blocked_by: ["002", "028"]
assets: []
claimed_by: wfm-alpha-build-master-1796967298
claimed_at: 2026-12-11T06:08:00Z
---

## Question

Build the release pipeline: a `v*` tag builds an AppImage and a .deb into a private draft release, with checksums and two install checks.

## Decisions used

- [Testing and release](../../alpha-planning/tickets/009-testing-and-release.md): Release artifact and publishing, Versioning and changelog.
- [Tauri platform research](../../alpha-planning/tickets/006-tauri-platform-research.md): build on Ubuntu 22.04 for glibc, the scroll lag that shows only in AppImage builds.

## Tests

- Dry run on a throwaway tag `v0.1.0-alpha.1` on a branch: the workflow builds an x86_64 AppImage and .deb on `ubuntu-22.04`, attaches both to a draft release, and a separate step computes `SHA256SUMS` and uploads it.
- Install-check job one (fresh `ubuntu-22.04` runner): install the `.deb` and run the smoke suite against the installed app under xvfb. Job two (fresh runner): install `libfuse2` (or set `APPIMAGE_EXTRACT_AND_RUN=1`) and run the smoke suite against the AppImage.
- The bump script test from ticket 001 runs before the build, and the build fails when the tag and the version disagree.

## Done when

- [ ] The workflow exists and is documented in `docs/releasing.md` with how to cut an alpha.
- [ ] Nothing publishes automatically: the release stays a draft.
- [ ] **Done test:** the throwaway tag run produces a draft release with the AppImage, .deb and `SHA256SUMS`, and both install-check jobs are green. Delete the draft and the tag afterwards (ask the user first).
