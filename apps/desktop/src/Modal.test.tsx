import { useState } from "react";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Modal } from "./Modal";

let setWorking: (value: boolean) => void = () => {};

function Harness({ onCancel = () => {} }) {
  const [open, setOpen] = useState(false);
  const [working, setWork] = useState(false);
  setWorking = setWork;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Opener
      </button>
      <button type="button">Outside</button>
      {open ? (
        <Modal
          title="Sample"
          onCancel={() => {
            onCancel();
            setOpen(false);
          }}
        >
          <button type="button">First</button>
          <button type="button" data-autofocus disabled={working}>
            Middle
          </button>
          <button type="button">Last</button>
        </Modal>
      ) : null}
    </>
  );
}

const focused = () => document.activeElement?.textContent;

async function openIt() {
  await userEvent.click(page.getByRole("button", { name: "Opener" }));
  await expect.element(page.getByRole("dialog", { name: "Sample" })).toBeVisible();
}

test("focus starts on the autofocus button and Tab wraps both ways", async () => {
  render(<Harness />);
  await openIt();
  expect(focused()).toBe("Middle");
  await userEvent.keyboard("{Tab}");
  expect(focused()).toBe("Last");
  await userEvent.keyboard("{Tab}");
  expect(focused()).toBe("First");
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  expect(focused()).toBe("Last");
});

test("focus pulled outside the dialog comes back", async () => {
  render(<Harness />);
  await openIt();
  page.getByRole("button", { name: "Outside" }).element().focus();
  expect(document.activeElement?.closest("[role=dialog]")).not.toBeNull();
});

test("Escape cancels and focus returns to the opener", async () => {
  let cancelled = 0;
  render(<Harness onCancel={() => cancelled++} />);
  await openIt();
  await userEvent.keyboard("{Escape}");
  expect(cancelled).toBe(1);
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  expect(focused()).toBe("Opener");
});

test("Escape cancels even when focus sits on the page behind", async () => {
  let cancelled = 0;
  render(<Harness onCancel={() => cancelled++} />);
  await openIt();
  (document.activeElement as HTMLElement).blur();
  expect(document.activeElement).toBe(document.body);
  await userEvent.keyboard("{Escape}");
  expect(cancelled).toBe(1);
});

test("a focused button that becomes disabled hands focus to the dialog", async () => {
  render(<Harness />);
  await openIt();
  expect(focused()).toBe("Middle");
  setWorking(true);
  await expect.poll(() => document.activeElement?.getAttribute("role")).toBe("dialog");
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});

test("Tab with nothing focusable keeps focus on the dialog", async () => {
  render(
    <Modal title="Sample" onCancel={() => {}}>
      <p>Nothing to press</p>
    </Modal>,
  );
  await expect.element(page.getByRole("dialog", { name: "Sample" })).toBeVisible();
  await userEvent.keyboard("{Tab}");
  expect(document.activeElement?.getAttribute("role")).toBe("dialog");
});
