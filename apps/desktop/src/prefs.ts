import type { PrefsDto } from "./bindings";

/** The editor text size at zoom 1. The tokens file holds the same default. */
export const BASE_EDITOR_SIZE_PX = 18;

/** Puts the theme and zoom on the page. System removes the attribute so the OS preference decides. */
export function applyPrefs(prefs: PrefsDto, root: HTMLElement = document.documentElement) {
  if (prefs.theme === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", prefs.theme);
  }
  const zoom = prefs.zoom ?? 1;
  root.style.setProperty("--lz-ms-size", `${BASE_EDITOR_SIZE_PX * zoom}px`);
}
