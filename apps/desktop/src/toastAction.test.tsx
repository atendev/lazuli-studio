import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import { ToastLayer, useToast } from "./Toast";

function Harness({ run }: { run: () => void }) {
  const { toast, show, dismiss } = useToast();
  return (
    <>
      <button type="button" onClick={() => show("Moved to the Trash.", { label: "Undo", run })}>
        trigger
      </button>
      <button type="button" onClick={() => show("Plain notice.")}>
        plain
      </button>
      <ToastLayer toast={toast} onDismiss={dismiss} />
    </>
  );
}

test("an action toast shows its button and stays past the auto-dismiss time", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    await render(<Harness run={vi.fn()} />);
    await page.getByRole("button", { name: "trigger" }).click();
    await expect.element(page.getByRole("button", { name: "Undo" })).toBeVisible();
    await vi.advanceTimersByTimeAsync(60_000);
    await expect.element(page.getByText("Moved to the Trash.")).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

test("the action runs its callback once and closes the toast", async () => {
  const run = vi.fn();
  await render(<Harness run={run} />);
  await page.getByRole("button", { name: "trigger" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  expect(run).toHaveBeenCalledTimes(1);
  expect(document.querySelector(".toast")).toBeNull();
});

test("Dismiss closes the toast without running the action", async () => {
  const run = vi.fn();
  await render(<Harness run={run} />);
  await page.getByRole("button", { name: "trigger" }).click();
  await page.getByRole("button", { name: "Dismiss" }).click();
  expect(run).not.toHaveBeenCalled();
  expect(document.querySelector(".toast")).toBeNull();
});

test("the keyboard reaches the action, Enter runs it, Escape dismisses", async () => {
  const run = vi.fn();
  await render(<Harness run={run} />);
  const trigger = page.getByRole("button", { name: "trigger" }).element() as HTMLElement;
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  const undo = page.getByRole("button", { name: "Undo" }).element() as HTMLElement;
  for (let i = 0; i < 10 && document.activeElement !== undo; i++) await userEvent.tab();
  expect(document.activeElement).toBe(undo);
  await userEvent.keyboard("{Escape}");
  expect(document.querySelector(".toast")).toBeNull();
  expect(run).not.toHaveBeenCalled();
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  const again = page.getByRole("button", { name: "Undo" }).element() as HTMLElement;
  again.focus();
  await userEvent.keyboard("{Enter}");
  expect(run).toHaveBeenCalledTimes(1);
});

test("a text-only toast still auto-dismisses and has no buttons", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    await render(<Harness run={vi.fn()} />);
    await page.getByRole("button", { name: "plain" }).click();
    await expect.element(page.getByText("Plain notice.")).toBeVisible();
    expect(document.querySelectorAll(".toast button")).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(5001);
    await vi.waitFor(() => expect(document.querySelector(".toast")).toBeNull());
  } finally {
    vi.useRealTimers();
  }
});

test("a plain toast replaces an action toast and goes back to auto-dismiss", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    await render(<Harness run={vi.fn()} />);
    await page.getByRole("button", { name: "trigger" }).click();
    await page.getByRole("button", { name: "plain" }).click();
    expect(document.querySelectorAll(".toast button")).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(5001);
    await vi.waitFor(() => expect(document.querySelector(".toast")).toBeNull());
  } finally {
    vi.useRealTimers();
  }
});

test("the action toast reads light and dark tokens and the themes differ", async () => {
  await render(<Harness run={vi.fn()} />);
  await page.getByRole("button", { name: "trigger" }).click();
  const toast = document.querySelector(".toast") as HTMLElement;
  const undo = toast.querySelector(".btn") as HTMLElement;
  const seen = new Map<string, string[]>();
  try {
    for (const theme of ["light", "dark"]) {
      document.documentElement.dataset.theme = theme;
      const t = getComputedStyle(toast);
      const b = getComputedStyle(undo);
      expect(b.color).not.toBe(t.backgroundColor);
      seen.set(theme, [t.backgroundColor, b.color]);
    }
  } finally {
    delete document.documentElement.dataset.theme;
  }
  expect(seen.get("light")?.[0]).not.toBe(seen.get("dark")?.[0]);
  expect(seen.get("light")?.[1]).not.toBe(seen.get("dark")?.[1]);
});
