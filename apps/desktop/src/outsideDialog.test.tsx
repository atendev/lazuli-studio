import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, type Mock, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import { EditorPane, SAVE_LABEL } from "./EditorPane";
import { type DocumentApi, EditorController, SAVE_DELAY_MS } from "./editorController";
import { MissingDocument, OutsideChangeLayer } from "./OutsideChangeDialog";

const MOD = /Mac/i.test(navigator.platform) ? "Meta" : "Control";
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const CONFLICT = { result: "Conflict", diskText: "alpha outside", diskHash: "h-d1" } as const;

type MockApi = { [K in keyof DocumentApi]: Mock<DocumentApi[K]> };

function setup(text = "alpha") {
  const api: MockApi = {
    open: vi.fn<DocumentApi["open"]>(async () => ({ text, hash: "h0" })),
    save: vi.fn<DocumentApi["save"]>(async () => ({ result: "Saved", hash: "h1" })),
    close: vi.fn<DocumentApi["close"]>(async () => null),
    resolve: vi.fn<DocumentApi["resolve"]>(async (_id, _disk, mine) => ({
      result: "Resolved",
      text: mine,
      hash: "h-kept",
    })),
    recreate: vi.fn<DocumentApi["recreate"]>(async () => ({ text, hash: "h-r" })),
    snapshot: vi.fn<DocumentApi["snapshot"]>(async () => null),
  };
  return { api, controller: new EditorController(api) };
}

/** The pane, the dialog layer and the status bar, wired as the window wires them. */
function Window({ controller }: { controller: EditorController }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  return (
    <div>
      {state.missing ? (
        <MissingDocument controller={controller} name="Chapter 3" state={state} />
      ) : (
        <EditorPane controller={controller} />
      )}
      <OutsideChangeLayer controller={controller} name="Chapter 3" state={state} />
      <span role="status">{state.id && !state.missing ? SAVE_LABEL[state.saveState] : ""}</span>
    </div>
  );
}

/** Opens `a`, types `!` at the end and lets the save find a conflict. */
async function conflicted(api: MockApi, controller: EditorController) {
  await render(<Window controller={controller} />);
  expect(await controller.show("a")).toEqual({ ok: true });
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}!`);
  api.save.mockResolvedValueOnce(CONFLICT);
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(controller.getSnapshot().conflict).toBe(true));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

test("a Conflict result opens the dialog once, pauses auto-save and shows Changed outside Lazuli", async () => {
  const { api, controller } = setup();
  await conflicted(api, controller);
  await expect
    .element(page.getByRole("dialog", { name: "File changed outside Lazuli" }))
    .toBeVisible();
  await expect.element(page.getByRole("status")).toHaveTextContent("Changed outside Lazuli");
  await expect.element(page.getByRole("button", { name: "Keep mine" })).toHaveFocus();

  await expect.element(page.getByText(/Another program changed “Chapter 3”/)).toBeVisible();
  await expect
    .element(page.getByText("Choose one to keep writing.", { exact: false }))
    .toBeVisible();
  // Escape closes nothing, and more typing sends no save.
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  const calls = api.save.mock.calls.length;
  await tick(SAVE_DELAY_MS * 12);
  expect(api.save.mock.calls.length).toBe(calls);

  // A second conflicting change updates the one dialog in place.
  controller.outside.changed("a", "alpha outside again", "h-d2");
  controller.outside.openConflict("alpha third", "h-d3");
  expect(page.getByRole("dialog").elements().length).toBe(1);
  expect(controller.outside.conflict).toEqual({ diskText: "alpha third", diskHash: "h-d3" });
});

test("an outside change while the dialog is open updates its outside side in place", async () => {
  const { api, controller } = setup();
  await conflicted(api, controller);
  controller.outside.changed("a", "alpha newer", "h-d2");
  expect(controller.outside.conflict).toEqual({ diskText: "alpha newer", diskHash: "h-d2" });
  expect(page.getByRole("dialog").elements().length).toBe(1);
  await page.getByRole("button", { name: "Keep mine" }).click();
  await vi.waitFor(() => expect(api.resolve).toHaveBeenCalledTimes(1));
  expect(api.resolve).toHaveBeenCalledWith("a", "h-d2", "alpha!", "KeepMine");
});

test("Keep mine moves the base to the saved text and resumes auto-save", async () => {
  const { api, controller } = setup();
  await conflicted(api, controller);
  await page.getByRole("button", { name: "Keep mine" }).click();
  await vi.waitFor(() => expect(controller.getSnapshot().conflict).toBe(false));
  expect(api.resolve).toHaveBeenCalledWith("a", "h-d1", "alpha!", "KeepMine");
  expect(controller.text()).toBe("alpha!");
  expect(controller.getSnapshot().saveState).toBe("saved");
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}?`);
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(api.save).toHaveBeenLastCalledWith("a", "h-kept", "alpha!?"));
});

test("Keep the other version replaces the text out of undo history", async () => {
  const { api, controller } = setup();
  await conflicted(api, controller);
  api.resolve.mockResolvedValueOnce({ result: "Resolved", text: "alpha outside", hash: "h-d1" });
  await page.getByRole("button", { name: "Keep the other version" }).click();
  await vi.waitFor(() => expect(controller.text()).toBe("alpha outside"));
  expect(api.resolve).toHaveBeenCalledWith("a", "h-d1", "alpha!", "UseDisk");
  expect(controller.getSnapshot().conflict).toBe(false);
  expect(controller.getSnapshot().saveState).toBe("saved");
  await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
  expect(controller.text()).toBe("alpha outside");
});

test("a Conflict answer to a choice updates the dialog and the next choice sends the new hash", async () => {
  const { api, controller } = setup();
  await conflicted(api, controller);
  api.resolve.mockResolvedValueOnce({ result: "Conflict", diskText: "x2", diskHash: "h-d9" });
  await page.getByRole("button", { name: "Keep mine" }).click();
  await vi.waitFor(() => expect(controller.outside.conflict?.diskHash).toBe("h-d9"));
  expect(page.getByRole("dialog").elements().length).toBe(1);
  await page.getByRole("button", { name: "Keep mine" }).click();
  await vi.waitFor(() => expect(controller.getSnapshot().conflict).toBe(false));
  expect(api.resolve).toHaveBeenLastCalledWith("a", "h-d9", "alpha!", "KeepMine");
});

test("a failed resolve keeps the dialog and says so", async () => {
  const { api, controller } = setup();
  await conflicted(api, controller);
  api.resolve.mockRejectedValueOnce({ kind: "Io" });
  await page.getByRole("button", { name: "Keep mine" }).click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("Lazuli couldn’t finish that. Nothing was changed.");
  await expect.element(page.getByRole("dialog")).toBeVisible();
  expect(controller.getSnapshot().conflict).toBe(true);
});

test("a dirty editor on document_missing sends a Deleted snapshot, keeps its text and Recreate saves it", async () => {
  const { api, controller } = setup();
  await render(<Window controller={controller} />);
  await controller.show("a");
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}!`);
  controller.outside.markMissing();
  controller.outside.markMissing();
  await expect.element(page.getByRole("button", { name: "Recreate file" })).toBeVisible();
  await expect.element(page.getByText("“Chapter 3” is missing")).toBeVisible();
  expect(api.snapshot).toHaveBeenCalledTimes(1);
  expect(api.snapshot).toHaveBeenCalledWith("a", "alpha!", "Deleted");

  // Nothing is saved while the file is gone.
  await tick(SAVE_DELAY_MS * 12);
  expect(api.save).not.toHaveBeenCalled();
  await controller.saveNow();

  await page.getByRole("button", { name: "Recreate file" }).click();
  await vi.waitFor(() => expect(api.recreate).toHaveBeenCalledWith("a"));
  await vi.waitFor(() => expect(controller.getSnapshot().missing).toBe(false));
  expect(controller.text()).toBe("alpha!");
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledWith("a", "h-r", "alpha!"));
});

test("a clean editor on document_missing sends no snapshot and Recreate shows the core's text", async () => {
  const { api, controller } = setup();
  await render(<Window controller={controller} />);
  await controller.show("a");
  controller.outside.markMissing();
  await expect.element(page.getByRole("button", { name: "Recreate file" })).toBeVisible();
  expect(api.snapshot).not.toHaveBeenCalled();
  api.recreate.mockResolvedValueOnce({ text: "alpha core", hash: "h-r" });
  await page.getByRole("button", { name: "Recreate file" }).click();
  await vi.waitFor(() => expect(controller.text()).toBe("alpha core"));
  expect(controller.getSnapshot().missing).toBe(false);
  expect(api.save).not.toHaveBeenCalled();
});

test("a failed Recreate keeps the empty state and shows the error", async () => {
  const { api, controller } = setup();
  await render(<Window controller={controller} />);
  await controller.show("a");
  controller.outside.markMissing();
  api.recreate.mockRejectedValueOnce({ kind: "Io" });
  await page.getByRole("button", { name: "Recreate file" }).click();
  await expect.element(page.getByRole("alert")).toBeVisible();
  expect(controller.getSnapshot().missing).toBe(true);
});

test("a save that finds the file gone shows the missing state", async () => {
  const { api, controller } = setup();
  await render(<Window controller={controller} />);
  await controller.show("a");
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}!`);
  api.save.mockResolvedValueOnce({ result: "Missing" });
  await tick(SAVE_DELAY_MS);
  await expect.element(page.getByRole("button", { name: "Recreate file" })).toBeVisible();
  expect(api.snapshot).toHaveBeenCalledWith("a", "alpha!", "Deleted");
});

test("the file coming back clears the missing state and reloads a clean editor", async () => {
  const { controller } = setup();
  await render(<Window controller={controller} />);
  await controller.show("a");
  controller.outside.markMissing();
  controller.outside.changed("a", "alpha is back", "h-back");
  await vi.waitFor(() => expect(controller.getSnapshot().missing).toBe(false));
  await vi.waitFor(() => expect(controller.text()).toBe("alpha is back"));
});

test("a resolve that finishes after the Document was reset leaves a newer resolve running", async () => {
  const { api, controller } = setup();
  await conflicted(api, controller);
  const late: Array<(o: { result: "Resolved"; text: string; hash: string }) => void> = [];
  api.resolve.mockImplementation(
    () =>
      new Promise((resolve) => {
        late.push(resolve);
      }),
  );
  const first = controller.outside.resolve("KeepMine");
  expect(controller.outside.working).toBe(true);
  controller.outside.reset();
  controller.outside.openConflict("alpha again", "h-d5");
  const second = controller.outside.resolve("KeepMine");
  late[0]?.({ result: "Resolved", text: "alpha!", hash: "h-late" });
  await first;
  expect(controller.outside.working).toBe(true);
  expect(controller.outside.conflict).not.toBeNull();
  late[1]?.({ result: "Resolved", text: "alpha!", hash: "h-kept" });
  await second;
  expect(controller.outside.working).toBe(false);
  expect(controller.outside.conflict).toBeNull();
});
