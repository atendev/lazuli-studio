import { expect, test } from "vitest";
import { applyPrefs, BASE_EDITOR_SIZE_PX } from "./prefs";

function freshRoot() {
  return document.createElement("html");
}

test("System removes the theme attribute so the OS decides", () => {
  const root = freshRoot();
  root.setAttribute("data-theme", "dark");
  applyPrefs({ theme: "system", zoom: null }, root);
  expect(root.hasAttribute("data-theme")).toBe(false);
});

test("Light and Dark set the attribute", () => {
  const root = freshRoot();
  applyPrefs({ theme: "light", zoom: null }, root);
  expect(root.getAttribute("data-theme")).toBe("light");
  applyPrefs({ theme: "dark", zoom: null }, root);
  expect(root.getAttribute("data-theme")).toBe("dark");
});

test("zoom scales only the editor size variable", () => {
  const root = freshRoot();
  applyPrefs({ theme: "light", zoom: 1.5 }, root);
  expect(root.style.getPropertyValue("--lz-ms-size")).toBe(`${BASE_EDITOR_SIZE_PX * 1.5}px`);
  expect(root.style.length).toBe(1);
  applyPrefs({ theme: "light", zoom: null }, root);
  expect(root.style.getPropertyValue("--lz-ms-size")).toBe(`${BASE_EDITOR_SIZE_PX}px`);
});
