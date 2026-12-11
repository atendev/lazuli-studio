# 029 Release pipeline: decision report

Mode: auto, child of wayfinder-master. Audit: single-mode claude seat (haiku), because Gemini weekly quota is used up and Copilot has 18 credits. Round 1: APPROVE, score 8, three minor problems.

## Decisions

1. **Where SHA256SUMS is computed.** Options: a separate job, or a step in the build job. Chose a step in the build job after tauri-action, because the planning decision says "a separate workflow step" and the same job already holds the files. Made by the implementer.
2. **How SHA256SUMS reaches the draft.** Options: `gh release upload <tag>`, or the REST upload by release id. Chose the REST upload with `releaseId` from tauri-action, because `gh release` lookups by tag have not reliably found draft releases. A re-run deletes an old `SHA256SUMS` asset first, since GitHub refuses a second asset of one name. Implementer.
3. **How the install jobs get the packages.** Options: download from the draft release, or a workflow artifact. Chose a workflow artifact `packages` (7 days), because a draft needs a write token to read and the artifact is the exact set the checksums were made from. Both install jobs verify `SHA256SUMS` first. Implementer.
4. **Draft guard.** A step fails the run if the release from tauri-action is not a draft. `releaseDraft: true` is also set. Nothing else in the workflow publishes. Implementer.
5. **Tag against version.** New `scripts/check-release-tag <tag>` (five bun tests) compares the tag with the version `bump-version --check` reports, and the bump script's tests run first in the build job. Pre-release tags such as `v0.1.0-alpha.1` need a source version of `0.1.0-alpha.1`, so the dry run needs a bump commit on its throwaway branch. Implementer.
6. **tauri-action version and call.** `tauri-apps/tauri-action@v1` (latest is action-v1.0.0, checked with the GitHub API). `projectPath: apps/desktop`, `tauriScript: bun run tauri`, `--bundles deb,appimage`, `uploadUpdaterJson: false` (no updater and no signing in v0.1.0). Implementer. Untested until the first CI run.
7. **Order of steps in the .deb install job.** The `.deb` is installed with `apt` before the test tools, so a missing package dependency fails there and is not hidden by `webkit2gtk-driver`. The binary path is read from `dpkg -L`, not guessed. Implementer.
8. **AppImage FUSE.** Chose installing `libfuse2` (the realistic path for a user) over `APPIMAGE_EXTRACT_AND_RUN=1` for the install check. The build job sets `APPIMAGE_EXTRACT_AND_RUN=1` for the AppImage tools. Implementer.
9. **ci.yml.** Added `tags-ignore: v*` so a tag push runs only the release workflow and not the full Linux gates a second time. The only edit to an existing workflow. Implementer.
10. **Static check.** actionlint (built with `go install` into the session scratch folder, not installed globally) reports no problems. shellcheck is not installed, so `run:` blocks were not shell-checked. Implementer.

## Audit

| Round | Seat | Verdict | Score |
| --- | --- | --- | --- |
| 1 | claude (haiku, sole seat) | APPROVE | 8 |

Minor problems:

- `tauriScript: bun run tauri` assumes a `tauri` script. Rebutted: `apps/desktop/package.json:9` has `"tauri": "tauri"` and `projectPath` is that folder.
- `docs/releasing.md` cites files not in the diff. Checked: `docs/v010-scope.md`, `CHANGELOG.md` and `bun run ci` exist. `docs/release-checklist.md` does not yet, so the text now says ticket 030 writes it. Fixed.
- `check-release-tag` parses `bump-version --check` output by string slicing. Declined: five bun tests cover it, including a mismatch and a disagreeing-files case.

## Not done

The Done test (throwaway tag run, draft release with AppImage, .deb and `SHA256SUMS`, both install jobs green, then delete the draft and tag) needs a pushed tag, which is outward-facing. It waits for the master's answer.
Unproven until a real run: tauri-action with bun in a workspace, the AppImage launched by tauri-driver, the `dpkg -L` binary lookup, and the `tauri-driver` cache on a tag ref.

## Checks run

`bun test scripts` 19 pass, `biome ci` clean, actionlint clean, YAML parses (Bun.YAML).
