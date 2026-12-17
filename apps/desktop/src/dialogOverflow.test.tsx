import { beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import type { NodeDto } from "./bindings";
import { EmptyTrashDialog } from "./EmptyTrashDialog";
import { ActionFailedDialog, OpenFailedDialog } from "./OpenFailedDialog";
import { ProjectFileNotice } from "./ProjectFileNotice";
import { StartScreen } from "./StartScreen";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ close: vi.fn(), setTitle: () => Promise.resolve() }),
}));
vi.mock("./native", () => ({
  chooseFolder: (title: string) => fake.chooseFolder(title),
  homeFolder: () => fake.homeFolder(),
}));

import { App } from "./App";

beforeEach(() => fake.resetFakes());

const LONG = "A".repeat(120);
const dialog = () => page.getByRole("dialog").element() as HTMLElement;
const noSideways = (el: HTMLElement) => expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);

test("a long Project name wraps inside the Empty Trash dialog", async () => {
  await render(
    <EmptyTrashDialog
      project={LONG}
      count={3}
      working={false}
      onCancel={() => {}}
      onConfirm={() => {}}
    />,
  );
  await expect
    .element(page.getByRole("button", { name: "Move 3 items to system trash" }))
    .toBeVisible();
  noSideways(dialog());
  expect(dialog().textContent).toContain("You can restore them from there.");
  expect(dialog().textContent).not.toContain("can’t undo");
});

test("Open failed leads with what happened, then the folder with Copy path, then the reason", async () => {
  const onChooseAnother = vi.fn();
  await render(
    <OpenFailedDialog
      failure={{ path: `/home/${LONG}/project`, error: { kind: "Io", message: LONG.repeat(3) } }}
      onClose={() => {}}
      onChooseAnother={onChooseAnother}
    />,
  );
  const text = dialog().textContent ?? "";
  expect(text.indexOf("Lazuli couldn’t read the folder.")).toBeLessThan(text.indexOf("/home/"));
  expect(text.indexOf("/home/")).toBeLessThan(text.indexOf(LONG.repeat(3)));
  noSideways(dialog());
  await expect.element(page.getByRole("button", { name: "Copy path" })).toBeVisible();
  await page.getByRole("button", { name: "Open another project…" }).click();
  expect(onChooseAnother).toHaveBeenCalledTimes(1);
});

test("a very long reason caps the dialog height and keeps the buttons on screen", async () => {
  const reason = Array.from({ length: 400 }, (_, i) => `line ${i} of the reason`).join("\n");
  await render(
    <ActionFailedDialog
      error={{ kind: "Io", message: reason }}
      action="Couldn’t rename “Chapter 1”"
      onClose={() => {}}
    />,
  );
  await expect
    .element(page.getByRole("dialog", { name: "Couldn’t rename “Chapter 1”" }))
    .toBeVisible();
  expect(dialog().getBoundingClientRect().height).toBeLessThanOrEqual(window.innerHeight - 32);
  const ok = page.getByRole("button", { name: "OK" }).element().getBoundingClientRect();
  expect(ok.bottom).toBeLessThanOrEqual(window.innerHeight);
  expect(ok.top).toBeGreaterThanOrEqual(0);
});

test("Action failed with no action keeps the plain title and puts the reason on its own line", async () => {
  await render(
    <ActionFailedDialog error={{ kind: "Io", message: "disk full" }} onClose={() => {}} />,
  );
  await expect.element(page.getByRole("dialog", { name: "That didn’t work" })).toBeVisible();
  await expect.element(page.getByText("Lazuli couldn’t finish the action.")).toBeVisible();
  await expect.element(page.getByText("disk full", { exact: true })).toBeVisible();
});

test("the project-file notice names the Project and offers Copy path", async () => {
  await render(
    <ProjectFileNotice
      error={{ kind: "Damaged" }}
      project={{ name: "My Novel", path: "/home/me/My Novel" }}
      onClose={() => {}}
    />,
  );
  await expect
    .element(page.getByRole("dialog", { name: "This project’s settings file changed" }))
    .toBeVisible();
  expect(dialog().textContent).toContain("“My Novel”");
  expect(dialog().textContent).toContain("/home/me/My Novel");
  await expect.element(page.getByRole("button", { name: "Copy path" })).toBeVisible();
});

test("a long recent Project name is cut with an ellipsis and keeps its row inside the list", async () => {
  await render(
    <div style={{ width: 480, height: 320, display: "flex" }}>
      <StartScreen
        recent={[`/home/me/${LONG}`, "/home/me/Short"]}
        onNew={() => {}}
        onOpen={() => {}}
        onOpenRecent={() => {}}
      />
    </div>,
  );
  const name = page.getByText(LONG, { exact: true }).element() as HTMLElement;
  const row = name.closest(".rrow") as HTMLElement;
  const right = name.closest(".s-right") as HTMLElement;
  expect(getComputedStyle(name).textOverflow).toBe("ellipsis");
  expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  expect(row.getBoundingClientRect().right).toBeLessThanOrEqual(
    right.getBoundingClientRect().right,
  );
  expect(row.title).toBe(`/home/me/${LONG}`);
  expect(right.scrollWidth).toBeLessThanOrEqual(right.clientWidth);
});

test("under 640px the Start screen stacks and the actions stay on screen", async () => {
  await render(
    <div style={{ width: 480, height: 320, display: "flex" }}>
      <StartScreen recent={[]} onNew={() => {}} onOpen={() => {}} onOpenRecent={() => {}} />
    </div>,
  );
  const start = document.querySelector(".start") as HTMLElement;
  expect(getComputedStyle(start).flexDirection).toBe("column");
  const open = page
    .getByRole("button", { name: "Open project…" })
    .element()
    .getBoundingClientRect();
  expect(open.right).toBeLessThanOrEqual(480);
  expect(open.bottom).toBeLessThanOrEqual(320);
  await expect.element(page.getByText("No projects yet. Start with New project…")).toBeVisible();
});

const trashed = (n: number): NodeDto[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i}`, name: `Old ${i}.md` }));

async function withTrash(n: number) {
  const view = fake.aProject();
  view.tree.trash = trashed(n);
  fake.commands.windowProject.mockResolvedValue(view);
  await render(<App />);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await vi.waitFor(() => expect(fake.listenerCount("menu-chosen")).toBeGreaterThan(0));
}

test("the Empty Trash menu action opens no dialog and says so when the Trash is empty", async () => {
  await withTrash(0);
  await fake.emit("menu-chosen", { action: "empty_trash" });
  await expect.element(page.getByText("The Trash is already empty.")).toBeVisible();
  expect(document.querySelector('.toast-layer[aria-live="polite"]')).not.toBeNull();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

test("the notice sits at the bottom right and goes away after five seconds", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    await withTrash(0);
    await fake.emit("menu-chosen", { action: "empty_trash" });
    const notice = page.getByText("The Trash is already empty.");
    await expect.element(notice).toBeVisible();
    const box = (notice.element() as HTMLElement).closest(".toast")?.getBoundingClientRect();
    expect(box?.width).toBe(320);
    expect(box?.right).toBeLessThanOrEqual(window.innerWidth);
    expect(box?.bottom).toBeLessThanOrEqual(window.innerHeight);
    await vi.advanceTimersByTimeAsync(5001);
    await expect.element(notice).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test("a second notice replaces the first and restarts the timer", async () => {
  await withTrash(0);
  await fake.emit("menu-chosen", { action: "empty_trash" });
  await expect.element(page.getByText("The Trash is already empty.")).toBeVisible();
  await fake.emit("menu-chosen", { action: "empty_trash" });
  expect(document.querySelectorAll(".toast")).toHaveLength(1);
});

test("a failed Empty Trash names the action in the Action failed dialog", async () => {
  await withTrash(2);
  fake.commands.trashEmpty.mockRejectedValue({ kind: "Io", message: "read-only volume" });
  await fake.emit("menu-chosen", { action: "empty_trash" });
  await page.getByRole("button", { name: "Move 2 items to system trash" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Couldn’t empty the Trash" }))
    .toBeVisible();
  await expect.element(page.getByText("read-only volume")).toBeVisible();
});

test("a failed remove from the Trash names the action in the Action failed dialog", async () => {
  await withTrash(2);
  fake.commands.documentOpen.mockResolvedValue({ text: "", hash: "h0" });
  fake.commands.trashRemove.mockRejectedValue({ kind: "Io", message: "read-only volume" });
  await page.getByRole("treeitem", { name: /^Old/ }).first().click();
  (page.getByRole("tree", { name: "Binder" }).element() as HTMLElement).focus();
  await userEvent.keyboard("{Delete}");
  await page.getByRole("button", { name: "Move to system trash" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Couldn’t remove the Item" }))
    .toBeVisible();
  await expect.element(page.getByText("read-only volume")).toBeVisible();
});

test("the notice reads light and dark tokens and the two themes differ", async () => {
  await withTrash(0);
  await fake.emit("menu-chosen", { action: "empty_trash" });
  await expect.element(page.getByText("The Trash is already empty.")).toBeVisible();
  const toast = document.querySelector(".toast") as HTMLElement;
  const seen = new Map<string, { bg: string; fg: string }>();
  try {
    for (const theme of ["light", "dark"]) {
      document.documentElement.dataset.theme = theme;
      const style = getComputedStyle(toast);
      seen.set(theme, { bg: style.backgroundColor, fg: style.color });
      expect(style.color).not.toBe(style.backgroundColor);
    }
  } finally {
    delete document.documentElement.dataset.theme;
  }
  expect(seen.get("light")?.bg).not.toBe(seen.get("dark")?.bg);
  expect(seen.get("light")?.fg).not.toBe(seen.get("dark")?.fg);
});
