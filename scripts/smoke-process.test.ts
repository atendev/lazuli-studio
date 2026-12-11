import { afterEach, expect, test } from "bun:test";
import { type ChildProcess, spawn } from "node:child_process";
import { findOwnProcess, hasExited } from "../apps/desktop/tests/smoke/proc";

const started: ChildProcess[] = [];
afterEach(() => {
  for (const child of started.splice(0)) child.kill("SIGKILL");
});

function sleeper(value: string): ChildProcess {
  const child = spawn("sleep", ["30"], { env: { ...process.env, SMOKE_PROC_TEST: value } });
  started.push(child);
  return child;
}

const settle = () => new Promise((done) => setTimeout(done, 100));

test("finds the process that carries this run's value and not another run's", async () => {
  const mine = sleeper(`mine-${process.pid}`);
  sleeper(`other-${process.pid}`);
  await settle();
  expect(findOwnProcess("sleep", "SMOKE_PROC_TEST", `mine-${process.pid}`)).toBe(
    mine.pid as number,
  );
});

test("fails when nothing matches, and when the command name differs", async () => {
  sleeper(`name-${process.pid}`);
  await settle();
  expect(() => findOwnProcess("sleep", "SMOKE_PROC_TEST", "nobody")).toThrow("found 0");
  expect(() => findOwnProcess("lazuli-desktop", "SMOKE_PROC_TEST", `name-${process.pid}`)).toThrow(
    "found 0",
  );
});

test("fails rather than guessing when two processes match", async () => {
  sleeper(`twin-${process.pid}`);
  sleeper(`twin-${process.pid}`);
  await settle();
  expect(() => findOwnProcess("sleep", "SMOKE_PROC_TEST", `twin-${process.pid}`)).toThrow(
    "found 2",
  );
});

test("hasExited is false while it runs and true once it is gone", async () => {
  const child = sleeper(`exit-${process.pid}`);
  await settle();
  expect(hasExited(child.pid as number)).toBe(false);
  child.kill("SIGKILL");
  await new Promise((done) => child.once("exit", done));
  expect(hasExited(child.pid as number)).toBe(true);
});
