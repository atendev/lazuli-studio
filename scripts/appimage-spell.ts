// Puts spellcheck into the AppImage (ticket 052). linuxdeploy bundles libenchant but not its hunspell
// provider, so no word is ever underlined.
//   bun scripts/appimage-spell.ts stage              copies the host files the bundle needs
//   bun scripts/appimage-spell.ts check <AppImage>   fails when a built AppImage lacks them
// `stage` runs as Tauri's beforeBundleCommand; `bundle.linux.appimage.files` in tauri.conf.json
// picks the staged files up.
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const ENCHANT = "libenchant-2.so.2";
const HUNSPELL = "libhunspell-1.7.so.0";
const PROVIDER = "enchant_hunspell.so";
const STAGE = resolve(import.meta.dir, "../apps/desktop/src-tauri/appimage-spell");

// Debian and Ubuntu build libenchant without relocation, so it reads providers from this absolute
// host path and never from the bundle.
const HOST_PROVIDER_DIR = /\/usr\/lib\/[a-z0-9_]+-linux-gnu[a-z0-9]*\/enchant-2\0/g;

// AppRun starts the app in $APPDIR/usr, so "././" stands for "/usr", the same rewrite Tauri applies
// to WebKit.
const BUNDLED_PROVIDER_DIR = "././/lib/enchant-2";

/**
 * Points a non-relocatable libenchant at the bundled providers, keeping the file's length. A
 * relocatable build (Arch) carries no such path, finds them by itself and comes back unchanged.
 */
export function relocateProviders(library: Buffer): Buffer {
  const patched = library
    .toString("latin1")
    .replace(HOST_PROVIDER_DIR, (found) => BUNDLED_PROVIDER_DIR.padEnd(found.length, "\0"));
  return Buffer.from(patched, "latin1");
}

/** What an unpacked AppDir still lacks for spellcheck. Empty when it is complete. */
export function missingSpellcheck(appDir: string): string[] {
  const lib = join(appDir, "usr/lib");
  const problems = [join("enchant-2", PROVIDER), HUNSPELL, ENCHANT]
    .filter((name) => !existsSync(join(lib, name)))
    .map((name) => `usr/lib/${name} is missing`);
  const enchant = join(lib, ENCHANT);
  if (existsSync(enchant) && readFileSync(enchant, "latin1").search(HOST_PROVIDER_DIR) >= 0) {
    problems.push(`usr/lib/${ENCHANT} still reads providers from the host`);
  }
  return problems;
}

function hostLibrary(name: string): string {
  const listing = spawnSync("ldconfig", ["-p"], { encoding: "utf8" }).stdout ?? "";
  const line = listing.split("\n").find((l) => l.trim().startsWith(`${name} `) && /x86-64/.test(l));
  const path = line?.split("=> ")[1]?.trim();
  if (!path) throw new Error(`appimage-spell: ${name} is not installed on this machine`);
  return path;
}

function stage(): void {
  const enchant = hostLibrary(ENCHANT);
  const provider = join(dirname(enchant), "enchant-2", PROVIDER);
  if (!existsSync(provider)) throw new Error(`appimage-spell: no provider at ${provider}`);
  mkdirSync(STAGE, { recursive: true });
  writeFileSync(join(STAGE, ENCHANT), relocateProviders(readFileSync(enchant)), { mode: 0o755 });
  copyFileSync(hostLibrary(HUNSPELL), join(STAGE, HUNSPELL));
  copyFileSync(provider, join(STAGE, PROVIDER));
}

function check(image: string): number {
  const scratch = mkdtempSync(join(tmpdir(), "lazuli-appimage-"));
  try {
    const run = spawnSync(resolve(image), ["--appimage-extract"], {
      cwd: scratch,
      stdio: "ignore",
    });
    if (run.status !== 0) {
      console.error(`appimage-spell: could not unpack ${image}`);
      return 1;
    }
    const problems = missingSpellcheck(join(scratch, "squashfs-root"));
    for (const problem of problems) console.error(`appimage-spell: ${problem}`);
    if (problems.length === 0) console.log(`appimage-spell: ${image} can check spelling`);
    return problems.length === 0 ? 0 : 1;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const [command, image] = process.argv.slice(2);
  if (command === "stage") {
    if (process.platform === "linux") stage();
  } else if (command === "check" && image) {
    process.exit(check(image));
  } else {
    console.error("usage: bun scripts/appimage-spell.ts stage | check <AppImage>");
    process.exit(2);
  }
}
