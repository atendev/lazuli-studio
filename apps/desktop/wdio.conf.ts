import { type ChildProcess, spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const application = resolve(here, "../../target/debug/lazuli-desktop");
let driver: ChildProcess | undefined;

export const config = {
  runner: "local",
  specs: ["./tests/smoke/**/*.ts"],
  maxInstances: 1,
  hostname: "127.0.0.1",
  port: 4444,
  capabilities: [{ browserName: "wry", "tauri:options": { application } }],
  framework: "mocha",
  reporters: ["spec"],
  mochaOpts: { timeout: 60_000 },
  onPrepare: () => {
    driver = spawn("tauri-driver", [], { stdio: [null, process.stdout, process.stderr] });
  },
  onComplete: () => {
    driver?.kill();
  },
};
