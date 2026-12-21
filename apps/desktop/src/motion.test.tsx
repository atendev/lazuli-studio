import { afterEach, expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import "./binder.css";
import type { Snapshot } from "./editorController";
import { Modal } from "./Modal";
import { StatusBar } from "./StatusBar";

declare module "vitest/browser" {
  interface BrowserCommands {
    reducedMotion: (on: boolean) => Promise<void>;
  }
}

const reduce = (on: boolean) => commands.reducedMotion(on);
const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const css = (el: Element) => getComputedStyle(el);

afterEach(() => reduce(false));

const editor = (saveState: Snapshot["saveState"]): Snapshot => ({
  id: "d1",
  saveState,
  words: 3,
  error: null,
  conflict: false,
  missing: false,
  working: false,
  outsideError: null,
  failure: null,
});

test("the dialog and its scrim enter on the motion tokens", async () => {
  await render(
    <Modal title="Sample" onCancel={() => {}}>
      <button type="button">Ok</button>
    </Modal>,
  );
  const dialog = page.getByRole("dialog").element();
  const scrim = dialog.parentElement as HTMLElement;
  expect(css(dialog).transitionProperty).toBe("opacity, transform");
  expect(css(dialog).transitionDuration).toBe("0.16s, 0.16s");
  expect(css(scrim).transitionProperty).toBe("opacity");
  expect(css(scrim).transitionDuration).toBe("0.1s");
  expect(css(scrim).backgroundColor).toBe("rgba(10, 12, 16, 0.42)");
});

test("the scrim token is darker in the dark theme", async () => {
  document.documentElement.dataset.theme = "dark";
  try {
    expect(token("--lz-scrim")).toBe("rgba(0, 0, 0, 0.55)");
  } finally {
    delete document.documentElement.dataset.theme;
  }
});

test("a dialog stays interactive while it enters", async () => {
  await render(
    <Modal title="Sample" onCancel={() => {}}>
      <button type="button">Ok</button>
    </Modal>,
  );
  const dialog = page.getByRole("dialog").element();
  expect(css(dialog).pointerEvents).toBe("auto");
  expect(css(dialog.parentElement as Element).pointerEvents).toBe("auto");
});

test("reduced motion zeroes the durations and the enter scale", async () => {
  expect(token("--lz-scale-enter")).toBe("0.96");
  await reduce(true);
  expect(token("--lz-scale-enter")).toBe("1");
  expect(token("--lz-duration-base")).toBe("0ms");
  await render(
    <Modal title="Sample" onCancel={() => {}}>
      <button type="button">Ok</button>
    </Modal>,
  );
  const dialog = page.getByRole("dialog").element();
  expect(css(dialog).transitionDuration).toBe("0s, 0s");
});

test("the Binder chevron turns on the fast token and reduced motion stops it", async () => {
  await render(<span className="chev open" data-testid="c" />);
  const chev = page.getByTestId("c").element();
  expect(css(chev).transitionProperty).toBe("transform");
  expect(css(chev).transitionDuration).toBe("0.1s");
  await reduce(true);
  expect(css(chev).transitionDuration).toBe("0s");
});

test("the link note fades while it is leaving and keeps its text", async () => {
  const props = { focused: false, hint: false, editing: true, editor: editor("saved") };
  const view = await render(<StatusBar {...props} linkNote="Link not found" />);
  const note = page.getByRole("status").element();
  expect(css(note).transitionDuration).toBe("0.24s");
  expect(css(note).opacity).toBe("1");
  await view.rerender(<StatusBar {...props} linkNote="Link not found" noteLeaving />);
  await expect.poll(() => css(note).opacity, { timeout: 2000 }).toBe("0");
  expect(note.textContent).toBe("Link not found");
});

test("a failed or conflicted save colours the status text", async () => {
  const props = { focused: false, hint: false, editing: true, linkNote: null };
  const view = await render(<StatusBar {...props} editor={editor("failed")} />);
  const status = page.getByRole("status").element();
  const probe = (name: string) => {
    const el = document.createElement("i");
    el.style.color = `var(${name})`;
    document.body.append(el);
    const color = css(el).color;
    el.remove();
    return color;
  };
  expect(css(status).color).toBe(probe("--lz-danger"));
  await view.rerender(<StatusBar {...props} editor={editor("conflict")} />);
  expect(css(status).color).toBe(probe("--lz-warning"));
  await view.rerender(<StatusBar {...props} editor={editor("saved")} />);
  expect(css(status).color).toBe(probe("--lz-text-secondary"));
});
