import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import * as fake from "./test-support/fakeBindings";

vi.mock("./native", () => ({ chooseFolder: (title: string) => fake.chooseFolder(title) }));

import { NewProjectDialog } from "./NewProjectDialog";

function setup(onCreate = vi.fn().mockResolvedValue(undefined)) {
  fake.resetFakes();
  render(
    <NewProjectDialog parentDir="/home/aten/Writing" onCreate={onCreate} onCancel={() => {}} />,
  );
  return onCreate;
}

test("Create is disabled until there is a name", async () => {
  setup();
  await expect.element(page.getByRole("button", { name: "Create" })).toBeDisabled();
});

test("a blocked name shows the hint and keeps Create disabled", async () => {
  setup();
  await page.getByRole("textbox", { name: "Name" }).fill("Part 1: Draft");
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("A name can't contain : so choose another.");
  await expect.element(page.getByRole("button", { name: "Create" })).toBeDisabled();
});

test("a good name enables Create, previews the folder and creates", async () => {
  const onCreate = setup();
  await page.getByRole("textbox", { name: "Name" }).fill("My Novel");
  await expect.element(page.getByRole("button", { name: "Create" })).toBeEnabled();
  await expect.element(page.getByText("/home/aten/Writing/My Novel")).toBeVisible();
  await page.getByRole("button", { name: "Create" }).click();
  expect(onCreate).toHaveBeenCalledWith("/home/aten/Writing", "My Novel");
});

test("a name that is already taken shows the core's answer", async () => {
  setup(vi.fn().mockRejectedValue({ kind: "NameTaken" }));
  await page.getByRole("textbox", { name: "Name" }).fill("My Novel");
  await page.getByRole("button", { name: "Create" }).click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("A folder named My Novel already exists here so choose another name.");
});

test("Choose… changes the location", async () => {
  setup();
  fake.chooseFolder.mockResolvedValue("/other/place");
  await page.getByRole("button", { name: "Choose…" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Book");
  await expect.element(page.getByText("/other/place/Book")).toBeVisible();
  await userEvent.keyboard("{Escape}");
});
