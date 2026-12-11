// Runs the tauri-driver smoke suite against one built app.
//   bun run scripts/smoke.ts [path-to-app]
// The default is the debug build in target/. Pass the installed binary or the AppImage to check a
// package. The run needs a display, so wrap it in xvfb-run on a machine without one.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const desktop = resolve(root, "apps/desktop");
const given = process.argv[2];
const app = given ? resolve(given) : resolve(root, "target/debug/lazuli-desktop");

if (!existsSync(app)) {
  console.error(`smoke: no app at ${app}`);
  process.exit(2);
}

console.log(`smoke: testing ${app}`);
const result = spawnSync("bun", ["run", "test:smoke"], {
  cwd: desktop,
  env: { ...process.env, LAZULI_APP: app },
  stdio: "inherit",
});
process.exit(result.status ?? 1);
