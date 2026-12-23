# verify-lazuli rerun: `main` at 16e87d1

Every automated row passed on a new AppImage. No failure, so no failure ticket.

## Build under test

- Source: `git archive` of `main` at 16e87d1 (`origin/main` had not moved when the run ended).
- Built in a throwaway `ubuntu:22.04` container with the packages and Bun 1.4.2 of `.github/workflows/release.yml` and the toolchain from `rust-toolchain.toml`. `appimage-spell.ts check` passed. This is a local build, not a CI or release asset.
- `Lazuli_0.1.0_amd64.AppImage` sha256 `ba050fa68a89f1539a910ee5e89b5227ca8bd8330dfba73b56b2f688a86e18b0`
- `Lazuli_0.1.0_amd64.deb` sha256 `bf3c4f6ed6e1ce991104838d9d3cae7c00d17c9bd3f5a1a17205f58fe3676125`
- Host: the same Arch machine as the first run, 2026-12-23. Another agent's container check ran at the same time (load about 7).

## Results

Table: [verify-lazuli-rerun/report.md](verify-lazuli-rerun/report.md). Raw: `results.jsonl`, `dialect-results.json` and `shots/` beside it.

- Checklist rows 1 to 34 (21 was dropped): 33 pass (1 to 20 with 7a and 7b, 22 to 26, 28, 30 to 34), row 29 half automated (29a pass, 29b human), row 27 not applicable (no Windows build).
- Setup rows S1 to S5 pass. D1 to D4 are recorded, not judged.
- The seven rows that failed on v0.1.0 (2, 7a, 7b, 17, 28, 30, 33) pass. Rows 2, 17 and 33 pass because tickets 144, 146 and 148 changed the check or the checklist, not the app. Rows 7a, 7b, 28 and 30 pass after app fixes (145, 147, 149).

## Read the table with these

- S1 and S3 say "draft" in their method text. Here the release folder is this build's own output with a `SHA256SUMS` written by the build script, so S1 proves nothing about a published asset. Row 27 names the same folder.
- Row 28 (`dnd`) and rows 4 to 8, 7a, 7b and 10 (`ime`) come from second runs of those groups on the same AppImage file (same sha256). See the harness fixes below.
- D1 to D4 show PASS in the table and count in its 45. That means the record was made, not that a value was checked.
- Rows 7a and 7b still rest on the harness's fcitx5, which does not send the delete request (see the first report).
- Frame and latency figures are from a software renderer on a loaded host: chapter open 167 to 193 ms (limit 250), worst scroll frame 172 ms (limit 250, was 34 ms in the first run; p95 19 ms), worst keystroke to paint 36 ms (limit 100). The one slow frame was not investigated.
- Screenshots were reviewed as contact sheets, plus the row 28 start-window shot at full size.

## Harness fixes made to get a true result

1. Row 28 never dropped onto the start window: all targets shared one data dir, so the app reopened the Project. The first run had the same gap. The start window now gets its own data dir and the group fails if a Binder shows. With the fix the drop on the real start window passes.
2. Row 7b names four fields (New project name, Binder rename, Find, Replace with) and the harness never typed into Find, here or in the first run. It does now, and Find passes.
3. The first attempt hung: the per-user quota on `/tmp` was full (other sessions' scratch files), so the session's `kwinrc` and wrapper script were written empty. `run.sh` now honors `TMPDIR`; this run used `/dev/shm`.

## Still needs a person or another machine

Unchanged from [the first report](verify-lazuli-report.md): row 29 shadow and blur on your own KWin, and row 27 on a Windows build. GNOME and real X11 were checked since (ticket 070).
