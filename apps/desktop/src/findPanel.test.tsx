import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import { EditorPane } from "./EditorPane";
import { type DocumentApi, EditorController, SAVE_DELAY_MS } from "./editorController";
import { countLabel } from "./findPanel";

const MOD = /Mac/i.test(navigator.platform) ? "Meta" : "Control";
const TEXT = "lantern one\nLantern two\nxx lantern three";

function setup(text = TEXT, size = { width: 420, height: 300 }) {
  const api: DocumentApi = {
    open: vi.fn(async () => ({ text, hash: "h0" })),
    save: vi.fn(async () => ({ result: "Saved" as const, hash: "h1" })),
    close: vi.fn(async () => null),
    resolve: vi.fn(async () => ({ result: "Missing" as const })),
    recreate: vi.fn(async () => ({ text: "", hash: "h-r" })),
    snapshot: vi.fn(async () => null),
  };
  const controller = new EditorController(api);
  return { api, controller, size };
}

async function mount(s: ReturnType<typeof setup>) {
  await render(
    <div style={{ ...s.size, display: "flex", flexDirection: "column" }}>
      <EditorPane controller={s.controller} />
    </div>,
  );
  expect(await s.controller.show("a")).toEqual({ ok: true });
  await userEvent.click(page.getByRole("textbox", { name: "Document text" }));
  await userEvent.keyboard(`{${MOD}>}{Home}{/${MOD}}`);
}

const findBox = () => page.getByRole("textbox", { name: "Find" });
const replaceBox = () => page.getByRole("textbox", { name: "Replace with" });
const card = () => page.getByRole("search");
const countText = () => card().element().querySelector(".lz-find-count")?.textContent;
const selectedMatch = () => document.querySelector(".cm-searchMatch-selected");
const docText = (c: EditorController) => c.text();

async function selectFirstWord() {
  await userEvent.keyboard(`{Shift>}{ArrowRight>7/}{/Shift}`);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

test("Ctrl+F opens the card with the selection as the query and the find field focused", async () => {
  const s = setup();
  await mount(s);
  await selectFirstWord();
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await expect.element(findBox()).toHaveValue("lantern");
  expect(document.activeElement).toBe(findBox().element());
  expect(countText()).toBe("1 of 3");
});

test("next and previous wrap, and Enter and Shift+Enter in the field do the same", async () => {
  const s = setup();
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await userEvent.keyboard("lantern");
  expect(countText()).toBe("1 of 3");
  await userEvent.click(page.getByRole("button", { name: "Next match" }));
  expect(countText()).toBe("2 of 3");
  await userEvent.click(page.getByRole("button", { name: "Next match" }));
  await userEvent.click(page.getByRole("button", { name: "Next match" }));
  expect(countText()).toBe("1 of 3");
  await userEvent.click(page.getByRole("button", { name: "Previous match" }));
  expect(countText()).toBe("3 of 3");
  await userEvent.click(findBox());
  await userEvent.keyboard("{Enter}");
  expect(countText()).toBe("1 of 3");
  await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
  expect(countText()).toBe("3 of 3");
});

test("match case narrows the matches and the toggle reports its state", async () => {
  const s = setup();
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await userEvent.keyboard("Lantern");
  expect(countText()).toBe("1 of 3");
  const toggle = page.getByRole("button", { name: "Match case" });
  await expect.element(toggle).toHaveAttribute("aria-pressed", "false");
  await userEvent.click(toggle);
  await expect.element(toggle).toHaveAttribute("aria-pressed", "true");
  expect(countText()).toBe("1 of 1");
});

test("a query with no match says No matches and marks the field", async () => {
  const s = setup();
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await userEvent.keyboard("zzz");
  expect(countText()).toBe("No matches");
  expect(card().element().querySelector(".lz-find-bad")).not.toBeNull();
  expect(countLabel({ total: 0, index: null, capped: false }, false)).toBe("");
});

test("replace and replace all are single undo steps", async () => {
  const s = setup();
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}h{/${MOD}}`);
  expect(document.activeElement).toBe(replaceBox().element());
  await userEvent.click(findBox());
  await userEvent.keyboard("lantern");
  await userEvent.click(replaceBox());
  await userEvent.keyboard("beacon");
  await userEvent.click(page.getByRole("button", { name: "Replace", exact: true }));
  expect(docText(s.controller)).toBe("beacon one\nLantern two\nxx lantern three");
  s.controller.undo();
  expect(docText(s.controller)).toBe(TEXT);
  await userEvent.click(page.getByRole("button", { name: "Replace all" }));
  expect(docText(s.controller)).toBe("beacon one\nbeacon two\nxx beacon three");
  s.controller.undo();
  expect(docText(s.controller)).toBe(TEXT);
});

test("a replace marks the Document edited and auto-save sends the replaced text", async () => {
  const s = setup();
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}h{/${MOD}}`);
  await userEvent.click(findBox());
  await userEvent.keyboard("two");
  await userEvent.click(replaceBox());
  await userEvent.keyboard("2");
  await userEvent.click(page.getByRole("button", { name: "Replace all" }));
  expect(s.controller.getSnapshot().saveState).toBe("edited");
  await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
  expect(s.api.save).toHaveBeenCalledWith("a", "h0", "lantern one\nLantern 2\nxx lantern three");
});

test("matches inside markers are found and selected, so the source shows", async () => {
  const s = setup("a **lantern** b and `lantern` c");
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await userEvent.keyboard("lantern");
  expect(countText()).toBe("1 of 2");
  expect(selectedMatch()?.textContent).toBe("lantern");
  await userEvent.click(page.getByRole("button", { name: "Next match" }));
  expect(countText()).toBe("2 of 2");
});

test("Escape closes the card and returns focus to the editor", async () => {
  const s = setup();
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await userEvent.keyboard("lantern");
  await userEvent.keyboard("{Escape}");
  expect(document.querySelector(".lz-find")).toBeNull();
  expect(document.activeElement).toBe(
    page.getByRole("textbox", { name: "Document text" }).element(),
  );
});

test("Edit > Find and Edit > Replace open the same card", async () => {
  const s = setup();
  await mount(s);
  s.controller.openFind(false);
  expect(document.activeElement).toBe(findBox().element());
  expect(document.querySelector<HTMLElement>(".lz-find-replace-row")?.hidden).toBe(true);
  s.controller.openFind(true);
  expect(document.activeElement).toBe(replaceBox().element());
  await expect.element(replaceBox()).toBeVisible();
});

function clear(a: Element, b: Element) {
  const x = a.getBoundingClientRect();
  const y = b.getBoundingClientRect();
  return x.right <= y.left || x.left >= y.right || x.bottom <= y.top || x.top >= y.bottom;
}

function clearOfCardNow() {
  const hit = selectedMatch();
  return hit !== null && clear(hit, card().element());
}

test("the card never covers the current match in a long Document", async () => {
  const lines = Array.from({ length: 80 }, (_, i) =>
    i % 25 === 0 ? `line ${i} lantern` : `line ${i} filler text to fill the line`,
  );
  vi.useRealTimers();
  const s = setup(lines.join("\n"));
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await userEvent.keyboard("lantern");
  for (let i = 0; i < 5; i++) {
    await expect.poll(() => clearOfCardNow()).toBe(true);
    await userEvent.click(page.getByRole("button", { name: "Next match" }));
  }
});

test("the card never covers the current match in a short Document that cannot scroll", async () => {
  vi.useRealTimers();
  const s = setup("lantern");
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await userEvent.keyboard("lantern");
  await expect.poll(() => clearOfCardNow()).toBe(true);
});

test("the card is themed from the tokens, so it differs in light and dark and keeps its text readable", async () => {
  const s = setup();
  await mount(s);
  await userEvent.keyboard(`{${MOD}>}f{/${MOD}}`);
  await expect.element(card()).toBeVisible();
  const read = (theme: "light" | "dark") => {
    document.documentElement.dataset.theme = theme;
    const wrapper = document.querySelector(".cm-panels-top") as HTMLElement;
    const style = getComputedStyle(wrapper);
    return { bg: style.backgroundColor, text: getComputedStyle(findBox().element()).color };
  };
  try {
    const light = read("light");
    const dark = read("dark");
    expect(light.bg).not.toBe(dark.bg);
    expect(light.text).not.toBe(dark.text);
    expect(light.bg).not.toBe("rgba(0, 0, 0, 0)");
    expect(dark.bg).not.toBe("rgba(0, 0, 0, 0)");
  } finally {
    delete document.documentElement.dataset.theme;
  }
});
