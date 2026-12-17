import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, type Mock, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import { EditorPane, SAVE_LABEL } from "./EditorPane";
import {
  type DocumentApi,
  EditorController,
  RETRY_AFTER_FAILURE_MS,
  SAVE_DELAY_MS,
} from "./editorController";
import { SaveFailedLayer } from "./SaveFailedDialog";
import type { FailureApi } from "./saveFailure";

const MOD = /Mac/i.test(navigator.platform) ? "Meta" : "Control";
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const DISK_FULL = { kind: "Io", message: "No space left on device (os error 28)" };

type MockApi = { [K in keyof DocumentApi]: Mock<DocumentApi[K]> };
type MockFailure = { [K in keyof FailureApi]: Mock<FailureApi[K]> };

function setup(text = "alpha") {
  const api: MockApi = {
    open: vi.fn<DocumentApi["open"]>(async () => ({ text, hash: "h0" })),
    save: vi.fn<DocumentApi["save"]>(async () => ({ result: "Saved", hash: "h1" })),
    close: vi.fn<DocumentApi["close"]>(async () => null),
    resolve: vi.fn<DocumentApi["resolve"]>(),
    recreate: vi.fn<DocumentApi["recreate"]>(),
    snapshot: vi.fn<DocumentApi["snapshot"]>(async () => null),
  };
  const failure: MockFailure = {
    chooseSavePath: vi.fn<FailureApi["chooseSavePath"]>(async () => "/home/me/Chapter 3.md"),
    saveCopy: vi.fn<FailureApi["saveCopy"]>(async () => null),
    revealCopy: vi.fn<FailureApi["revealCopy"]>(async () => null),
    closeWindow: vi.fn<FailureApi["closeWindow"]>(async () => null),
  };
  return { api, failure, controller: new EditorController(api, [], failure) };
}

function Window({ controller }: { controller: EditorController }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  return (
    <div>
      <EditorPane controller={controller} />
      <SaveFailedLayer controller={controller} name="Chapter 3.md" state={state} />
      <span role="status">{state.id ? SAVE_LABEL[state.saveState] : ""}</span>
    </div>
  );
}

const dialog = () => page.getByRole("dialog", { name: "Save failed" });
const button = (name: string) => page.getByRole("button", { name });

/** Opens `a`, makes the next save fail, types `!` and lets the save run. */
async function failing(api: MockApi, controller: EditorController) {
  api.save.mockRejectedValue(DISK_FULL);
  await render(<Window controller={controller} />);
  expect(await controller.show("a")).toEqual({ ok: true });
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}!`);
  await tick(SAVE_DELAY_MS);
  await expect.element(dialog()).toBeVisible();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

test("a failed save shows Not saved and the dialog once, with Retry focused", async () => {
  const { api, controller } = setup();
  await failing(api, controller);
  await expect.element(page.getByRole("status")).toHaveTextContent("Not saved");
  await expect.element(button("Retry")).toHaveFocus();
  expect(page.getByRole("dialog").elements().length).toBe(1);
  await expect.element(button("Close anyway")).not.toBeInTheDocument();
});

test("auto-save keeps retrying, and the dialog stays shut until a success and a new failure", async () => {
  const { api, controller } = setup();
  await failing(api, controller);
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog()).not.toBeInTheDocument();

  const sent = api.save.mock.calls.length;
  await tick(RETRY_AFTER_FAILURE_MS);
  await vi.waitFor(() => expect(api.save.mock.calls.length).toBeGreaterThan(sent));
  await expect.element(dialog()).not.toBeInTheDocument();
  await expect.element(page.getByRole("status")).toHaveTextContent("Not saved");

  api.save.mockResolvedValue({ result: "Saved", hash: "h2" });
  await tick(RETRY_AFTER_FAILURE_MS);
  await expect.element(page.getByRole("status")).toHaveTextContent("Saved");
  await expect.element(dialog()).not.toBeInTheDocument();

  api.save.mockRejectedValue(DISK_FULL);
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard("?");
  await tick(SAVE_DELAY_MS);
  await expect.element(dialog()).toBeVisible();
});

test("Keep editing shuts the dialog and the text stays", async () => {
  const { api, controller } = setup();
  await failing(api, controller);
  await button("Keep editing").click();
  await expect.element(dialog()).not.toBeInTheDocument();
  expect(controller.text()).toBe("alpha!");
});

test("Retry saves now and the dialog closes when it works", async () => {
  const { api, controller } = setup();
  await failing(api, controller);
  api.save.mockResolvedValue({ result: "Saved", hash: "h2" });
  const sent = api.save.mock.calls.length;
  await button("Retry").click();
  await expect.element(dialog()).not.toBeInTheDocument();
  expect(api.save.mock.calls.length).toBe(sent + 1);
  expect(api.save).toHaveBeenLastCalledWith("a", "h0", "alpha!");
  await expect.element(page.getByRole("status")).toHaveTextContent("Saved");
});

test("Retry that fails says so and leaves the dialog open without a second one", async () => {
  const { api, controller } = setup();
  await failing(api, controller);
  await button("Retry").click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("Still can’t save. Lazuli will keep trying.");
  expect(page.getByRole("dialog").elements().length).toBe(1);
});

test("Save a copy… writes the text to the chosen path and keeps the dialog", async () => {
  const { api, failure, controller } = setup();
  await failing(api, controller);
  await button("Save a copy…").click();
  await expect.element(page.getByText("/home/me/Chapter 3.md")).toBeVisible();
  await expect.element(page.getByText(/A copy is saved at/)).toBeVisible();
  expect(failure.chooseSavePath).toHaveBeenCalledWith("Chapter 3.md");
  expect(failure.saveCopy).toHaveBeenCalledWith("alpha!", "/home/me/Chapter 3.md");
  expect(page.getByRole("dialog").elements().length).toBe(1);
});

test("cancelling the file dialog writes nothing", async () => {
  const { api, failure, controller } = setup();
  await failing(api, controller);
  failure.chooseSavePath.mockResolvedValue(null);
  await button("Save a copy…").click();
  await vi.waitFor(() => expect(failure.chooseSavePath).toHaveBeenCalled());
  expect(failure.saveCopy).not.toHaveBeenCalled();
  await expect.element(button("Save a copy…")).toBeEnabled();
});

test("Show in folder reveals the copy and an opener failure shows an error", async () => {
  const { api, failure, controller } = setup();
  await failing(api, controller);
  expect(page.getByRole("button", { name: "Show in folder" }).elements().length).toBe(0);
  await button("Save a copy…").click();
  await button("Show in folder").click();
  expect(failure.revealCopy).toHaveBeenCalledTimes(1);
  failure.revealCopy.mockRejectedValue(new Error("no file manager"));
  await button("Show in folder").click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("Lazuli couldn’t open the folder. The copy is still saved.");
  await expect.element(page.getByText("no file manager")).toBeVisible();
});

test("a copy that cannot be written shows an error", async () => {
  const { api, failure, controller } = setup();
  await failing(api, controller);
  failure.saveCopy.mockRejectedValue(DISK_FULL);
  await button("Save a copy…").click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("Lazuli couldn’t write the copy. Pick another place.");
});

test("a stopped close adds Close anyway, which snapshots then closes the window", async () => {
  const { api, failure, controller } = setup();
  await failing(api, controller);
  controller.failure.closeStopped(false);
  await expect.element(button("Close anyway")).toBeVisible();
  await button("Close anyway").click();
  await vi.waitFor(() => expect(failure.closeWindow).toHaveBeenCalledTimes(1));
  expect(api.snapshot).toHaveBeenCalledWith("a", "alpha!", "CloseAnyway");
  expect(api.snapshot.mock.invocationCallOrder[0]).toBeLessThan(
    failure.closeWindow.mock.invocationCallOrder[0] ?? 0,
  );
});

test("a failed snapshot keeps the window open and drops Close anyway", async () => {
  const { api, failure, controller } = setup();
  await failing(api, controller);
  controller.failure.closeStopped(false);
  api.snapshot.mockRejectedValue(DISK_FULL);
  await button("Close anyway").click();
  await expect.element(page.getByText(/or keep a snapshot of it/)).toBeVisible();
  await expect.element(button("Close anyway")).not.toBeInTheDocument();
  await expect.element(button("Retry")).toBeVisible();
  await expect.element(button("Save a copy…")).toBeVisible();
  expect(failure.closeWindow).not.toHaveBeenCalled();
});

test("a close that stopped on a conflict, not a save failure, opens nothing", async () => {
  const { api, controller } = setup();
  await render(<Window controller={controller} />);
  expect(await controller.show("a")).toEqual({ ok: true });
  controller.failure.closeStopped(false);
  await expect.element(dialog()).not.toBeInTheDocument();
  expect(api.snapshot).not.toHaveBeenCalled();
});

test("a close that got no answer opens the dialog with Close anyway", async () => {
  const { controller } = setup();
  await render(<Window controller={controller} />);
  expect(await controller.show("a")).toEqual({ ok: true });
  controller.failure.closeStopped(true);
  await expect.element(dialog()).toBeVisible();
  await expect.element(button("Close anyway")).toBeVisible();
});

test("the raw reason sits under Details and Copy details copies it", async () => {
  const { api, controller } = setup();
  await failing(api, controller);
  const writeText = vi.fn(async () => {});
  vi.spyOn(navigator.clipboard, "writeText").mockImplementation(writeText);
  await expect.element(page.getByText("Details", { exact: true })).toBeVisible();
  await button("Copy details").click();
  expect(writeText).toHaveBeenCalledWith("No space left on device (os error 28)");
});

test("Escape and Keep editing work while a Retry is running, and focus stays in the dialog", async () => {
  const { api, controller } = setup();
  await failing(api, controller);
  api.save.mockImplementation(() => new Promise(() => {}));
  await button("Retry").click();
  await expect.element(button("Retry")).toBeDisabled();
  await expect.element(button("Keep editing")).toBeEnabled();
  expect(dialog().element().contains(document.activeElement)).toBe(true);
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog()).not.toBeInTheDocument();
});

test("a stopped close keeps every button inside the dialog", async () => {
  const { api, controller } = setup();
  await failing(api, controller);
  controller.failure.closeStopped(false);
  await expect.element(button("Close anyway")).toBeVisible();
  const box = dialog().element().getBoundingClientRect();
  for (const name of ["Close anyway", "Keep editing", "Retry", "Save a copy…"]) {
    const r = button(name).element().getBoundingClientRect();
    expect(r.left).toBeGreaterThanOrEqual(box.left);
    expect(r.right).toBeLessThanOrEqual(box.right);
  }
});
