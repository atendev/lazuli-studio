import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "../../../design-system/tokens.css";
import "./styles.css";
import * as fake from "./test-support/fakeBindings";

vi.mock("./bindings", async () => {
  const m = await import("./test-support/fakeBindings");
  return { commands: m.commands, events: m.events };
});
const closeWindow = vi.hoisted(() => vi.fn());
const setWindowTitle = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ close: closeWindow, setTitle: setWindowTitle }),
}));
vi.mock("./native", () => ({
  chooseFolder: (title: string) => fake.chooseFolder(title),
  homeFolder: () => fake.homeFolder(),
}));

import { App } from "./App";

beforeEach(() => {
  fake.resetFakes();
  closeWindow.mockClear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.removeProperty("--lz-ms-size");
});

afterEach(() => {
  window.history.replaceState(
    null,
    "",
    window.location.pathname.replace(/\/(about|shortcuts)$/, "") || "/",
  );
});

const theme = () => document.documentElement.getAttribute("data-theme");
const zoomVar = () => document.documentElement.style.getPropertyValue("--lz-ms-size");

test("the start screen lists recent Projects and offers New project and Open project", async () => {
  fake.commands.recentProjects.mockResolvedValue(["/home/a/Writing/My Novel", "/home/a/Other"]);
  render(<App />);
  await expect.element(page.getByRole("button", { name: "New project…" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Open project…" })).toBeVisible();
  await expect.element(page.getByText("My Novel")).toBeVisible();
  await expect.element(page.getByText("/home/a/Writing")).toBeVisible();
  await expect.element(page.getByText("Other", { exact: true })).toBeVisible();
});

test("the start screen says so when there are no recent Projects", async () => {
  render(<App />);
  await expect.element(page.getByText("No projects yet. Start with New project…")).toBeVisible();
});

test("on load the window asks for its Project and the launch report", async () => {
  render(<App />);
  await expect.element(page.getByRole("button", { name: "New project…" })).toBeVisible();
  expect(fake.commands.windowProject).toHaveBeenCalledOnce();
  expect(fake.commands.launchReport).toHaveBeenCalledOnce();
});

test("a window that already holds a Project shows the shell and its name", async () => {
  fake.commands.windowProject.mockResolvedValue(fake.aProject("My Novel"));
  render(<App />);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await expect.element(page.getByText("No Document open")).toBeVisible();
  await expect
    .element(page.getByText("Pick a Document in the Binder to start writing."))
    .toBeVisible();
  await vi.waitFor(() => expect(document.title).toBe("My Novel"));
  await vi.waitFor(() => expect(setWindowTitle).toHaveBeenLastCalledWith("My Novel"));
});

const DESKTOP = [255, 0, 255];

/** Reads painted colours along the bottom row of an element, at each distance from its left edge. */
async function bottomRow(element: Element, xs: number[]) {
  const image = new Image();
  image.src = `data:image/png;base64,${await page.screenshot({ element, save: false })}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const paint = canvas.getContext("2d") as CanvasRenderingContext2D;
  paint.drawImage(image, 0, 0);
  return xs.map((x) => [...paint.getImageData(x, image.height - 1, 1, 1).data.slice(0, 3)]);
}

test.each([
  ["start screen", ".start", "/", null],
  ["Project window", ".window", "/", "My Novel"],
  ["About window", ".about", "/about", null],
  ["Keyboard Shortcuts window", ".shortcuts", "/shortcuts", null],
])("the desktop shows through the rounded corners of the %s", async (_, screen, path, project) => {
  if (project) fake.commands.windowProject.mockResolvedValue(fake.aProject(project));
  if (path !== "/") window.history.replaceState(null, "", path);
  render(
    <div data-testid="desktop" style={{ height: 320, background: `rgb(${DESKTOP})` }}>
      <App />
    </div>,
  );
  await expect.poll(() => document.querySelector(screen)).not.toBeNull();
  const desktop = page.getByTestId("desktop").element();
  const [left, inside, right] = await bottomRow(desktop, [1, 20, desktop.clientWidth - 2]);
  expect(left).toEqual(DESKTOP);
  expect(right).toEqual(DESKTOP);
  expect(inside).not.toEqual(DESKTOP);
});

test("no rounded clip sits over the editor, where WebKit would shade every pixel of a scroll", async () => {
  fake.commands.windowProject.mockResolvedValue(fake.aProject("My Novel"));
  render(<App />);
  await expect.element(page.getByText("No Document open")).toBeVisible();
  const roundedClips: string[] = [];
  for (let at = document.querySelector(".pane"); at; at = at.parentElement) {
    const { overflow, borderRadius } = getComputedStyle(at);
    if (overflow !== "visible" && borderRadius !== "0px") roundedClips.push(at.className);
  }
  expect(roundedClips).toEqual([]);
});

test("New project opens the dialog at the home folder with no picker first", async () => {
  fake.commands.projectCreate.mockResolvedValue({
    kind: "opened",
    view: fake.aProject("My Novel"),
  });
  render(<App />);
  await page.getByRole("button", { name: "New project…" }).click();
  await expect.element(page.getByRole("textbox", { name: "Location" })).toHaveValue("/home/a");
  expect(fake.chooseFolder).not.toHaveBeenCalled();
  await page.getByRole("textbox", { name: "Name" }).fill("My Novel");
  await page.getByRole("button", { name: "Create" }).click();
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  expect(fake.commands.projectCreate).toHaveBeenCalledWith("/home/a", "My Novel");
  await vi.waitFor(() => expect(document.title).toBe("My Novel"));
});

test("New project: Choose… moves the location and Create makes the Project there", async () => {
  fake.chooseFolder.mockResolvedValue("/home/a/Writing");
  fake.commands.projectCreate.mockResolvedValue({
    kind: "opened",
    view: fake.aProject("My Novel"),
  });
  render(<App />);
  await page.getByRole("button", { name: "New project…" }).click();
  await page.getByRole("button", { name: "Choose…" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Location" }))
    .toHaveValue("/home/a/Writing");
  await page.getByRole("textbox", { name: "Name" }).fill("My Novel");
  await page.getByRole("button", { name: "Create" }).click();
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  expect(fake.commands.projectCreate).toHaveBeenCalledWith("/home/a/Writing", "My Novel");
});

test.each([
  ["a chosen folder", "/mnt/books", 1],
  ["a cancelled picker", null, 0],
])("New project with no home folder asks for one: %s", async (_, picked, dialogs) => {
  fake.homeFolder.mockRejectedValue(new Error("no home"));
  fake.chooseFolder.mockResolvedValue(picked);
  render(<App />);
  await page.getByRole("button", { name: "New project…" }).click();
  await vi.waitFor(() => expect(fake.chooseFolder).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(page.getByRole("dialog").elements()).toHaveLength(dialogs));
});

test.each([
  ["NotAProject", "This folder isn’t a Lazuli project"],
  ["Damaged", "Lazuli can’t read this project"],
  ["FormatTooNew", "This project needs a newer Lazuli"],
])("opening a %s folder shows its open failed dialog", async (kind, title) => {
  fake.chooseFolder.mockResolvedValue("/tmp/plain");
  fake.commands.projectOpen.mockRejectedValue({ kind });
  render(<App />);
  await page.getByRole("button", { name: "Open project…" }).click();
  await expect.element(page.getByRole("dialog", { name: title })).toBeVisible();
  expect(fake.commands.projectOpen).toHaveBeenCalledWith("/tmp/plain");
  await page.getByRole("button", { name: "OK" }).click();
  expect(page.getByRole("dialog").elements()).toHaveLength(0);
});

test("a recent Project that fails to open shows the dialog", async () => {
  fake.commands.recentProjects.mockResolvedValue(["/home/a/Gone"]);
  fake.commands.projectOpen.mockRejectedValue({ kind: "NotAProject" });
  render(<App />);
  await page.getByRole("button", { name: /Gone/ }).click();
  await expect
    .element(page.getByRole("dialog", { name: "This folder isn’t a Lazuli project" }))
    .toBeVisible();
});

test("the launch report and the open_failed event each show a dialog", async () => {
  fake.commands.launchReport.mockResolvedValue([{ path: "/tmp/old", error: { kind: "Damaged" } }]);
  render(<App />);
  await expect
    .element(page.getByRole("dialog", { name: "Lazuli can’t read this project" }))
    .toBeVisible();
  await expect.element(page.getByText("/tmp/old")).toBeVisible();
  await page.getByRole("button", { name: "OK" }).click();
  await vi.waitFor(() => expect(fake.listenerCount("open-failed")).toBe(1));
  await fake.emit("open-failed", {
    failure: { path: "/tmp/new", error: { kind: "FormatTooNew" } },
  });
  await expect
    .element(page.getByRole("dialog", { name: "This project needs a newer Lazuli" }))
    .toBeVisible();
});

test("a launch report that is emptied by the first read still shows under StrictMode", async () => {
  fake.commands.launchReport
    .mockResolvedValueOnce([{ path: "/tmp/gone", error: { kind: "NotAProject" } }])
    .mockResolvedValue([]);
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  await expect
    .element(page.getByRole("dialog", { name: "This folder isn’t a Lazuli project" }))
    .toBeVisible();
  await expect.element(page.getByText("/tmp/gone")).toBeVisible();
});

test("new_project_requested opens the New project dialog at that folder", async () => {
  render(<App />);
  await vi.waitFor(() => expect(fake.listenerCount("new-project-requested")).toBe(1));
  await fake.emit("new-project-requested", { parentDir: "/home/a/Writing" });
  await expect.element(page.getByRole("dialog", { name: "New project" })).toBeVisible();
  await expect
    .element(page.getByRole("textbox", { name: "Location" }))
    .toHaveValue("/home/a/Writing");
});

test("project_attached swaps the start screen for the shell", async () => {
  render(<App />);
  await expect.element(page.getByRole("button", { name: "New project…" })).toBeVisible();
  await vi.waitFor(() => expect(fake.listenerCount("project-attached")).toBe(1));
  fake.commands.windowProject.mockResolvedValue(fake.aProject("Attached"));
  await fake.emit("project-attached", null);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
});

test("action_failed shows its dialog", async () => {
  render(<App />);
  await vi.waitFor(() => expect(fake.listenerCount("action-failed")).toBe(1));
  await fake.emit("action-failed", { error: { kind: "Io", message: "disk full" } });
  await expect.element(page.getByRole("dialog", { name: "That didn’t work" })).toBeVisible();
});

test("the Hide Binder menu action hides and shows the Binder column", async () => {
  fake.commands.windowProject.mockResolvedValue(fake.aProject());
  render(<App />);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await vi.waitFor(() => expect(fake.listenerCount("menu-chosen")).toBe(2));
  await fake.emit("menu-chosen", { action: "hide_binder" });
  await vi.waitFor(() =>
    expect(page.getByRole("complementary", { name: "Binder" }).elements()).toHaveLength(0),
  );
  await fake.emit("menu-chosen", { action: "hide_binder" });
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
});

/** Sends a key to whatever has focus, the way the browser would. */
async function key(name: string, ctrlKey = false) {
  const target = document.activeElement ?? document.body;
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: name, ctrlKey, bubbles: true, cancelable: true }),
  );
  await new Promise<void>((r) => setTimeout(r, 40));
}

/** The shell answers `menu_invoke` with the item's `menu-chosen` event, as `Shell::menu_invoke_in` does. */
function shellAnswersMenuInvoke() {
  fake.commands.menuInvoke.mockImplementation(async (id: string) => {
    const action = { focus_mode: "focus_mode", hide_binder: "hide_binder" }[id];
    if (action) await fake.emit("menu-chosen", { action });
    return null;
  });
}

test("in focus mode F11 leaves it, and F11 again enters it", async () => {
  shellAnswersMenuInvoke();
  fake.commands.windowProject.mockResolvedValue(fake.aProject());
  render(<App />);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await vi.waitFor(() => expect(fake.listenerCount("menu-chosen")).toBe(2));
  await key("F11");
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(true));
  await vi.waitFor(() => expect(document.querySelector('[data-focus="on"]')).not.toBeNull());
  await key("F11");
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(false));
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  expect(document.querySelector('[data-focus="on"]')).toBeNull();
  await key("F11");
  await vi.waitFor(() => expect(fake.commands.focusModeSet).toHaveBeenLastCalledWith(true));
});

test("in focus mode Ctrl+\\ still hides the Binder for when focus mode ends", async () => {
  shellAnswersMenuInvoke();
  fake.commands.windowProject.mockResolvedValue(fake.aProject());
  render(<App />);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
  await vi.waitFor(() => expect(fake.listenerCount("menu-chosen")).toBe(2));
  await key("F11");
  await vi.waitFor(() => expect(document.querySelector('[data-focus="on"]')).not.toBeNull());
  fake.commands.menuInvoke.mockClear();
  await key("\\", true);
  await vi.waitFor(() => expect(fake.commands.menuInvoke).toHaveBeenCalledWith("hide_binder"));
  await key("F11");
  await vi.waitFor(() => expect(document.querySelector('[data-focus="on"]')).toBeNull());
  expect(page.getByRole("complementary", { name: "Binder" }).elements()).toHaveLength(0);
  await key("\\", true);
  await expect.element(page.getByRole("complementary", { name: "Binder" })).toBeVisible();
});

test("theme: System leaves the page to the OS, Light and Dark override it", async () => {
  fake.commands.prefsGet.mockResolvedValue({ theme: "system", zoom: null });
  render(<App />);
  await vi.waitFor(() => expect(fake.listenerCount("prefs-changed")).toBe(1));
  expect(theme()).toBeNull();
  await fake.emit("prefs-changed", { theme: "dark", zoom: null });
  expect(theme()).toBe("dark");
  await fake.emit("prefs-changed", { theme: "light", zoom: null });
  expect(theme()).toBe("light");
  await fake.emit("prefs-changed", { theme: "system", zoom: null });
  expect(theme()).toBeNull();
});

test("theme: the saved pref is applied on load", async () => {
  fake.commands.prefsGet.mockResolvedValue({ theme: "dark", zoom: null });
  render(<App />);
  await vi.waitFor(() => expect(theme()).toBe("dark"));
});

test("theme: Light and Dark give different page colours", async () => {
  fake.commands.windowProject.mockResolvedValue(fake.aProject());
  render(<App />);
  const shell = page.getByRole("complementary", { name: "Binder" });
  await expect.element(shell).toBeVisible();
  const colour = () =>
    getComputedStyle(document.querySelector(".frame") ?? document.body).backgroundColor;
  await fake.emit("prefs-changed", { theme: "light", zoom: null });
  const light = colour();
  await fake.emit("prefs-changed", { theme: "dark", zoom: null });
  await vi.waitFor(() => expect(colour()).not.toBe(light));
});

test("theme: a prefs_changed event updates a second mounted window", async () => {
  const first = await render(<App />);
  const second = await render(<App />);
  await vi.waitFor(() => expect(fake.listenerCount("prefs-changed")).toBe(2));
  await fake.emit("prefs-changed", { theme: "dark", zoom: 1.25 });
  expect(theme()).toBe("dark");
  expect(zoomVar()).toBe("22.5px");
  await first.unmount();
  await second.unmount();
  expect(fake.listenerCount("prefs-changed")).toBe(0);
});

test("zoom changes only the editor text size and the saved zoom is applied on load", async () => {
  fake.commands.prefsGet.mockResolvedValue({ theme: "system", zoom: 1.5 });
  render(<App />);
  await vi.waitFor(() => expect(zoomVar()).toBe("27px"));
  expect(document.documentElement.style.length).toBe(1);
  expect(theme()).toBeNull();
});

test("the /about route shows the About content with the version", async () => {
  window.history.replaceState(null, "", "/about");
  render(<App />);
  await expect.element(page.getByRole("heading", { name: "Lazuli" })).toBeVisible();
  await expect.element(page.getByTestId("version")).toHaveTextContent("Version 9.9.9");
  expect(page.getByRole("button", { name: "New project…" }).elements()).toHaveLength(0);
});

test("About says the version is unknown when it cannot be read", async () => {
  fake.commands.appVersion.mockRejectedValue(new Error("no"));
  window.history.replaceState(null, "", "/about");
  render(<App />);
  await expect.element(page.getByTestId("version")).toHaveTextContent("Version unknown");
});

test("About has a Close button, and its version text can be selected", async () => {
  window.history.replaceState(null, "", "/about");
  render(<App />);
  await expect.element(page.getByTestId("version")).toHaveTextContent("Version 9.9.9");
  expect(getComputedStyle(page.getByTestId("version").element()).userSelect).toBe("text");
  await page.getByRole("main").getByRole("button", { name: "Close" }).click();
  await vi.waitFor(() => expect(closeWindow).toHaveBeenCalledOnce());
});

test("the /shortcuts route shows the groups and their keys", async () => {
  window.history.replaceState(null, "", "/shortcuts");
  render(<App />);
  await expect
    .element(page.getByRole("heading", { level: 1, name: "Keyboard shortcuts" }))
    .toBeVisible();
  expect(page.getByRole("heading", { name: "Formatting" }).elements()).toHaveLength(0);
  await expect.element(page.getByText(/^Select text first\./)).toBeVisible();
  await expect.element(page.getByRole("heading", { name: "Inline" })).toBeVisible();
  await expect.element(page.getByRole("heading", { name: "Blocks" })).toBeVisible();
  await expect.element(page.getByRole("heading", { name: "Lists" })).toBeVisible();
  await expect.element(page.getByText("Bold italic", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Heading 1 to 6", { exact: true })).toBeVisible();
  expect(page.getByRole("button", { name: "New project…" }).elements()).toHaveLength(0);
});

test("Escape closes the Keyboard Shortcuts window", async () => {
  window.history.replaceState(null, "", "/shortcuts");
  render(<App />);
  await expect.element(page.getByRole("heading", { name: "Inline" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(closeWindow).toHaveBeenCalledOnce());
});
