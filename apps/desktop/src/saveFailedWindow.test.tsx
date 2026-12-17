import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { BinderDto } from "./bindings";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});
vi.mock("./native", async () => {
  const m = await import("./test-support/fakeBindings");
  return {
    chooseFolder: (title: string) => m.chooseFolder(title),
    chooseSavePath: (title: string, name: string) => m.chooseSavePath(title, name),
  };
});

import { ProjectWindow } from "./ProjectWindow";

const tree: BinderDto = {
  manuscript: [{ id: "a", name: "Chapter 3.md" }],
  research: [],
  trash: [],
  missing: [],
};
const dialog = () => page.getByRole("dialog", { name: "Save failed" });
const button = (name: string) => page.getByRole("button", { name });
const editor = () => page.getByRole("textbox", { name: "Document text" });

/** Opens Chapter 3, types and leaves the next save failing. */
async function openAndType() {
  await render(<ProjectWindow view={{ ...fake.aProject(), tree }} binderHidden={false} />);
  await page.getByRole("treeitem", { name: "Chapter 3", exact: true }).click();
  await expect.element(editor()).toBeVisible();
  await userEvent.click(editor());
  await userEvent.keyboard("!");
}

beforeEach(() => {
  fake.resetFakes();
  fake.commands.documentOpen.mockResolvedValue({ text: "alpha", hash: "h0" });
  fake.commands.documentSave.mockRejectedValue({ kind: "Io" });
});

test("a close whose flush fails answers not ok and shows Save failed with Close anyway", async () => {
  await openAndType();
  await fake.emit("flush-request", { token: 5 });
  await vi.waitFor(() => expect(fake.commands.flushDone).toHaveBeenCalledWith(5, false));
  await expect.element(dialog()).toBeVisible();
  await expect.element(button("Close anyway")).toBeVisible();
  expect(fake.commands.projectClose).not.toHaveBeenCalled();
});

test("Close anyway sends snapshot_write CloseAnyway, then closes the window", async () => {
  await openAndType();
  await fake.emit("flush-request", { token: 5 });
  await button("Close anyway").click();
  await vi.waitFor(() => expect(fake.commands.projectClose).toHaveBeenCalledTimes(1));
  expect(fake.commands.snapshotWrite).toHaveBeenCalledWith("a", "alpha!", "CloseAnyway");
  expect(fake.commands.snapshotWrite.mock.invocationCallOrder[0]).toBeLessThan(
    fake.commands.projectClose.mock.invocationCallOrder[0] ?? 0,
  );
});

test("when the snapshot fails too the window stays open and Close anyway goes", async () => {
  fake.commands.snapshotWrite.mockRejectedValue({ kind: "Io" });
  await openAndType();
  await fake.emit("flush-request", { token: 5 });
  await button("Close anyway").click();
  await expect.element(button("Close anyway")).not.toBeInTheDocument();
  await expect.element(button("Retry")).toBeVisible();
  expect(fake.commands.projectClose).not.toHaveBeenCalled();
  expect(editor()).toHaveTextContent("alpha!");
});

test("a flush that gets no answer in time shows the dialog with Close anyway", async () => {
  await openAndType();
  await fake.emit("flush-timed-out", null);
  await expect.element(dialog()).toBeVisible();
  await expect.element(button("Close anyway")).toBeVisible();
});

test("Save a copy… in the window calls save_copy with the picked path", async () => {
  fake.chooseSavePath.mockResolvedValue("/home/me/Chapter 3.md");
  await openAndType();
  await fake.emit("flush-request", { token: 5 });
  await button("Save a copy…").click();
  await vi.waitFor(() =>
    expect(fake.commands.saveCopy).toHaveBeenCalledWith("alpha!", "/home/me/Chapter 3.md"),
  );
  expect(fake.chooseSavePath).toHaveBeenCalledWith("Save a copy", "Chapter 3.md");
  await button("Show in folder").click();
  await vi.waitFor(() => expect(fake.commands.revealSavedCopy).toHaveBeenCalledTimes(1));
});
