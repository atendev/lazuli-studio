import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

const reducedMotion: BrowserCommand<[on: boolean]> = ({ page }, on) =>
  page.emulateMedia({ reducedMotion: on ? "reduce" : "no-preference" });

// WebKit is the gate. LAZULI_BROWSER=chromium is for machines where Playwright WebKit cannot run.
const browser = process.env.LAZULI_BROWSER === "chromium" ? "chromium" : "webkit";

export default defineConfig({
  plugins: [react()],
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      commands: { reducedMotion },
      instances: [{ browser: browser }],
    },
  },
});
