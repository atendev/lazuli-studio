import { readdirSync, readFileSync } from "node:fs";

/** Whether a process is gone. A zombie still has a /proc entry but has already exited. */
export function hasExited(pid: number): boolean {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    // The state letter follows the command name, which sits in parentheses and may hold spaces.
    return stat.slice(stat.lastIndexOf(")") + 2).startsWith("Z");
  } catch {
    return true;
  }
}

/**
 * Finds the one process this run started, so a signal can never reach anything else. A process
 * counts when its command name is `comm` and its environment holds `key=value`. wdio.conf.ts sets
 * LAZULI_DATA_DIR to a folder it made for this run, so no other process, not even a copy of the app
 * the user has open, carries that value. WebKit's helper processes inherit the variable too, which
 * is why the command name matters. Linux only.
 */
export function findOwnProcess(comm: string, key: string, value: string): number {
  if (!value) throw new Error(`${key} is empty; refusing to match every process`);
  const wanted = `${key}=${value}`;
  const found: number[] = [];
  for (const entry of readdirSync("/proc")) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      if (readFileSync(`/proc/${entry}/comm`, "utf8").trim() !== comm) continue;
      if (readFileSync(`/proc/${entry}/environ`, "utf8").split("\0").includes(wanted)) {
        found.push(Number(entry));
      }
    } catch {
      // The process ended, or belongs to someone else. Neither is ours.
    }
  }
  if (found.length !== 1) {
    throw new Error(`expected one ${comm} process with ${wanted}, found ${found.length}`);
  }
  return found[0] as number;
}
