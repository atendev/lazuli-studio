import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(import.meta.dir, "../apps/desktop/tests/e2e");
const manifest = JSON.parse(readFileSync(resolve(dir, "flows.json"), "utf8")) as {
  flows: { flow: string; spec: string; test: string }[];
};

// The ticket's list of v0.1.0 flows. A flow missing from flows.json fails here.
const required = [
  "New project",
  "Open project",
  "Binder add, rename, reorder, trash",
  "Put back",
  "Empty Trash",
  "Edit and save",
  "Switch Documents",
  "Find and replace",
  "Conflict dialog",
  "Save failed dialog",
  "Focus mode",
  "Theme",
  "Zoom",
];

test("every v0.1.0 flow has a mocked Playwright spec", () => {
  const names = manifest.flows.map((f) => f.flow);
  for (const flow of required) expect(names).toContain(flow);
});

test("each named test exists in its spec file", () => {
  for (const { flow, spec, test: title } of manifest.flows) {
    const source = readFileSync(resolve(dir, spec), "utf8");
    // A title counts only where a string starts with it, so a comment cannot satisfy the check.
    const found = source.includes(`"${title}`) || source.includes(`\`${title}`);
    expect(found, `${flow}: "${title}" is not a test title in ${spec}`).toBe(true);
  }
});
