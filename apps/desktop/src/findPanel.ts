import { type Extension, type EditorState } from "@codemirror/state";
import { EditorView, keymap, type Panel, type ViewUpdate } from "@codemirror/view";
import {
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  openSearchPanel,
  replaceAll,
  replaceNext,
  search,
  SearchQuery,
  searchPanelOpen,
  setSearchQuery,
} from "@codemirror/search";
import { findTheme } from "./findTheme";

const COUNT_CAP = 1000;
const CLEARANCE = 8;
const LIFT_VAR = "--lz-find-lift";

type Tally = { total: number; index: number | null; capped: boolean };

/** Counts the matches of the current query and finds which one the selection is on. */
export function tally(state: EditorState): Tally {
  const query = getSearchQuery(state);
  if (!query.valid) return { total: 0, index: null, capped: false };
  const { from, to } = state.selection.main;
  const cursor = query.getCursor(state);
  let total = 0;
  let index: number | null = null;
  for (let step = cursor.next(); !step.done; step = cursor.next()) {
    total += 1;
    if (step.value.from === from && step.value.to === to) index = total;
    if (total >= COUNT_CAP) return { total, index, capped: true };
  }
  return { total, index, capped: false };
}

/** The count text in the find field: "2 of 3", "3 matches", "No matches" or nothing for an empty query. */
export function countLabel(t: Tally, hasQuery: boolean): string {
  if (!hasQuery) return "";
  if (t.total === 0) return "No matches";
  const total = t.capped ? `${t.total}+` : String(t.total);
  if (t.index === null) return t.total === 1 ? "1 match" : `${total} matches`;
  return `${t.index} of ${total}`;
}

const ICON: Record<string, string> = {
  up: '<path d="M3 9l4-4 4 4"/>',
  down: '<path d="M3 5l4 4 4-4"/>',
  close: '<path d="M3 3l8 8M11 3l-8 8"/>',
  chevron: '<path d="M5 3l4 4-4 4"/>',
};

function icon(name: string): string {
  return `<svg viewBox="0 0 14 14" aria-hidden="true">${ICON[name]}</svg>`;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  attrs: Record<string, string> = {},
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function button(className: string, label: string, content: string, text = false): HTMLButtonElement {
  const node = el("button", className, { type: "button", "aria-label": label, title: label });
  if (text) node.textContent = content;
  else node.innerHTML = content;
  return node;
}

const panels = new WeakMap<EditorView, FindPanel>();
const replaceShown = new WeakMap<EditorView, boolean>();

/** The floating find and replace card (approved design B). The search state and commands are CodeMirror's. */
class FindPanel implements Panel {
  readonly dom: HTMLElement;
  readonly top = true;
  private readonly findInput: HTMLInputElement;
  private readonly replaceInput: HTMLInputElement;
  private readonly count: HTMLElement;
  private readonly findField: HTMLElement;
  private readonly caseButton: HTMLButtonElement;
  private readonly chevron: HTMLButtonElement;
  private readonly replaceRow: HTMLElement;
  private query: SearchQuery;

  constructor(private readonly view: EditorView) {
    this.query = getSearchQuery(view.state);
    this.dom = el("div", "lz-find", { role: "search", "aria-label": "Find and replace" });

    this.chevron = button("lz-find-btn lz-find-chevron", "Show replace", icon("chevron"));
    this.findInput = el("input", "lz-find-input", {
      type: "text",
      placeholder: "Find",
      "aria-label": "Find",
      "main-field": "true",
      spellcheck: "false",
      autocomplete: "off",
    });
    this.count = el("span", "lz-find-count", { "aria-live": "polite" });
    this.findField = el("div", "lz-find-field");
    this.findField.append(this.findInput, this.count);
    this.caseButton = button("lz-find-btn lz-find-case", "Match case", "Aa", true);
    const previous = button("lz-find-btn", "Previous match", icon("up"));
    const next = button("lz-find-btn", "Next match", icon("down"));
    const close = button("lz-find-btn", "Close", icon("close"));
    const findRow = el("div", "lz-find-row");
    findRow.append(this.chevron, this.findField, this.caseButton, previous, next, close);

    this.replaceInput = el("input", "lz-find-input lz-find-replace-input", {
      type: "text",
      placeholder: "Replace with",
      "aria-label": "Replace with",
      spellcheck: "false",
      autocomplete: "off",
    });
    const replaceField = el("div", "lz-find-field");
    replaceField.append(this.replaceInput);
    const replaceOne = button("lz-find-text-btn", "Replace", "Replace", true);
    const replaceEvery = button("lz-find-text-btn lz-find-primary", "Replace all", "All", true);
    this.replaceRow = el("div", "lz-find-row lz-find-replace-row");
    this.replaceRow.append(replaceField, replaceOne, replaceEvery);
    this.dom.append(findRow, this.replaceRow);

    this.chevron.addEventListener("click", () => {
      this.setReplaceShown(!this.isReplaceShown());
      this.findInput.focus();
    });
    this.caseButton.addEventListener("click", () => {
      this.commit({ caseSensitive: !this.query.caseSensitive });
      this.reselect();
    });
    previous.addEventListener("click", () => step(view, "previous"));
    next.addEventListener("click", () => step(view, "next"));
    close.addEventListener("click", () => closeFind(view));
    replaceOne.addEventListener("click", () => {
      replaceNext(view);
      clearOfCard(view);
    });
    replaceEvery.addEventListener("click", () => replaceAll(view));
    this.findInput.addEventListener("input", () => {
      this.commit({});
      this.reselect();
    });
    this.replaceInput.addEventListener("input", () => this.commit({}));
    this.dom.addEventListener("keydown", (event) => this.onKey(event));
    this.syncFields();
    this.refresh();
  }

  mount() {
    this.view.dom.classList.add("lz-find-open");
    this.setReplaceShown(replaceShown.get(this.view) ?? false);
    this.findInput.select();
    this.view.requestMeasure();
  }

  destroy() {
    this.view.dom.classList.remove("lz-find-open");
    this.view.dom.style.removeProperty(LIFT_VAR);
    panels.delete(this.view);
  }

  update(update: ViewUpdate) {
    const next = getSearchQuery(update.state);
    if (!next.eq(this.query)) {
      this.query = next;
      this.syncFields();
    }
    if (update.docChanged || update.selectionSet || update.transactions.length > 0) this.refresh();
  }

  focusFind() {
    this.findInput.focus();
    this.findInput.select();
  }

  focusReplace() {
    this.setReplaceShown(true);
    this.replaceInput.focus();
    this.replaceInput.select();
  }

  isReplaceShown(): boolean {
    return !this.replaceRow.hidden;
  }

  setReplaceShown(shown: boolean) {
    replaceShown.set(this.view, shown);
    this.replaceRow.hidden = !shown;
    this.chevron.setAttribute("aria-expanded", String(shown));
    this.chevron.setAttribute("aria-label", shown ? "Hide replace" : "Show replace");
    this.chevron.classList.toggle("lz-find-chevron-open", shown);
    this.view.requestMeasure();
  }

  private commit(patch: { caseSensitive?: boolean }) {
    const query = new SearchQuery({
      search: this.findInput.value,
      replace: this.replaceInput.value,
      caseSensitive: patch.caseSensitive ?? this.query.caseSensitive,
      literal: true,
    });
    if (query.eq(this.query)) return;
    this.query = query;
    this.view.dispatch({ effects: setSearchQuery.of(query) });
    this.syncFields();
  }

  /** Moves the selection to the first match at or after the caret, so the count and highlight follow typing. */
  private reselect() {
    const { state } = this.view;
    const query = getSearchQuery(state);
    if (!query.valid) return;
    const { from } = state.selection.main;
    let hit = query.getCursor(state, from).next();
    if (hit.done) hit = query.getCursor(state).next();
    if (hit.done) return;
    this.view.dispatch({
      selection: { anchor: hit.value.from, head: hit.value.to },
      scrollIntoView: true,
      userEvent: "select.search",
    });
    clearOfCard(this.view);
  }

  private syncFields() {
    if (this.findInput.value !== this.query.search) this.findInput.value = this.query.search;
    if (this.replaceInput.value !== this.query.replace) this.replaceInput.value = this.query.replace;
    this.caseButton.setAttribute("aria-pressed", String(this.query.caseSensitive));
    this.caseButton.classList.toggle("lz-find-on", this.query.caseSensitive);
  }

  private refresh() {
    const hasQuery = this.query.search.length > 0;
    const label = countLabel(tally(this.view.state), hasQuery);
    if (this.count.textContent !== label) this.count.textContent = label;
    this.findField.classList.toggle("lz-find-bad", label === "No matches");
  }

  private onKey(event: KeyboardEvent) {
    const mod = event.ctrlKey || event.metaKey;
    if (event.key === "Escape") {
      event.preventDefault();
      closeFind(this.view);
    } else if (mod && !event.altKey && event.key.toLowerCase() === "f") {
      event.preventDefault();
      this.focusFind();
    } else if (mod && !event.altKey && event.key.toLowerCase() === "h") {
      event.preventDefault();
      this.focusReplace();
    } else if (event.key === "Enter" && event.target === this.findInput) {
      event.preventDefault();
      step(this.view, event.shiftKey ? "previous" : "next");
    } else if (event.key === "Enter" && event.target === this.replaceInput) {
      event.preventDefault();
      if (event.shiftKey || mod) replaceAll(this.view);
      else {
        replaceNext(this.view);
        clearOfCard(this.view);
      }
    }
  }
}

function step(view: EditorView, direction: "next" | "previous") {
  (direction === "next" ? findNext : findPrevious)(view);
  clearOfCard(view);
}

/**
 * Scrolls the selected match out from under the floating card. CodeMirror already scrolls it past the
 * panel's height; this covers a match the card still overlaps, such as in a short Document that cannot
 * scroll, by lifting the text down with a top padding that lasts until the card closes.
 */
export function clearOfCard(view: EditorView) {
  view.requestMeasure({
    read: () => {
      const panel = panels.get(view);
      if (!panel) return null;
      const { from, to } = view.state.selection.main;
      const start = view.coordsAtPos(from);
      const end = view.coordsAtPos(to, -1) ?? start;
      if (!start || !end) return null;
      const card = panel.dom.getBoundingClientRect();
      const left = Math.min(start.left, end.left);
      const right = Math.max(start.right, end.right);
      const top = Math.min(start.top, end.top);
      const bottom = Math.max(start.bottom, end.bottom);
      const across = right > card.left - CLEARANCE && left < card.right + CLEARANCE;
      const under = top < card.bottom + CLEARANCE && bottom > card.top - CLEARANCE;
      return across && under ? card.bottom + CLEARANCE - top : 0;
    },
    write: (needed) => {
      if (!needed || needed <= 0) return;
      const scroller = view.scrollDOM;
      const before = scroller.scrollTop;
      scroller.scrollTop = Math.max(0, before - needed);
      const left = needed - (before - scroller.scrollTop);
      if (left > 0) {
        const current = Number.parseFloat(view.dom.style.getPropertyValue(LIFT_VAR)) || 0;
        view.dom.style.setProperty(LIFT_VAR, `${current + left}px`);
      }
    },
  });
}

/** Closes the card and returns focus to the editor. */
export function closeFind(view: EditorView) {
  closeSearchPanel(view);
  view.focus();
}

/** Ctrl+F and Edit > Find open the card on the find field. Ctrl+H and Edit > Replace open it on the replace field. */
export function openFind(view: EditorView, replace: boolean) {
  openSearchPanel(view);
  const panel = panels.get(view);
  if (!panel) return;
  if (replace) panel.focusReplace();
  else panel.focusFind();
}

/** The find and replace card, its keys and its theme. */
export function findExtensions(): Extension[] {
  return [
    search({
      top: true,
      createPanel: (view) => {
        const panel = new FindPanel(view);
        panels.set(view, panel);
        return panel;
      },
    }),
    keymap.of([
      {
        key: "Mod-f",
        preventDefault: true,
        run: (view) => {
          openFind(view, false);
          return true;
        },
      },
      {
        key: "Mod-h",
        preventDefault: true,
        run: (view) => {
          openFind(view, true);
          return true;
        },
      },
      {
        key: "F3",
        shift: (view) => (step(view, "previous"), true),
        run: (view) => (step(view, "next"), true),
      },
      {
        key: "Mod-g",
        shift: (view) => (step(view, "previous"), true),
        run: (view) => (step(view, "next"), true),
        preventDefault: true,
      },
      {
        key: "Escape",
        run: (view) => {
          if (!searchPanelOpen(view.state)) return false;
          closeFind(view);
          return true;
        },
      },
    ]),
    findTheme,
  ];
}
