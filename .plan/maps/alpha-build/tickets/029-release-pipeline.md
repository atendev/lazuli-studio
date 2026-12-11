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

- [x] The workflow exists and is documented in `docs/releasing.md` with how to cut an alpha.
- [x] Nothing publishes automatically: the release stays a draft.
- [x] **Done test:** the throwaway tag run produces a draft release with the AppImage, .deb and `SHA256SUMS`, and both install-check jobs are green. Delete the draft and the tag afterwards (ask the user first).

## Answer

`.github/workflows/release.yml` builds an x86_64 AppImage and .deb on `ubuntu-22.04` when a `v*` tag is pushed and attaches them to a draft release. A step fails the run if the release is not a draft, and nothing publishes. A step in the build job writes `SHA256SUMS` and uploads it to the draft. Two install-check jobs, each on its own fresh `ubuntu-22.04` runner, verify the checksums and run the smoke suite: one against the .deb installed with `apt` (at `/usr/bin/lazuli-desktop`), one against the AppImage with `libfuse2`. Before the build, the bump script tests run and `scripts/check-release-tag` fails the run when the tag and the source version disagree. `docs/releasing.md` explains how to cut an alpha. `ci.yml` now ignores `v*` tags.

**Done test (run once, green).** Throwaway tag `v0.1.0-dryrun.1` on branch `release-dryrun-029` (one bump commit on top of the work): [Release run 48726381090](https://github.com/atendev/lazuli-studio/actions/runs/48726381090) succeeded in all three jobs. The draft `Lazuli v0.1.0-dryrun.1` held the AppImage (84 MB), the .deb (6 MB) and `SHA256SUMS`, marked as a pre-release. Both install jobs passed 2 of 2 smoke spec files. The draft, the tag (local and remote) and the branch were deleted afterwards with the user's approval. The bump commit never entered this branch.

Excluded: a separate checksum job (a step in the build job matches the planning decision), downloading packages from the draft for the install jobs (they use a workflow artifact so they test exactly what was checksummed), and signing or an updater JSON.

Audit: single seat (Gemini and Copilot quota used up), round 1, APPROVE 8. Report: [029-release-pipeline-report.md](../assets/029-release-pipeline-report.md).

Timing: wall 20m, active 6m, user 39s, wait 13m, blocked 0s | implement 2m, audit 51s (1 round), gate 1m, ci 15m | tools 44 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 128k | cost $1.65 sonnet-5-5 + $0.01 haiku-5-5
