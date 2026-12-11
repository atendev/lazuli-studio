import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const script = resolve(import.meta.dir, "check-release-tag");

function sandbox(version = "1.2.3"): string {
  const dir = mkdtempSync(join(tmpdir(), "tag-"));
  Bun.spawnSync(["git", "init", "-q", "-b", "main", dir]);
  writeFileSync(join(dir, "Cargo.toml"), `[workspace.package]\nversion = "${version}"\n`);
  writeFileSync(join(dir, "package.json"), `{\n  "name": "x",\n  "version": "${version}"\n}\n`);
  writeFileSync(join(dir, "tauri.conf.json"), `{\n  "version": "${version}"\n}\n`);
  Bun.spawnSync(["git", "-C", dir, "add", "-A"]);
  return dir;
}

function run(dir: string, tag: string) {
  return Bun.spawnSync([script, tag], { env: { ...process.env, LAZULI_ROOT: dir } });
}

test("passes when the tag and the version agree", () => {
  expect(run(sandbox("0.1.0-alpha.1"), "v0.1.0-alpha.1").exitCode).toBe(0);
  expect(run(sandbox("1.2.3"), "v1.2.3").exitCode).toBe(0);
});

test("fails when the tag and the version disagree", () => {
  const result = run(sandbox("1.2.3"), "v1.2.4");
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain("does not match");
});

test("a pre-release tag does not match a plain version", () => {
  expect(run(sandbox("0.1.0"), "v0.1.0-alpha.1").exitCode).toBe(1);
});

test("fails when the versioned files disagree with each other", () => {
  const dir = sandbox("1.2.3");
  writeFileSync(join(dir, "package.json"), '{\n  "version": "9.9.9"\n}\n');
  expect(run(dir, "v1.2.3").exitCode).toBe(1);
});

test("rejects a name that is not a release tag", () => {
  const dir = sandbox("1.2.3");
  expect(run(dir, "1.2.3").exitCode).toBe(2);
  expect(run(dir, "v1.2").exitCode).toBe(2);
  expect(run(dir, "").exitCode).toBe(2);
});
