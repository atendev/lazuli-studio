# Releasing Lazuli

A pushed `v*` tag builds the Linux packages into a **draft** release. Nothing publishes by itself. You publish the draft by hand once the manual checks pass.

The workflow is `.github/workflows/release.yml`. The repo is private, so only you and invited collaborators can see a release.

## What a tag run does

1. **Build job** (`ubuntu-22.04`, so the glibc floor stays low):
   1. Runs the bump script's tests (`scripts/bump-version.test.ts`, `scripts/check-release-tag.test.ts`).
   2. Runs `scripts/check-release-tag <tag>`. The run fails here when the tag and the version in the source disagree.
   3. Builds an x86_64 AppImage and `.deb` with tauri-action and attaches both to a draft release named `Lazuli <tag>`. A tag with a `-` in it (`v0.1.0-alpha.1`) is marked as a pre-release.
   4. Fails if the release is anything but a draft.
   5. Writes `SHA256SUMS` for the two packages and uploads it to the same draft. tauri-action does not write checksums, so this is a separate step.
2. **Install check, .deb** (own fresh `ubuntu-22.04` runner): checks the checksums, installs the `.deb` with `apt` first (a missing dependency fails here), then runs the smoke suite against the installed binary under xvfb.
3. **Install check, AppImage** (own fresh `ubuntu-22.04` runner): checks the checksums, installs `libfuse2`, then runs the smoke suite against the AppImage under xvfb.

The two install jobs run the same suite as `bun run scripts/smoke.ts [app path]`. They run after the build and in parallel. They never touch the release.

The packages are unsigned. There is no rpm, AUR, arm, macOS or Windows build.

## Cut an alpha

An alpha is `v0.1.0-alpha.N`. The first release is `v0.1.0`. After it come `0.1.x` for fixes and `0.2.0` for the Scrivener importer.

1. Get `main` green. Every build in `docs/v010-scope.md` that belongs in the alpha must be merged, and CI must pass on the commit you will tag. A push to `main` runs the Linux gates and the core tests on Windows and macOS. To run all three on a branch first: `gh workflow run ci.yml --ref <branch> -f core=true`. The commit you tag must not have `[skip ci]` in its message, or the tag push starts no release run.
2. Check that `CHANGELOG.md` lists what a user will see. An alpha leaves the lines under **Unreleased**. For `v0.1.0`, rename Unreleased to the version and date.
3. Set the version everywhere with the script, never by hand:

   ```sh
   scripts/bump-version 0.1.0-alpha.2
   ```

   It changes every `Cargo.toml`, `package.json`, `tauri.conf.json` and the workspace entries in `Cargo.lock`, and refuses to run when they disagree.
4. Run `bun run ci`, then commit the bump: `release: bump to 0.1.0-alpha.2`.
5. Push the commit and wait for CI to pass.
6. Tag the commit and push the tag. Pushing a tag starts the run, so ask first if someone else owns the release:

   ```sh
   git tag v0.1.0-alpha.2
   git push origin v0.1.0-alpha.2
   ```

7. Watch the run in the Actions tab (workflow **Release**). It takes about 20 to 30 minutes on a cold cache.
8. When all three jobs are green, open the draft under **Releases**. It must hold the `.AppImage`, the `.deb` and `SHA256SUMS`.
9. Download the packages and run `sha256sum --check SHA256SUMS` next to them.
10. Run the `verify-lazuli` skill on the downloaded AppImage. Every release gets this run before it is published. Fix or accept each failing row first.
11. Run what it could not cover of the manual checklist on Arch (`docs/release-checklist.md`): IME, spellcheck, scrolling a 10k-word chapter in the AppImage, and light and dark.
12. Edit the draft: replace its notes with `docs/releases/<version>.md` (what changed, known issues) and press **Publish release** yourself. Publishing is always a manual step.

## When a run fails

- **Tag and version disagree.** The `check-release-tag` step failed. Delete the tag, run `scripts/bump-version`, commit, and tag again:

  ```sh
  git push origin :refs/tags/v0.1.0-alpha.2
  git tag -d v0.1.0-alpha.2
  ```

- **Build or install check fails.** Fix it on a branch, delete the tag and the draft release, and tag the fixed commit. Do not move a tag that anyone has downloaded from.
- **Re-run a failed job.** Use **Re-run failed jobs** in the Actions tab. A re-run replaces the assets on the existing draft, and the `SHA256SUMS` step removes the old file before it uploads the new one.
- **A stray draft.** Delete it under **Releases**, then delete its tag (`git push origin :refs/tags/<tag>`). A draft left behind does no harm, because it is only visible to people with access to the repo.

## Notes

- The install jobs take the exact files the build job made (a workflow artifact called `packages`, kept for 7 days), not a fresh build.
- `tauri-driver` is built once and cached by `.github/actions/install-tauri-driver`, which `ci.yml` and `release.yml` both use.
- `ci.yml` ignores `v*` tags, so a tag push runs only the release workflow.
