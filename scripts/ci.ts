// Runs every gate in order. The same script runs locally and in CI.
import { spawnSync } from "node:child_process";
import { delimiter, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const desktop = resolve(root, "apps/desktop");
const inCI = process.env.CI === "true";
const env = {
  ...process.env,
  PATH: [resolve(root, ".tools/bin"), process.env.PATH ?? ""].join(delimiter),
};

type Step = { name: string; cmd: string[]; cwd?: string };

function run({ name, cmd, cwd }: Step) {
  console.log(`\n== ${name}\n$ ${cmd.join(" ")}`);
  const [bin, ...args] = cmd;
  const result = spawnSync(bin as string, args, { cwd: cwd ?? root, env, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`\nci failed at: ${name}`);
    process.exit(result.status ?? 1);
  }
}

function have(bin: string): boolean {
  return spawnSync("which", [bin], { env, stdio: "ignore" }).status === 0;
}

const gates: Step[] = [
  { name: "cargo fmt check", cmd: ["cargo", "fmt", "--all", "--", "--check"] },
  {
    name: "clippy",
    cmd: ["cargo", "clippy", "--workspace", "--all-targets", "--", "-D", "warnings"],
  },
  { name: "cargo nextest", cmd: ["cargo", "nextest", "run", "--workspace"] },
  {
    name: "bindings.ts is current",
    cmd: ["git", "diff", "--exit-code", "--", "apps/desktop/src/bindings.ts"],
  },
  { name: "scripts tests", cmd: ["bun", "test", "scripts"] },
  { name: "token contrast, light and dark", cmd: ["bun", "run", "scripts/contrast.ts"] },
  { name: "tsc", cmd: ["bun", "run", "tsc"], cwd: desktop },
  {
    name: "Biome lint and format check",
    cmd: ["bun", "run", "biome", "ci", "--colors=off", root],
    cwd: desktop,
  },
  { name: "Vitest browser (WebKit)", cmd: ["bun", "run", "test:browser"], cwd: desktop },
  { name: "Playwright, mocked IPC (WebKit)", cmd: ["bun", "run", "test:e2e"], cwd: desktop },
];

for (const gate of gates) run(gate);

console.log("\n== tauri-driver smoke suite");
const needed = ["xvfb-run", "WebKitWebDriver", "tauri-driver"];
const missing = needed.filter((bin) => !have(bin));
if (missing.length > 0) {
  const message = `smoke suite needs ${missing.join(", ")}`;
  if (inCI) {
    console.error(`${message}; CI=true so this is a failure, not a skip.`);
    process.exit(1);
  }
  console.log(`SKIPPED: ${message}. Run ./wizard.sh to install them.`);
} else {
  run({ name: "build the front end", cmd: ["bun", "run", "build"], cwd: desktop });
  run({ name: "build the app", cmd: ["cargo", "build", "-p", "lazuli-desktop"] });
  run({
    name: "smoke suite under Xvfb",
    cmd: ["xvfb-run", "-a", "bun", "run", "test:smoke"],
    cwd: desktop,
  });
}

console.log("\nci passed");
