# Lazuli

A native-Project writing app on Tauri 2 with a Rust core and a CodeMirror 6 editor. Work in progress toward v0.1.0.

See [CHANGELOG.md](CHANGELOG.md) for what changed.

## Develop

```sh
bun install
bun run ci          # every gate: fmt, clippy, nextest, tsc, Biome, Vitest, Playwright, smoke
bun run tauri dev   # open the app
```

`./wizard.sh` installs the tools the local smoke suite needs. Without them `bun run ci` skips that one suite and says so. `xvfb-run -a bun run scripts/smoke.ts [app path]` runs the smoke suite alone on the debug build, or on any built app you pass (an installed binary or an AppImage).
