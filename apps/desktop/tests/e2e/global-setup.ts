import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const MOCK_BUNDLE = resolve(here, "../../.playwright/mock-ipc.js");

/** Bundles `mockIPC` from @tauri-apps/api into one script that an init script can inject. */
export default function globalSetup() {
  mkdirSync(dirname(MOCK_BUNDLE), { recursive: true });
  execFileSync(
    "bun",
    ["build", resolve(here, "mock-entry.ts"), "--format=iife", `--outfile=${MOCK_BUNDLE}`],
    { stdio: "pipe" },
  );
}
