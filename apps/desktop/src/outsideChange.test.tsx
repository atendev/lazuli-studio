import { ChangeSet, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, beforeEach, expect, type Mock, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { SaveOutcomeDto } from "./bindings";
import { EditorPane } from "./EditorPane";
import { type DocumentApi, EditorController, SAVE_DELAY_MS } from "./editorController";
import { rebaseMerged } from "./outsideChange";

const MOD = /Mac/i.test(navigator.platform) ? "Meta" : "Control";
const saved = (hash: string): SaveOutcomeDto => ({ result: "Saved", hash });
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

type MockApi = { [K in keyof DocumentApi]: Mock<DocumentApi[K]> };

function setup(text = "alpha") {
  let n = 0;
  const api: MockApi = {
    open: vi.fn<DocumentApi["open"]>(async () => ({ text, hash: "h0" })),
    save: vi.fn<DocumentApi["save"]>(async () => saved(`h${++n}`)),
    close: vi.fn<DocumentApi["close"]>(async () => null),
    resolve: vi.fn<DocumentApi["resolve"]>(async () => ({ result: "Missing" })),
    recreate: vi.fn<DocumentApi["recreate"]>(async () => ({ text: "", hash: "h-r" })),
    snapshot: vi.fn<DocumentApi["snapshot"]>(async () => null),
  };
  /** How many transactions changed the text, and how many of those were in undo history. */
  const seen = { docChanges: 0 };
  const controller = new EditorController(api, [
    EditorView.updateListener.of((u) => {
      if (u.docChanged) seen.docChanges++;
    }),
  ]);
  return { api, controller, seen };
}

async function openAtEnd(controller: EditorController) {
  await render(<EditorPane controller={controller} />);
  expect(await controller.show("a")).toEqual({ ok: true });
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}{End}{/${MOD}}`);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

test("rebaseMerged keeps the text typed during the save on top of the merged text", () => {
  const sentText = "abc";
  // The writer typed X between b and c while the save ran.
  const sent = ChangeSet.of({ from: 2, insert: "X" }, sentText.length);
  const merged = "Zabc";
  const state = EditorState.create({ doc: "abXc" });
  const next = state.update({ changes: rebaseMerged(sentText, sent, merged) }).state;
  expect(next.doc.toString()).toBe("ZabXc");
});

test("rebaseMerged with nothing typed equals the merged text", () => {
  const sent = ChangeSet.empty(5);
  const state = EditorState.create({ doc: "alpha" });
  const next = state.update({ changes: rebaseMerged("alpha", sent, "intro alpha end") }).state;
  expect(next.doc.toString()).toBe("intro alpha end");
});

test("a clean editor reloads an outside change as one change, out of undo history, the cursor mapped", async () => {
  const { api, controller, seen } = setup();
  await openAtEnd(controller);
  const before = seen.docChanges;
  controller.outside.changed("a", "intro alpha", "h-out");
  await vi.waitFor(() => expect(controller.text()).toBe("intro alpha"));
  expect(seen.docChanges - before).toBe(1);
  expect(controller.getView()?.state.selection.main.head).toBe("intro alpha".length);
  expect(controller.getSnapshot().saveState).toBe("saved");
  await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
  expect(controller.text()).toBe("intro alpha");
  await tick(SAVE_DELAY_MS * 3);
  expect(api.save).not.toHaveBeenCalled();
});

test("an event for the editor's own base hash or another Document does nothing", async () => {
  const { controller } = setup();
  await openAtEnd(controller);
  controller.outside.changed("a", "same hash, other text", "h0");
  controller.outside.changed("b", "other document", "h-b");
  expect(controller.text()).toBe("alpha");
});

test("a reload waits while an IME composition is active", async () => {
  const { controller } = setup();
  await openAtEnd(controller);
  const dom = controller.getView()?.contentDOM as HTMLElement;
  dom.dispatchEvent(new CompositionEvent("compositionstart"));
  controller.outside.changed("a", "intro alpha", "h-out");
  await tick(50);
  expect(controller.text()).toBe("alpha");
  dom.dispatchEvent(new CompositionEvent("compositionend"));
  await tick(1);
  await vi.waitFor(() => expect(controller.text()).toBe("intro alpha"));
});

test("a reload waits while the mouse is dragging", async () => {
  const { controller } = setup();
  await openAtEnd(controller);
  const dom = controller.getView()?.contentDOM as HTMLElement;
  dom.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
  controller.outside.changed("a", "intro alpha", "h-out");
  await tick(50);
  expect(controller.text()).toBe("alpha");
  document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, button: 0 }));
  await vi.waitFor(() => expect(controller.text()).toBe("intro alpha"));
});

test("a dirty editor saves at once on an outside change, without waiting for the timer", async () => {
  const { api, controller } = setup();
  await openAtEnd(controller);
  await userEvent.keyboard("!");
  expect(api.save).not.toHaveBeenCalled();
  controller.outside.changed("a", "alpha", "h-out");
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
  expect(api.save).toHaveBeenCalledWith("a", "h0", "alpha!");
});

test("a Merged result keeps what was typed during the save and saves it against the new base", async () => {
  const { api, controller } = setup();
  await openAtEnd(controller);
  await userEvent.keyboard("!");
  let finish!: (o: SaveOutcomeDto) => void;
  api.save.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await tick(SAVE_DELAY_MS);
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
  await userEvent.keyboard("?");
  finish({ result: "Merged", text: "intro alpha!", hash: "h-m" });
  await vi.waitFor(() => expect(api.save).toHaveBeenCalledTimes(2));
  expect(api.save).toHaveBeenLastCalledWith("a", "h-m", "intro alpha!?");
  expect(controller.text()).toBe("intro alpha!?");
});
