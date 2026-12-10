import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { CoreErrorDto } from "./bindings";
import { ActionFailedDialog, OpenFailedDialog } from "./OpenFailedDialog";

const cases: [CoreErrorDto, string, string][] = [
  [{ kind: "NotAProject" }, "This folder isn’t a Lazuli project", "It has no .lazuli folder"],
  [{ kind: "Damaged" }, "Lazuli can’t read this project", "Your Documents are untouched"],
  [{ kind: "FormatTooNew" }, "This project needs a newer Lazuli", "Update Lazuli to open it"],
];

test.each(cases)("%j shows its own wording", async (error, title, body) => {
  render(<OpenFailedDialog failure={{ path: "/tmp/plain", error }} onClose={() => {}} />);
  await expect.element(page.getByRole("dialog", { name: title })).toBeVisible();
  await expect.element(page.getByText(body, { exact: false })).toBeVisible();
  await expect.element(page.getByText("/tmp/plain")).toBeVisible();
});

test("the three kinds never share a title", () => {
  expect(new Set(cases.map(([, title]) => title)).size).toBe(3);
});

test("OK closes the dialog", async () => {
  let closed = 0;
  render(
    <OpenFailedDialog
      failure={{ path: "/tmp/plain", error: { kind: "NotAProject" } }}
      onClose={() => closed++}
    />,
  );
  await page.getByRole("button", { name: "OK" }).click();
  expect(closed).toBe(1);
});

test("a failed menu action shows one message and OK", async () => {
  render(<ActionFailedDialog error={{ kind: "Io", message: "disk full" }} onClose={() => {}} />);
  await expect.element(page.getByRole("dialog", { name: "That didn’t work" })).toBeVisible();
  await expect.element(page.getByText("disk full", { exact: false })).toBeVisible();
});
