import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { missingSpellcheck, relocateProviders } from "./appimage-spell";

const root = mkdtempSync(join(tmpdir(), "lazuli-spell-test-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const ubuntu = Buffer.from("\x7fELF\0/usr/lib/x86_64-linux-gnu/enchant-2\0\xff", "latin1");
const arch = Buffer.from("\x7fELF\0/usr/lib/enchant-2\0\xff", "latin1");

const appDir = (name: string, files: Record<string, Buffer>): string => {
  const dir = join(root, name);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, "usr/lib", file)), { recursive: true });
    writeFileSync(join(dir, "usr/lib", file), content);
  }
  return dir;
};

const complete = (enchant: Buffer): Record<string, Buffer> => ({
  "libenchant-2.so.2": enchant,
  "libhunspell-1.7.so.0": Buffer.from("x"),
  "enchant-2/enchant_hunspell.so": Buffer.from("x"),
});

describe("relocateProviders", () => {
  it("points an Ubuntu libenchant at the bundle without changing its length", () => {
    const patched = relocateProviders(ubuntu);
    expect(patched.length).toBe(ubuntu.length);
    expect(patched.toString("latin1")).toContain("\0././/lib/enchant-2\0");
    expect(patched.toString("latin1")).not.toContain("x86_64-linux-gnu");
    expect(patched.at(-1)).toBe(0xff);
  });

  it("leaves a relocatable libenchant alone", () => {
    expect(relocateProviders(arch).equals(arch)).toBe(true);
  });
});

describe("missingSpellcheck", () => {
  it("passes a complete AppDir", () => {
    expect(missingSpellcheck(appDir("ok", complete(relocateProviders(ubuntu))))).toEqual([]);
  });

  it("names a missing provider", () => {
    const dir = appDir("bare", { "libenchant-2.so.2": arch });
    expect(missingSpellcheck(dir)).toEqual([
      "usr/lib/enchant-2/enchant_hunspell.so is missing",
      "usr/lib/libhunspell-1.7.so.0 is missing",
    ]);
  });

  it("rejects a libenchant that still reads the host's providers", () => {
    expect(missingSpellcheck(appDir("unpatched", complete(ubuntu)))).toEqual([
      "usr/lib/libenchant-2.so.2 still reads providers from the host",
    ]);
  });
});
