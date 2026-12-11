// Writes the long chapter the release checklist scrolls: `bun run scripts/make-chapter.ts <file.md> [words]`.
// It reuses the smoke suite's generator, so the manual check and the CI check read the same text.
// The file belongs in a scratch Project. Never commit its output.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { chapter } from "../apps/desktop/tests/smoke/chapter";

const [target, words] = process.argv.slice(2);
if (!target) {
  console.error("usage: bun run scripts/make-chapter.ts <file.md> [words]");
  process.exit(2);
}
const count = words ? Number(words) : 10_000;
if (!Number.isInteger(count) || count < 1) {
  console.error(`words must be a whole number, got ${words}`);
  process.exit(2);
}
const file = resolve(target);
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, chapter(count));
console.log(`wrote ${count} words to ${file}`);
