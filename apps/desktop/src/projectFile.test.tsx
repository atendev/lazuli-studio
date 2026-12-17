import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ setTitle: () => Promise.resolve() }),
}));
vi.mock("./native", () => ({ chooseFolder: (title: string) => fake.chooseFolder(title) }));

import { useState } from "react";
import { App } from "./App";
import type { ProjectViewDto } from "./bindings";
import { useProjectFileEvents } from "./projectFile";

beforeEach(() => {
  fake.resetFakes();
  document.documentElement.removeAttribute("data-theme");
});

/** Shows the lists the hook keeps, since the shell has no label or status UI yet. */
function Lists({ start }: { start: ProjectViewDto }) {
  const [view, setView] = useState<ProjectViewDto | null>(start);
  useProjectFileEvents(setView);
  return (
    <p data-testid="lists">
      {view?.labels.map((l) => `${l.name}:${l.color ?? "-"}`).join(",")}|
      {view?.statuses.map((s) => s.name).join(",")}
    </p>
  );
}

test("project_changed replaces the label and status lists", async () => {
  const start = { ...fake.aProject(), labels: [{ name: "Old", color: null }], statuses: [] };
  render(<Lists start={start} />);
  await expect.element(page.getByTestId("lists")).toHaveTextContent("Old:-|");
  await vi.waitFor(() => expect(fake.listenerCount("project-changed")).toBe(1));
  await fake.emit("project-changed", {
    labels: [
      { name: "Scene", color: "blue" },
      { name: "Plot", color: null },
    ],
    statuses: [{ name: "Draft" }, { name: "Final" }],
  });
  await expect
    .element(page.getByTestId("lists"))
    .toHaveTextContent("Scene:blue,Plot:-|Draft,Final");
});

test("project_changed leaves the rest of the Project view alone", async () => {
  fake.commands.windowProject.mockResolvedValue(fake.aProject("My Novel"));
  render(<App />);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await vi.waitFor(() => expect(fake.listenerCount("project-changed")).toBe(1));
  await fake.emit("project-changed", { labels: [], statuses: [{ name: "Draft" }] });
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  expect(document.title).toBe("My Novel");
});

test("project_file_invalid with a newer format shows the changed-file notice", async () => {
  fake.commands.windowProject.mockResolvedValue(fake.aProject());
  render(<App />);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await vi.waitFor(() => expect(fake.listenerCount("project-file-invalid")).toBe(1));
  await fake.emit("project-file-invalid", { error: { kind: "FormatTooNew" } });
  await expect
    .element(page.getByRole("dialog", { name: "This project’s settings are from a newer Lazuli" }))
    .toBeVisible();
  await page.getByRole("button", { name: "OK" }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});

test("project_file_invalid with a damaged file says it can't be read", async () => {
  fake.commands.windowProject.mockResolvedValue(fake.aProject());
  render(<App />);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await vi.waitFor(() => expect(fake.listenerCount("project-file-invalid")).toBe(1));
  await fake.emit("project-file-invalid", { error: { kind: "Damaged" } });
  await expect
    .element(page.getByRole("dialog", { name: "This project’s settings file changed" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});
