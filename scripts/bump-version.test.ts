import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const script = resolve(import.meta.dir, "bump-version");

function sandbox(): string {
  const dir = mkdtempSync(join(tmpdir(), "bump-"));
  Bun.spawnSync(["git", "init", "-q", "-b", "main", dir]);
  writeFileSync(join(dir, "Cargo.toml"), '[workspace.package]\nversion = "1.2.3"\n');
  writeFileSync(join(dir, "package.json"), '{\n  "name": "x",\n  "version": "1.2.3"\n}\n');
  writeFileSync(join(dir, "tauri.conf.json"), '{\n  "version": "1.2.3"\n}\n');
  writeFileSync(
    join(dir, "Cargo.lock"),
    'version = 4\n\n[[package]]\nname = "lazuli-core"\nversion = "1.2.3"\n\n[[package]]\nname = "serde"\nversion = "1.0.0"\n\n[[package]]\nname = "lazuli-registry-lookalike"\nversion = "1.0.0"\nsource = "registry+https://github.com/rust-lang/crates.io-index"\n',
  );
  Bun.spawnSync(["git", "-C", dir, "add", "-A"]);
  return dir;
}

function run(dir: string, ...args: string[]) {
  return Bun.spawnSync([script, ...args], { env: { ...process.env, LAZULI_ROOT: dir } });
}

test("bumps every file to one version", () => {
  const dir = sandbox();
  expect(run(dir, "2.0.0").exitCode).toBe(0);
  expect(readFileSync(join(dir, "Cargo.toml"), "utf8")).toContain('version = "2.0.0"');
  expect(readFileSync(join(dir, "package.json"), "utf8")).toContain('"version": "2.0.0"');
  expect(readFileSync(join(dir, "tauri.conf.json"), "utf8")).toContain('"version": "2.0.0"');
});

test("moves the workspace members in Cargo.lock and leaves other crates alone", () => {
  const dir = sandbox();
  expect(run(dir, "2.0.0").exitCode).toBe(0);
  const lock = readFileSync(join(dir, "Cargo.lock"), "utf8");
  expect(lock).toContain('name = "lazuli-core"\nversion = "2.0.0"');
  expect(lock).toContain('name = "serde"\nversion = "1.0.0"');
  expect(lock).toContain('name = "lazuli-registry-lookalike"\nversion = "1.0.0"');
});

test("a disagreeing fixture makes it exit non-zero and writes nothing", () => {
  const dir = sandbox();
  writeFileSync(join(dir, "package.json"), '{\n  "version": "9.9.9"\n}\n');
  expect(run(dir, "2.0.0").exitCode).not.toBe(0);
  expect(readFileSync(join(dir, "Cargo.toml"), "utf8")).toContain('version = "1.2.3"');
});

test("the real repo agrees with itself", () => {
  expect(Bun.spawnSync([script, "--check"]).exitCode).toBe(0);
});
