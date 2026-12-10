import { afterEach, beforeEach, expect, type Mock, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { SaveOutcomeDto } from "./bindings";
import { EditorPane } from "./EditorPane";
import {
  type DocumentApi,
  EditorController,
  SAVE_DELAY_MS,
  SAVE_MAX_WAIT_MS,
  SAVING_SHOWN_AFTER_MS,
  type SaveState,
} from "./editorController";

const MOD = /Mac/i.test(navigator.platform) ? "Meta" : "Control";

type Deferred<T> = { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void };
function deferred<T>(): Deferred<T> {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const saved = (hash: string): SaveOutcomeDto => ({ result: "Saved", hash });

/** A core stand-in: every Document is `<id> text` until a save changes the disk. */
type MockApi = { [K in keyof DocumentApi]: Mock<DocumentApi[K]> };

function setup(over: Partial<MockApi> = {}) {
  const disk = new Map<string, { text: string; hash: string }>([
    ["a", { text: "alpha", hash: "h-a0" }],
    ["b", { text: "bravo", hash: "h-b0" }],
  ]);
  let n = 0;
  const api: MockApi = {
    open: vi.fn<DocumentApi["open"]>(async (id) => {
      const d = disk.get(id);
      if (!d) throw { kind: "NotFound" };
      return { text: d.text, hash: d.hash };
    }),
    save: vi.fn<DocumentApi["save"]>(async (id, _base, text) => {
      const hash = `h-${id}${++n}`;
      disk.set(id, { text, hash });
      return saved(hash);
    }),
    close: vi.fn<DocumentApi["close"]>(async () => null),
    resolve: vi.fn<DocumentApi["resolve"]>(async () => ({ result: "Missing" })),
    recreate: vi.fn<DocumentApi["recreate"]>(async () => ({ text: "", hash: "h-r" })),
    snapshot: vi.fn<DocumentApi["snapshot"]>(async () => null),
    ...over,
  };
  const controller = new EditorController(api);
  const states: SaveState[] = [];
  controller.subscribe(() => {
    const s = controller.getSnapshot().saveState;
    if (states[states.length - 1] !== s) states.push(s);
  });
  return { api, controller, disk, states };
}

async function mount(controller: EditorController) {
  await render(<EditorPane controller={controller} />);
  return page.getByRole("textbox", { name: "Document text" });
}

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

async function open(controller: EditorController, id = "a") {
  const result = await controller.show(id);
  expect(result).toEqual({ ok: true });
  const box = page.getByRole("textbox", { name: "Document text" });
  await userEvent.click(box);
  // Put the cursor at the end so typing appends.
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}`);
}

test("1 s after the last edit one document_save is sent, with the base hash and the whole text", async () => {
  const { api, controller } = setup();
  await mount(controller);
  await open(controller);
  await userEvent.keyboard("!");
  await tick(SAVE_DELAY_MS - 1);
  expect(api.save).not.toHaveBeenCalled();
  await userEvent.keyboard("?");
  await tick(SAVE_DELAY_MS - 1);
  expect(api.save).not.toHaveBeenCalled();
  await tick(1);
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(api.save).toHaveBeenCalledWith("a", "h-a0", "alpha!?");
  await tick(30_000);
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(controller.getSnapshot().saveState).toBe("saved");
});

test("continuous typing saves at least every 10 s", async () => {
  const { api, controller } = setup();
  await mount(controller);
  await open(controller);
  const times: number[] = [];
  api.save.mockImplementation(async (id, _b, text) => {
    times.push(Date.now());
    return { result: "Saved", hash: `h-${id}-${text.length}` };
  });
  const start = Date.now();
  for (let i = 0; i < 28; i++) {
    await userEvent.keyboard("x");
    await tick(900);
  }
  expect(times.length).toBeGreaterThanOrEqual(2);
  expect((times[0] ?? 0) - start).toBeLessThanOrEqual(SAVE_MAX_WAIT_MS + 900);
  for (let i = 1; i < times.length; i++) {
    expect((times[i] ?? 0) - (times[i - 1] ?? 0)).toBeLessThanOrEqual(SAVE_MAX_WAIT_MS + 900);
  }
});

test("Ctrl+S saves at once", async () => {
  const { api, controller } = setup();
  await mount(controller);
  await open(controller);
  await userEvent.keyboard("!");
  await userEvent.keyboard(`{${MOD}>}s{/${MOD}}`);
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
  expect(api.save).toHaveBeenCalledWith("a", "h-a0", "alpha!");
});

test("at most one save is in flight and a newer request replaces a waiting one", async () => {
  const first = deferred<SaveOutcomeDto>();
  let running = 0;
  let peak = 0;
  const { api, controller } = setup();
  const pending = [first];
  api.save.mockImplementation(async (id, _b, text) => {
    running++;
    peak = Math.max(peak, running);
    try {
      const gate = pending.shift();
      return gate ? await gate.promise : { result: "Saved", hash: `h-${id}-${text.length}` };
    } finally {
      running--;
    }
  });
  await mount(controller);
  await open(controller);
  await userEvent.keyboard("1");
  await userEvent.keyboard(`{${MOD}>}s{/${MOD}}`);
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
  await userEvent.keyboard("2");
  await userEvent.keyboard(`{${MOD}>}s{/${MOD}}`);
  await userEvent.keyboard("3");
  await userEvent.keyboard(`{${MOD}>}s{/${MOD}}`);
  await tick(SAVE_DELAY_MS * 3);
  expect(api.save).toHaveBeenCalledTimes(1);
  first.resolve(saved("h-1"));
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(2));
  expect(api.save).toHaveBeenLastCalledWith("a", "h-1", "alpha123");
  await tick(SAVE_DELAY_MS * 3);
  expect(api.save).toHaveBeenCalledTimes(2);
  expect(peak).toBe(1);
});

test("switching saves first, and the cached state keeps its undo history", async () => {
  const { api, controller, disk } = setup();
  await mount(controller);
  await open(controller);
  await userEvent.keyboard("!");
  const order: string[] = [];
  api.save.mockImplementation(async (id, _b, text) => {
    order.push(`save ${id}`);
    disk.set(id, { text, hash: "h-a1" });
    return saved("h-a1");
  });
  api.open.mockImplementation(async (id) => {
    order.push(`open ${id}`);
    const d = disk.get(id);
    if (!d) throw { kind: "NotFound" };
    return d;
  });
  await controller.show("b");
  expect(order).toEqual(["save a", "open b"]);
  expect(controller.text()).toBe("bravo");
  await controller.show("a");
  expect(controller.text()).toBe("alpha!");
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
  expect(controller.text()).toBe("alpha");
  // The undone text differs from the last saved "alpha!", so exactly one more save follows.
  await tick(SAVE_DELAY_MS * 2);
  expect(api.save).toHaveBeenCalledTimes(2);
  expect(api.save).toHaveBeenLastCalledWith("a", "h-a1", "alpha");
});

test("if the save fails the switch is refused and the Document stays as it is", async () => {
  const { api, controller } = setup();
  await mount(controller);
  await open(controller);
  await userEvent.keyboard("!");
  api.save.mockRejectedValue({ kind: "Io", message: "disk full" });
  await expect(controller.show("b")).rejects.toEqual({ kind: "Io", message: "disk full" });
  expect(api.open).toHaveBeenCalledTimes(1);
  expect(controller.getSnapshot().id).toBe("a");
  expect(controller.text()).toBe("alpha!");
  expect(controller.getSnapshot().saveState).toBe("failed");
});

test("returning to a cached Document whose hash differs reloads the disk text without a save", async () => {
  const { api, controller, disk } = setup();
  await mount(controller);
  await open(controller);
  await controller.show("b");
  disk.set("a", { text: "alpha from outside", hash: "h-a-out" });
  await controller.show("a");
  expect(controller.text()).toBe("alpha from outside");
  expect(controller.getSnapshot().saveState).toBe("saved");
  await tick(SAVE_DELAY_MS * 3);
  expect(api.save).not.toHaveBeenCalled();
  // The reload is not an edit, so there is nothing for undo to take back.
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
  expect(controller.text()).toBe("alpha from outside");
});

test("Saved, Edited, Saving… only after 300 ms, Not saved and Changed outside Lazuli", async () => {
  const slow = deferred<SaveOutcomeDto>();
  const { api, controller, states } = setup();
  await mount(controller);
  await open(controller);
  expect(controller.getSnapshot().saveState).toBe("saved");
  await userEvent.keyboard("!");
  expect(controller.getSnapshot().saveState).toBe("edited");
  api.save.mockImplementationOnce(() => slow.promise);
  await tick(SAVE_DELAY_MS);
  await tick(SAVING_SHOWN_AFTER_MS - 1);
  expect(controller.getSnapshot().saveState).toBe("edited");
  await tick(1);
  expect(controller.getSnapshot().saveState).toBe("saving");
  slow.resolve(saved("h-1"));
  await vi.waitFor(() => expect(controller.getSnapshot().saveState).toBe("saved"));

  // A fast save never shows Saving….
  states.length = 0;
  await userEvent.keyboard("?");
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(controller.getSnapshot().saveState).toBe("saved"));
  expect(states).not.toContain("saving");

  // A failed save shows Not saved until one succeeds.
  api.save.mockRejectedValueOnce({ kind: "Io", message: "no" });
  await userEvent.keyboard("#");
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(controller.getSnapshot().saveState).toBe("failed"));
  api.save.mockResolvedValue(saved("h-2"));
  await userEvent.keyboard("$");
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(controller.getSnapshot().saveState).toBe("saved"));

  // A conflict result shows Changed outside Lazuli and stops auto-save.
  api.save.mockResolvedValueOnce({ result: "Conflict", diskText: "other", diskHash: "h-x" });
  await userEvent.keyboard("%");
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(controller.getSnapshot().saveState).toBe("conflict"));
  const calls = api.save.mock.calls.length;
  await userEvent.keyboard("^");
  await tick(SAVE_MAX_WAIT_MS * 2);
  expect(api.save.mock.calls.length).toBe(calls);
});

test("undoing back to the saved text makes the Document clean and sends no save", async () => {
  const { api, controller } = setup();
  await mount(controller);
  await open(controller);
  await userEvent.keyboard("xyz");
  expect(controller.getSnapshot().saveState).toBe("edited");
  await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
  expect(controller.text()).toBe("alpha");
  expect(controller.getSnapshot().saveState).toBe("saved");
  await tick(SAVE_MAX_WAIT_MS * 2);
  expect(api.save).not.toHaveBeenCalled();
});

test("a Merged result is applied from the disk without entering the undo history", async () => {
  const { api, controller } = setup();
  await mount(controller);
  await open(controller);
  await userEvent.keyboard("!");
  api.save.mockResolvedValueOnce({ result: "Merged", text: "alpha! and more", hash: "h-m" });
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(controller.text()).toBe("alpha! and more"));
  expect(controller.getSnapshot().saveState).toBe("saved");
  await tick(SAVE_MAX_WAIT_MS);
  expect(api.save).toHaveBeenCalledTimes(1);
});

test("leaving the editor saves a dirty Document at once and a clean one sends nothing", async () => {
  const { api, controller } = setup();
  await mount(controller);
  await open(controller);
  (document.activeElement as HTMLElement).blur();
  await tick(0);
  expect(api.save).not.toHaveBeenCalled();
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard("!");
  expect(api.save).not.toHaveBeenCalled();
  (document.activeElement as HTMLElement).blur();
  await tick(0);
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(api.save).toHaveBeenCalledWith("a", "h-a0", "alpha!");
});
