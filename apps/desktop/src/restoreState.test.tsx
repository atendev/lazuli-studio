import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { BinderDto, NodeDto } from "./bindings";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});

import { ProjectWindow } from "./ProjectWindow";
import { clampCursor, RestoreSaver, restoredDocument } from "./restoreState";

/** The core sends a Document's on-disk name, so a name with no extension gets `.md`. */
const doc = (id: string, name: string): NodeDto => ({
  id,
  name: name.includes(".") ? name : `${name}.md`,
});
const folder = (id: string, name: string, children: NodeDto[] = []): NodeDto => ({
  id,
  name,
  children,
});
const tree = (manuscript: NodeDto[]): BinderDto => ({
  manuscript,
  research: [],
  trash: [],
  missing: [],
});
const project = (t: BinderDto, restore: Record<string, unknown> | null = null) => ({
  ...fake.aProject(),
  tree: t,
  restore: restore as never,
});
const row = (name: string) => page.getByRole("treeitem", { name, exact: true });
const editor = () => page.getByRole("textbox", { name: "Document text" });

beforeEach(() => {
  fake.resetFakes();
  fake.commands.documentOpen.mockImplementation(async (id: string) => ({
    text: `text of ${id}`,
    hash: `h-${id}`,
  }));
  fake.commands.documentSave.mockResolvedValue({ result: "Saved", hash: "h" });
});

test("a cursor is kept inside the text", () => {
  expect(clampCursor(3, 10)).toBe(3);
  expect(clampCursor(99, 10)).toBe(10);
  expect(clampCursor(-4, 10)).toBe(0);
  expect(clampCursor(null, 10)).toBe(0);
  expect(clampCursor(Number.NaN, 10)).toBe(0);
});

test("only a Document that is still in the Binder is reopened", () => {
  const t = tree([doc("a", "A"), folder("f", "F", [doc("b", "B")])]);
  expect(restoredDocument({ openItem: "a", expanded: [] }, t)).toBe("a");
  expect(restoredDocument({ openItem: "b", expanded: ["f"] }, t)).toBe("b");
  expect(restoredDocument({ openItem: "f", expanded: [] }, t)).toBeNull();
  expect(restoredDocument({ openItem: "gone", expanded: [] }, t)).toBeNull();
  expect(restoredDocument(null, t)).toBeNull();
});

test("a run of changes is one send, and a flush sends the rest at once", async () => {
  const send = vi.fn().mockResolvedValue(null);
  const saver = new RestoreSaver(send, 40);
  saver.patch({ cursor: 1 });
  saver.patch({ cursor: 2, scroll: 9 });
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  expect(send).toHaveBeenCalledWith({ cursor: 2, scroll: 9 });

  saver.patch({ binderWidth: 300 });
  await saver.flush({ cursor: 5 });
  expect(send).toHaveBeenLastCalledWith({ cursor: 5, binderWidth: 300 });
  await new Promise((r) => setTimeout(r, 120));
  expect(send).toHaveBeenCalledTimes(2);
  saver.patch({ scroll: 1 });
  await saver.flush({ scroll: 77 });
  expect(send).toHaveBeenLastCalledWith({ scroll: 77 });
  saver.dispose();
});

test("reopening shows the saved Document with the cursor where it was", async () => {
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")]), { openItem: "a", cursor: 5, expanded: [] })}
      binderHidden={false}
    />,
  );
  await expect.element(editor()).toHaveTextContent("text of a");
  await userEvent.keyboard("!");
  await expect.element(editor()).toHaveTextContent("text !of a");
  await expect.element(row("A")).toHaveAttribute("aria-selected", "true");
});

test("a cursor past the end of a changed file is clamped", async () => {
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")]), { openItem: "a", cursor: 9999, expanded: [] })}
      binderHidden={false}
    />,
  );
  await expect.element(editor()).toHaveTextContent("text of a");
  await userEvent.keyboard("!");
  await expect.element(editor()).toHaveTextContent("text of a!");
});

test("a saved Document that no longer exists falls back to the empty state", async () => {
  const onFailure = vi.fn();
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")]), { openItem: "gone", cursor: 4, expanded: [] })}
      binderHidden={false}
      onFailure={onFailure}
    />,
  );
  await expect.element(page.getByText("No Document open")).toBeVisible();
  expect(fake.commands.documentOpen).not.toHaveBeenCalled();
  expect(onFailure).not.toHaveBeenCalled();
});

test("a saved Document the core cannot open falls back to the empty state without an error", async () => {
  fake.commands.documentOpen.mockRejectedValue({ kind: "NotFound" });
  const onFailure = vi.fn();
  await render(
    <ProjectWindow
      view={project(tree([doc("a", "A")]), { openItem: "a", expanded: [] })}
      binderHidden={false}
      onFailure={onFailure}
    />,
  );
  await expect.element(page.getByText("No Document open")).toBeVisible();
  expect(onFailure).not.toHaveBeenCalled();
});

test("changes send one restore_state_set after a pause", async () => {
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click();
  await expect.element(editor()).toBeVisible();
  await userEvent.click(editor());
  await userEvent.keyboard("{ArrowRight}{ArrowRight}");
  await vi.waitFor(() => expect(fake.commands.restoreStateSet).toHaveBeenCalled(), {
    timeout: 5000,
  });
  await new Promise((r) => setTimeout(r, 300));
  expect(fake.commands.restoreStateSet).toHaveBeenCalledTimes(1);
  const patch = fake.commands.restoreStateSet.mock.calls[0]?.[0] ?? {};
  expect(patch.openItem).toBe("a");
  expect(typeof patch.cursor).toBe("number");
  expect(typeof patch.scroll).toBe("number");
});

test("a close saves the Document and writes the whole state once, then answers", async () => {
  await render(
    <ProjectWindow
      view={project(tree([folder("f", "F", [doc("b", "B")])]), {
        expanded: ["f"],
        binderWidth: 300,
      })}
      binderHidden={false}
    />,
  );
  await row("B").click();
  await expect.element(editor()).toBeVisible();
  await userEvent.click(editor());
  await userEvent.keyboard("!");
  await expect.element(page.getByText("Edited")).toBeVisible();

  await fake.emit("flush-request", { token: 7 });
  await vi.waitFor(() => expect(fake.commands.flushDone).toHaveBeenCalledWith(7, true));
  expect(fake.commands.documentSave).toHaveBeenCalled();
  expect(fake.commands.restoreStateSet).toHaveBeenCalledTimes(1);
  expect(fake.commands.restoreStateSet).toHaveBeenCalledWith(
    expect.objectContaining({ openItem: "b", expanded: ["f"], binderWidth: 300 }),
  );
});

test("a close with a failed save still writes the state and answers not ok", async () => {
  fake.commands.documentSave.mockRejectedValue({ kind: "Io" });
  await render(<ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />);
  await row("A").click();
  await expect.element(editor()).toBeVisible();
  await userEvent.click(editor());
  await userEvent.keyboard("!");
  await fake.emit("flush-request", { token: 3 });
  await vi.waitFor(() => expect(fake.commands.flushDone).toHaveBeenCalledWith(3, false));
  expect(fake.commands.restoreStateSet).toHaveBeenCalledWith(
    expect.objectContaining({ openItem: "a" }),
  );
});

const longText = Array.from({ length: 300 }, (_, i) => `line ${i}`).join("\n");

test("opening a Folder sends one restore_state_set with the expanded Folders after a pause", async () => {
  await render(
    <ProjectWindow
      view={project(tree([folder("f", "F", [doc("b", "B")])]), { expanded: [] })}
      binderHidden={false}
    />,
  );
  await row("F").click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(row("F")).toHaveAttribute("aria-expanded", "true");
  await vi.waitFor(
    () => expect(fake.commands.restoreStateSet).toHaveBeenLastCalledWith({ expanded: ["f"] }),
    { timeout: 5000 },
  );
  expect(fake.commands.restoreStateSet).toHaveBeenCalledTimes(1);
});

test("scrolling the editor sends the scroll position after a pause", async () => {
  fake.commands.documentOpen.mockResolvedValue({ text: longText, hash: "h-long" });
  await render(
    <div style={{ height: 400 }}>
      <ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />
    </div>,
  );
  await row("A").click();
  await vi.waitFor(() =>
    expect(document.querySelector(".cm-content")?.textContent ?? "").toContain("line 1"),
  );
  const scroller = document.querySelector<HTMLElement>(".cm-scroller");
  expect(scroller).not.toBeNull();
  await vi.waitFor(() => expect(fake.commands.restoreStateSet).toHaveBeenCalled(), {
    timeout: 5000,
  });
  fake.commands.restoreStateSet.mockClear();
  (scroller as HTMLElement).scrollTop = 400;
  const top = (scroller as HTMLElement).scrollTop;
  expect(top).toBeGreaterThan(0);
  await vi.waitFor(() => expect(fake.commands.restoreStateSet).toHaveBeenCalledTimes(1), {
    timeout: 5000,
  });
  expect(fake.commands.restoreStateSet).toHaveBeenCalledWith({
    cursor: expect.any(Number),
    scroll: top,
  });
});

test("a close writes the current scroll along with the rest of the state", async () => {
  fake.commands.documentOpen.mockResolvedValue({ text: longText, hash: "h-long" });
  await render(
    <div style={{ height: 400 }}>
      <ProjectWindow view={project(tree([doc("a", "A")]))} binderHidden={false} />
    </div>,
  );
  await row("A").click();
  await vi.waitFor(() =>
    expect(document.querySelector(".cm-content")?.textContent ?? "").toContain("line 1"),
  );
  const scroller = document.querySelector<HTMLElement>(".cm-scroller") as HTMLElement;
  scroller.scrollTop = 500;
  const top = scroller.scrollTop;
  expect(top).toBeGreaterThan(0);
  await fake.emit("flush-request", { token: 11 });
  await vi.waitFor(() => expect(fake.commands.flushDone).toHaveBeenCalledWith(11, true));
  expect(fake.commands.restoreStateSet).toHaveBeenLastCalledWith(
    expect.objectContaining({ openItem: "a", scroll: top }),
  );
});

test("reopening restores the scroll, the expanded Folders and the Binder width", async () => {
  fake.commands.documentOpen.mockResolvedValue({ text: longText, hash: "h-long" });
  await render(
    <div style={{ height: 400 }}>
      <ProjectWindow
        view={project(tree([folder("f", "F", [doc("b", "B")])]), {
          openItem: "b",
          cursor: 0,
          scroll: 300,
          expanded: ["f"],
          binderWidth: 333,
        })}
        binderHidden={false}
      />
    </div>,
  );
  await expect.element(row("F")).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("separator", { name: "Resize Binder" }))
    .toHaveAttribute("aria-valuenow", "333");
  await vi.waitFor(() => {
    const top = document.querySelector<HTMLElement>(".cm-scroller")?.scrollTop ?? 0;
    expect(top).toBe(300);
  });
});
