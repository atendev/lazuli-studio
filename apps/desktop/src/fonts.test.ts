import { describe, expect, it } from "vitest";
import "../../../design-system/tokens.css";
import { preloadLatinFonts } from "./fonts";

const faces = [
  { token: "--lz-font-ui", family: "Inter Variable", style: "normal" },
  { token: "--lz-font-manuscript", family: "Literata Variable", style: "normal" },
  { token: "--lz-font-manuscript", family: "Literata Variable", style: "italic" },
  { token: "--lz-font-mono", family: "JetBrains Mono Variable", style: "normal" },
];

describe("bundled fonts", () => {
  it.each(faces)("$family $style is registered and loads", async ({ token, family, style }) => {
    const stack = getComputedStyle(document.documentElement).getPropertyValue(token);
    expect(stack.trim().startsWith(`"${family}"`)).toBe(true);
    const loaded = await document.fonts.load(`${style} 16px "${family}"`, "Aa");
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.every((face) => face.status === "loaded")).toBe(true);
  });

  it("preloads the three Latin uprights", () => {
    preloadLatinFonts();
    const links = [
      ...document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="font"]'),
    ];
    expect(links).toHaveLength(3);
    expect(links.every((link) => /latin-(wght|opsz)-normal.*\.woff2/.test(link.href))).toBe(true);
    for (const link of links) link.remove();
  });

  it.each(["light", "dark"])(
    "resolves the three stacks to bundled faces in the %s theme",
    async (theme) => {
      document.documentElement.dataset.theme = theme;
      for (const token of ["--lz-font-ui", "--lz-font-manuscript", "--lz-font-mono"]) {
        const probe = document.createElement("span");
        probe.style.fontFamily = `var(${token})`;
        probe.textContent = "Aa";
        document.body.append(probe);
        const family =
          getComputedStyle(probe).fontFamily.split(",")[0]?.replace(/["']/g, "").trim() ?? "";
        expect(family).toMatch(/ Variable$/);
        expect((await document.fonts.load(`16px "${family}"`, "Aa")).length).toBeGreaterThan(0);
        probe.remove();
      }
      delete document.documentElement.dataset.theme;
    },
  );
});
