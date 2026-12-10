import { defineConfig, devices } from "@playwright/test";

// WebKit is the gate. LAZULI_BROWSER=chromium is for machines where Playwright WebKit cannot run.
const browser = process.env.LAZULI_BROWSER === "chromium" ? "chromium" : "webkit";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:1420" },
  projects: [
    {
      name: browser,
      use: { ...(browser === "webkit" ? devices["Desktop Safari"] : devices["Desktop Chrome"]) },
    },
  ],
  webServer: {
    command: "bun run dev",
    url: "http://127.0.0.1:1420",
    reuseExistingServer: !process.env.CI,
  },
});
