import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chapter } from "./chapter";
import { findOwnProcess, hasExited } from "./proc";
import { buildProject, dataDir, projectsDir, until } from "./support";

export type Rest = {
  openItem?: string;
  cursor?: number;
  scroll?: number;
  window?: { width: number; height: number };
};
export type Size = { width: number; height: number };

/** The text of every restore Document, long enough to scroll. */
export const text = chapter(10_000);

export const statePath = () => join(dataDir(), "state.json");

/** state.json as the app left it. The app writes it atomically, and every read here follows an exit. */
export const readState = (): { openProjects?: string[]; projects?: Record<string, Rest> } =>
  JSON.parse(readFileSync(statePath(), "utf8"));

/** The saved entry of one Project. Keys are the Project's path, so match the folder name. */
export const entryFor = (name: string): { path: string; rest: Rest } => {
  const found = Object.entries(readState().projects ?? {}).find(([path]) =>
    path.endsWith(`/${name}`),
  );
  assert.ok(found, `state.json holds ${name}`);
  return { path: found[0], rest: found[1] };
};

export const close = (a: number, b: number, slack: number) => Math.abs(a - b) <= slack;

/** SIGTERM runs the quit flush for every window, which saves the restore state, then the app exits. */
export async function quit(): Promise<void> {
  const pid = findOwnProcess("lazuli-desktop", "LAZULI_DATA_DIR", dataDir());
  process.kill(pid, "SIGTERM");
  await until("the app to exit", () => hasExited(pid), 30_000);
}

/** Builds a Project with a long Document and a one-line one beside it. */
export function buildRestoreProject(plan: { name: string; doc: string; other: string }): void {
  buildProject(join(projectsDir(), plan.name), {
    [`Manuscript/${plan.doc}.md`]: text,
    [`Manuscript/${plan.other}.md`]: `${plan.other} holds one line`,
  });
}
