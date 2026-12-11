import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
// The app under test. `bun run scripts/smoke.ts <path>` sets LAZULI_APP, so ticket 029 can point the
// same suite at the installed .deb or the AppImage. The default is the debug build.
const application = process.env.LAZULI_APP
  ? resolve(process.env.LAZULI_APP)
  : resolve(here, "../../target/debug/lazuli-desktop");

// One scratch folder per run. The launcher makes it first, and the workers it starts inherit the
// variable. The app reads LAZULI_DATA_DIR, so a run never touches the real app state.
if (!process.env.LAZULI_SMOKE_DIR) {
  process.env.LAZULI_SMOKE_DIR = mkdtempSync(join(tmpdir(), "lazuli-smoke-"));
  process.env.LAZULI_SMOKE_OWNED = "1";
}
const smokeDir = process.env.LAZULI_SMOKE_DIR;
const dataDir = join(smokeDir, "data");
process.env.LAZULI_DATA_DIR = dataDir;
let driver: ChildProcess | undefined;

// tauri-driver listens on 4444 once it is ready; fail early with a clear message if it never does.
function waitForPort(port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((done, fail) => {
    const attempt = () => {
      const socket = connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        done();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > deadline) fail(new Error(`tauri-driver did not listen on ${port}`));
        else setTimeout(attempt, 200);
      });
    };
    attempt();
  });
}

export const config = {
  runner: "local",
  specs: ["./tests/smoke/*.spec.ts"],
  maxInstances: 1,
  hostname: "127.0.0.1",
  port: 4444,
  capabilities: [{ maxInstances: 1, "tauri:options": { application } }],
  framework: "mocha",
  reporters: ["spec"],
  mochaOpts: { timeout: 60_000 },
  onPrepare: async () => {
    // A stale listener would make the readiness wait pass for the wrong process.
    const stale = await waitForPort(4444, 0).then(
      () => true,
      () => false,
    );
    if (stale) throw new Error("port 4444 is already in use; stop that process first");
    driver = spawn("tauri-driver", [], { stdio: [null, process.stdout, process.stderr] });
    driver.once("error", (error) => {
      console.error("tauri-driver error:", error);
      process.exit(1);
    });
    driver.once("exit", (code) => {
      console.error("tauri-driver exited with code:", code);
      process.exit(1);
    });
    await waitForPort(4444, 20_000);
  },
  // Each spec file starts the app fresh, so the saved state of the one before must not reopen.
  beforeSession: () => {
    rmSync(dataDir, { recursive: true, force: true });
    mkdirSync(dataDir, { recursive: true });
  },
  onComplete: (exitCode: number) => {
    driver?.removeAllListeners("exit");
    driver?.kill();
    // A failed run keeps its Projects so the files can be looked at.
    if (exitCode === 0) {
      if (process.env.LAZULI_SMOKE_OWNED) rmSync(smokeDir, { recursive: true, force: true });
    } else console.error(`smoke files kept in ${smokeDir}`);
  },
};
