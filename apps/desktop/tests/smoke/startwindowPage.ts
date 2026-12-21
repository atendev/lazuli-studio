// Page-side helpers for startwindow.spec.ts. They run inside the app's webview through
// `browser.execute` and `browser.executeAsync`, so each one is self-contained. The Playwright check
// against the mocked UI imports this same file, so the selectors are proved before the suite runs
// in CI.

export type Outcome = { ok: boolean; value?: unknown; error?: unknown };

/**
 * Calls a Rust command the way the app's own bindings do and reports the answer or the rejection.
 * The menu's Theme items and the folder picker reach the same Rust functions, but a native
 * folder dialog cannot be driven over WebDriver, so the spec calls the command directly.
 *
 * The outcome goes back as one JSON string, and `parseOutcome` reads it. A rejection is an object
 * (the CoreErrorDto, `{ kind: "NotAProject", ... }`), and WebKitWebDriver fails a script with
 * "[object Object]" when it has to carry one back; a string it carries as is.
 */
export const invokeCommand = (
  command: string,
  args: Record<string, unknown>,
  done: (outcome: string) => void,
): void => {
  const internals = (
    window as unknown as {
      __TAURI_INTERNALS__: {
        invoke: (cmd: string, args: Record<string, unknown>) => Promise<unknown>;
      };
    }
  ).__TAURI_INTERNALS__;
  const pack = (ok: boolean, answer: unknown): string => {
    try {
      return JSON.stringify(ok ? { ok, value: answer ?? null } : { ok, error: answer ?? null });
    } catch {
      return JSON.stringify({ ok, error: String(answer) });
    }
  };
  internals.invoke(command, args).then(
    (value) => done(pack(true, value)),
    (error) => done(pack(false, error)),
  );
};

/** Reads the string `invokeCommand` returns. */
export const parseOutcome = (packed: string): Outcome => JSON.parse(packed) as Outcome;

export type Look = {
  /** The data-theme attribute on <html>, or null when the theme is System. */
  theme: string | null;
  /** The page background as the browser computes it, "rgb(r, g, b)". */
  page: string;
  /** The background of the sidebar-toned panel (start window) or the Binder (Project window). */
  panel: string;
};

/** What a writer sees of the theme: the attribute and the two main backgrounds. */
export const look = (): Look => {
  const paint = (selector: string): string => {
    const element = document.querySelector(selector);
    return element ? getComputedStyle(element).backgroundColor : "";
  };
  return {
    theme: document.documentElement.getAttribute("data-theme"),
    page: getComputedStyle(document.querySelector(".frame") ?? document.body).backgroundColor,
    panel: paint(".s-left") || paint("aside.binder") || paint(".about"),
  };
};

/** Brightness from 0 (black) to 1 (white) of a computed "rgb(r, g, b)" or "rgba(r, g, b, a)". */
export const brightness = (colour: string): number => {
  const channels = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  if (channels.length < 3) throw new Error(`not an rgb colour: "${colour}"`);
  const [r, g, b] = channels as [number, number, number];
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

export type StartFacts = {
  title: string;
  heading: string;
  tagline: string;
  actions: string[];
  recentHeading: string;
  recentEmpty: string;
  recentRows: string[];
  logoShown: boolean;
};

/** The start window's text and controls, read from the DOM so CSS case changes do not matter. */
export const startFacts = (): StartFacts => {
  const text = (selector: string) => document.querySelector(selector)?.textContent?.trim() ?? "";
  const logo = document.querySelector<HTMLElement>(".s-left img.logo");
  return {
    title: document.title,
    heading: text(".s-left h1"),
    tagline: text(".s-left .tag"),
    actions: [...document.querySelectorAll(".s-actions button")].map((b) => b.textContent ?? ""),
    recentHeading: text(".s-right h2"),
    recentEmpty: text(".s-right .empty-recent"),
    recentRows: [...document.querySelectorAll(".rlist .rname")].map((n) => n.textContent ?? ""),
    logoShown: (logo?.getBoundingClientRect().width ?? 0) > 0,
  };
};

export type AboutFacts = {
  heading: string;
  version: string;
  description: string;
  licence: string;
  logoShown: boolean;
  startControls: number;
};

/** The About window's content. */
export const aboutFacts = (): AboutFacts => {
  const text = (selector: string) => document.querySelector(selector)?.textContent?.trim() ?? "";
  const logo = document.querySelector<HTMLElement>(".about img.logo");
  return {
    heading: text(".about h1"),
    version: text('.about [data-testid="version"]'),
    description: text(".about .desc"),
    licence: text(".about .lic"),
    logoShown: (logo?.getBoundingClientRect().width ?? 0) > 0,
    startControls: document.querySelectorAll(".start, .s-actions").length,
  };
};

export type ShellFacts = {
  title: string;
  binderLabel: boolean;
  rows: string[];
  emptyTitle: string;
  emptyHint: string;
  editors: number;
  dialogs: number;
  startScreen: boolean;
};

/** The Project window's shell: the Binder's rows and the empty pane. */
export const shellFacts = (): ShellFacts => {
  const text = (selector: string) => document.querySelector(selector)?.textContent?.trim() ?? "";
  return {
    title: document.title,
    binderLabel: document.querySelector('aside[aria-label="Binder"]') !== null,
    rows: [...document.querySelectorAll('[role="treeitem"] .bt')].map((n) =>
      (n.textContent ?? "").trim(),
    ),
    emptyTitle: text(".empty-state .empty-title"),
    emptyHint: text(".empty-state .empty-hint"),
    editors: document.querySelectorAll('[aria-label="Document text"]').length,
    dialogs: document.querySelectorAll('[role="dialog"]').length,
    startScreen: document.querySelector(".start") !== null,
  };
};

/** The open failed dialog as shown: its title, the folder it names and its buttons. */
export const dialogFacts = (): { title: string; path: string; body: string; buttons: string[] } => {
  const dialog = document.querySelector('[role="dialog"]');
  const text = (selector: string) => dialog?.querySelector(selector)?.textContent?.trim() ?? "";
  return {
    title: text("h3"),
    path: text(".details-text"),
    body: text(".body"),
    buttons: [...(dialog?.querySelectorAll("button") ?? [])].map((b) => b.textContent ?? ""),
  };
};
