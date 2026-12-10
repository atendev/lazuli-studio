import { type ChildProcess, spawn } from "node:child_process";
import { connect } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const application = resolve(here, "../../target/debug/lazuli-desktop");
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
  specs: ["./tests/smoke/**/*.ts"],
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
  onComplete: () => {
    driver?.removeAllListeners("exit");
    driver?.kill();
  },
};
