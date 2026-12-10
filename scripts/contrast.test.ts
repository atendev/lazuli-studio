import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  checkTokens,
  contrastRatio,
  driftBetweenDarkBlocks,
  PAIRS,
  parseOpaque,
  parseThemes,
} from "./contrast";

const tokensCss = readFileSync(resolve(import.meta.dir, "../design-system/tokens.css"), "utf8");

test("black on white is 21:1 and a colour on itself is 1:1", () => {
  expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
  expect(contrastRatio([10, 20, 30], [10, 20, 30])).toBeCloseTo(1, 5);
});

test("parseOpaque reads hex and refuses translucent colours", () => {
  expect(parseOpaque("#1b1d22")).toEqual([27, 29, 34]);
  expect(parseOpaque("rgba(0, 0, 0, 0.5)")).toBeNull();
});

test("the tokens file has light and dark values that follow var() chains", () => {
  const { light, dark } = parseThemes(tokensCss);
  expect(light.get("bg-page")).toBe("var(--lz-gray-0)");
  expect(dark.get("bg-page")).toBe("var(--lz-gray-850)");
  expect(light.get("gray-0")).toBe("#ffffff");
});

test("every pair in the real tokens passes in both themes", () => {
  const results = checkTokens(tokensCss);
  expect(results.length).toBe(PAIRS.length * 2);
  expect(new Set(results.map((r) => r.theme))).toEqual(new Set(["light", "dark"]));
  const failures = results
    .filter((r) => !r.pass)
    .map((r) => `${r.theme} ${r.fg}/${r.bg} ${r.ratio.toFixed(2)}`);
  expect(failures).toEqual([]);
});

test("a low-contrast text token fails below 4.5:1", () => {
  const weak = tokensCss.replace(
    "--lz-text-tertiary: var(--lz-gray-500);",
    "--lz-text-tertiary: #b0b4bc;",
  );
  expect(weak).not.toBe(tokensCss);
  const failed = checkTokens(weak).filter((r) => !r.pass);
  expect(failed.length).toBeGreaterThan(0);
  expect(failed.every((r) => r.fg === "text-tertiary" && r.theme === "light")).toBe(true);
});

test("a weak focus ring fails the 3:1 non-text bar", () => {
  const weak = tokensCss.replaceAll(
    "--lz-focus-ring: var(--lz-blue-400);",
    "--lz-focus-ring: #3a4a6a;",
  );
  const failed = checkTokens(weak).filter((r) => !r.pass);
  expect(failed.some((r) => r.fg === "focus-ring" && r.theme === "dark")).toBe(true);
});

test("an undefined token is an error, not a pass", () => {
  expect(() =>
    checkTokens(tokensCss, [{ fg: "no-such-token", bg: "bg-page", min: 4.5, use: "text" }]),
  ).toThrow("--lz-no-such-token");
});

test("the dark media query and the dark attribute block agree", () => {
  expect(driftBetweenDarkBlocks(tokensCss)).toEqual([]);
  const drifted = tokensCss.replace("--lz-bg-raised: #23262c;", "--lz-bg-raised: #23262d;");
  expect(driftBetweenDarkBlocks(drifted)).toEqual(["bg-raised"]);
});
