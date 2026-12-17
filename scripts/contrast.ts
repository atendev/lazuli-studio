// Checks the light and dark token pairs in design-system/tokens.css against WCAG contrast.
// Text pairs need 4.5:1. Borders that mark a control and the focus ring are non-text
// and need 3:1. Hairline dividers (border-subtle, border-default) are decoration, so they
// are not checked. Pairs that use a translucent colour are not checked either.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export type Rgb = [number, number, number];
export type Pair = { fg: string; bg: string; min: number; use: string; over?: string };
export type Result = Pair & { theme: string; ratio: number; pass: boolean };

const TEXT = 4.5;
const NON_TEXT = 3;
// WCAG 1.4.3 exempts inactive controls, so a disabled label has no 4.5:1 duty. This floor keeps
// it readable on every surface a button sits on.
const DISABLED_FLOOR = 4.3;
const SURFACES = ["bg-canvas", "bg-sidebar", "bg-page", "bg-raised"];

export const PAIRS: Pair[] = [
  ...["text-primary", "text-secondary", "text-tertiary", "text-link", "accent-text"].flatMap((fg) =>
    SURFACES.map((bg) => ({ fg, bg, min: TEXT, use: "text" })),
  ),
  { fg: "text-primary", bg: "bg-selected", min: TEXT, use: "text" },
  { fg: "accent-text", bg: "bg-selected", min: TEXT, use: "text" },
  { fg: "accent-text", bg: "accent-subtle", min: TEXT, use: "text" },
  { fg: "text-on-accent", bg: "accent", min: TEXT, use: "text" },
  { fg: "text-on-accent", bg: "accent-hover", min: TEXT, use: "text" },
  { fg: "text-on-accent", bg: "bg-selected-strong", min: TEXT, use: "text" },
  { fg: "text-on-danger", bg: "danger", min: TEXT, use: "text" },
  { fg: "danger-hover", bg: "bg-page", min: TEXT, use: "text" },
  { fg: "danger-hover", bg: "bg-raised", min: TEXT, use: "text" },
  ...["bg-raised", "bg-canvas", "bg-sidebar"].map((over) => ({
    fg: "text-disabled",
    bg: "bg-hover", // --lz-bg-disabled is bg-hover
    over,
    min: DISABLED_FLOOR,
    use: "disabled label",
  })),
  ...["danger", "warning", "success"].flatMap((name) => [
    { fg: name, bg: "bg-page", min: TEXT, use: "text" },
    { fg: name, bg: `${name}-subtle`, min: TEXT, use: "text" },
  ]),
  { fg: "border-strong", bg: "bg-page", min: NON_TEXT, use: "control border" },
  { fg: "border-strong", bg: "bg-canvas", min: NON_TEXT, use: "control border" },
  { fg: "focus-ring", bg: "bg-page", min: NON_TEXT, use: "focus ring" },
  { fg: "focus-ring", bg: "bg-canvas", min: NON_TEXT, use: "focus ring" },
  { fg: "focus-ring", bg: "bg-sidebar", min: NON_TEXT, use: "focus ring" },
  { fg: "accent", bg: "bg-page", min: NON_TEXT, use: "accent control" },
];

/** The text between the `{` that follows `header` and its matching `}`. */
function blockAfter(css: string, header: RegExp): string {
  const match = header.exec(css);
  if (!match) throw new Error(`tokens.css has no block matching ${header}`);
  let depth = 0;
  for (let i = match.index + match[0].length - 1; i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(match.index + match[0].length, i);
  }
  throw new Error(`tokens.css block ${header} is not closed`);
}

function declarations(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/--lz-([\w-]+)\s*:\s*([^;]+);/g)) {
    out.set(m[1] as string, (m[2] as string).trim());
  }
  return out;
}

export type Themes = { light: Map<string, string>; dark: Map<string, string> };

/** The primitives plus each theme's semantic tokens, so `var(--lz-x)` can be followed. */
export function parseThemes(css: string): Themes {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const primitives = declarations(blockAfter(text, /^:root\s*\{/m));
  const light = declarations(blockAfter(text, /^:root,\s*:root\[data-theme="light"\]\s*\{/m));
  const dark = declarations(blockAfter(text, /^:root\[data-theme="dark"\]\s*\{/m));
  return {
    light: new Map([...primitives, ...light]),
    dark: new Map([...primitives, ...dark]),
  };
}

/** The dark values the OS-preference media query sets. They must match the explicit dark block. */
export function parseMediaDark(css: string): Map<string, string> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const media = blockAfter(text, /@media \(prefers-color-scheme: dark\)\s*\{/);
  return declarations(media);
}

function resolveValue(tokens: Map<string, string>, name: string, seen = new Set<string>()): string {
  if (seen.has(name)) throw new Error(`token ${name} refers to itself`);
  const value = tokens.get(name);
  if (value === undefined) throw new Error(`token --lz-${name} is not defined`);
  const ref = /^var\(--lz-([\w-]+)\)$/.exec(value);
  return ref ? resolveValue(tokens, ref[1] as string, new Set(seen).add(name)) : value;
}

/** A `rgba(r, g, b, a)` colour laid over an opaque backdrop, as RGB. */
function overBackdrop(value: string, backdrop: Rgb): Rgb | null {
  const m = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\s*\)$/.exec(value);
  if (!m) return null;
  const a = Number(m[4]);
  return [1, 2, 3].map((i, k) => Math.round(Number(m[i]) * a + backdrop[k] * (1 - a))) as Rgb;
}

/** A hex colour as RGB, or null when it is translucent or not a hex colour. */
export function parseOpaque(value: string): Rgb | null {
  const m = /^#([0-9a-f]{6})$/i.exec(value);
  if (!m) return null;
  const n = Number.parseInt(m[1] as string, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** The WCAG contrast ratio of two colours, from 1 to 21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Every pair in `pairs`, in each theme. A token that cannot be resolved throws. */
export function checkTokens(css: string, pairs: Pair[] = PAIRS): Result[] {
  const themes = parseThemes(css);
  const results: Result[] = [];
  for (const [theme, tokens] of Object.entries(themes)) {
    for (const pair of pairs) {
      const fg = parseOpaque(resolveValue(tokens, pair.fg));
      const backdrop = pair.over ? parseOpaque(resolveValue(tokens, pair.over)) : null;
      const bgValue = resolveValue(tokens, pair.bg);
      const bg = backdrop ? overBackdrop(bgValue, backdrop) : parseOpaque(bgValue);
      if (!fg || !bg)
        throw new Error(`${theme}: ${pair.fg} on ${pair.bg} is not an opaque hex colour`);
      const ratio = contrastRatio(fg, bg);
      results.push({ ...pair, theme, ratio, pass: ratio >= pair.min });
    }
  }
  return results;
}

/** Names whose value differs between the explicit dark block and the media query. */
export function driftBetweenDarkBlocks(css: string): string[] {
  const explicit = declarations(
    blockAfter(css.replace(/\/\*[\s\S]*?\*\//g, ""), /^:root\[data-theme="dark"\]\s*\{/m),
  );
  const media = parseMediaDark(css);
  const names = new Set([...explicit.keys(), ...media.keys()]);
  return [...names].filter((n) => explicit.get(n) !== media.get(n)).sort();
}

if (import.meta.main) {
  const path = resolve(import.meta.dir, "../design-system/tokens.css");
  const css = readFileSync(path, "utf8");
  const results = checkTokens(css);
  const failures = results.filter((r) => !r.pass);
  for (const r of failures) {
    console.error(
      `FAIL ${r.theme}: --lz-${r.fg} on --lz-${r.bg} is ${r.ratio.toFixed(2)}:1, needs ${r.min}:1 (${r.use})`,
    );
  }
  const drift = driftBetweenDarkBlocks(css);
  if (drift.length > 0) {
    console.error(
      `FAIL the dark media query and the dark attribute block differ on: ${drift.join(", ")}`,
    );
  }
  if (failures.length > 0 || drift.length > 0) process.exit(1);
  console.log(`contrast ok: ${results.length} pairs in light and dark`);
}
