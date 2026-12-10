import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock("./bindings", () => ({
  commands: { appVersion: () => Promise.resolve("9.9.9") },
}));

import { App } from "./App";

test("shows the version the core reports", async () => {
  render(<App />);
  await expect.element(page.getByRole("heading", { name: "Lazuli" })).toBeVisible();
  await expect.element(page.getByTestId("version")).toHaveTextContent("Version 9.9.9");
});
