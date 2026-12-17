import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { commands, type MenuDto, type MenuStateDto } from "./bindings";
import { useDialogOpen } from "./dialogOpen";
import { Icon } from "./Icons";
import { type Entry, entriesOf, type Nav, separatorsBefore } from "./menuModel";
import { useMenuPointer } from "./useMenuPointer";
import { useMenuShortcuts } from "./useMenuShortcuts";
import "./menu.css";
import "./menuBar.css";

function Mnemonic({ label, show }: { label: string; show: boolean }) {
  return (
    <>
      <u data-show={show ? "true" : undefined}>{label.slice(0, 1)}</u>
      {label.slice(1)}
    </>
  );
}

/**
 * The File, Edit, View and Help menus in the title bar (Linux and Windows). The table comes from
 * the shell, so the page and the macOS menu share one source. Items run through `menu_invoke`.
 */
export function MenuBar({ project }: { project: string }) {
  const [table, setTable] = useState<MenuDto[]>([]);
  const [state, setState] = useState<MenuStateDto | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [nav, setNav] = useState<Nav | null>(null);
  const [showMnemonics, setShowMnemonics] = useState(false);
  const dialog = useDialogOpen();
  const root = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const live = useRef({ table, state, nav });
  live.current = { table, state, nav };

  useEffect(() => {
    let alive = true;
    commands.menuTable().then(
      (t) => alive && Array.isArray(t) && setTable(t),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);

  const refresh = useCallback(() => {
    commands.menuState().then(
      (s) => {
        if (s) setState(s);
        setLoaded(true);
      },
      () => setLoaded(true),
    );
  }, []);

  // The popup is first painted with the real state, so no row flips from disabled to enabled.
  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  // The window title follows the open project, so a change of it means the state may have changed.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `project` is the trigger, not a value read.
  useEffect(refresh, [project, refresh]);

  const remember = useCallback(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && !root.current?.contains(active)) returnTo.current = active;
  }, []);

  const pointer = useMenuPointer({ live, root, setNav });

  const close = useCallback((restore: boolean) => {
    const was = live.current.nav;
    pointer.cancelGrace();
    setNav(null);
    setShowMnemonics(false);
    if (restore && (was?.kbd || root.current?.contains(document.activeElement))) {
      const back = returnTo.current;
      if (back?.isConnected) back.focus();
    }
  }, []);

  const run = useCallback(
    (id: string) => {
      close(true);
      // Focus is back in the editor or field first, so Cut, Copy and Paste reach it.
      void commands
        .menuInvoke(id)
        .catch(() => {})
        .then(refresh);
    },
    [close, refresh],
  );

  const open = useCallback(
    (top: number, kbd: boolean, item = kbd ? 0 : -1) => {
      remember();
      refresh();
      setNav({ top, open: true, item, sub: null, kbd });
    },
    [refresh, remember],
  );

  const entries = useMemo(
    () => (nav ? entriesOf(table[nav.top] ?? { label: "", rows: [] }, state) : []),
    [nav, table, state],
  );

  const submenu = nav && nav.sub !== null ? entries[nav.item] : undefined;

  // A dialog that opens closes any open menu.
  useEffect(() => {
    if (dialog) close(false);
  }, [dialog, close]);

  // DOM focus follows the keyboard highlight.
  const focusKey = nav?.kbd
    ? !nav.open
      ? `t${nav.top}`
      : nav.sub !== null
        ? `s${nav.top}.${nav.item}.${nav.sub}`
        : `i${nav.top}.${nav.item}`
    : null;
  useEffect(() => {
    if (!focusKey) return;
    root.current?.querySelector<HTMLElement>(`[data-k="${focusKey}"]`)?.focus();
  }, [focusKey, loaded]);

  const hoverAt = (target: Element) => {
    const k = target.closest<HTMLElement>("[data-k]")?.dataset.k ?? "";
    const rowAt = /^i\d+\.(\d+)$/.exec(k);
    const subAt = /^s\d+\.\d+\.(\d+)$/.exec(k);
    if (rowAt) {
      const i = Number(rowAt[1]);
      const entry = entries[i];
      if (entry) pointer.hoverRow(i, entry, true);
    } else if (subAt) pointer.hoverSubRow(Number(subAt[1]));
  };

  useMenuShortcuts({
    hoverAt,
    live,
    root,
    setNav,
    setShowMnemonics,
    open,
    close,
    run,
    refresh,
    remember,
  });

  const renderEntry = (
    entry: Entry,
    k: string,
    active: boolean,
    onHover?: () => void,
    onOpenSub?: () => void,
  ): ReactNode => (
    <button
      key={entry.key}
      type="button"
      tabIndex={-1}
      data-k={k}
      role={entry.radio ? "menuitemradio" : "menuitem"}
      {...(entry.radio ? { "aria-checked": entry.checked === true } : {})}
      aria-disabled={entry.disabled || undefined}
      data-active={active && !(entry.disabled && !nav?.kbd) ? "true" : undefined}
      aria-haspopup={entry.sub ? "menu" : undefined}
      aria-expanded={entry.sub ? focusOwner(k, nav) && nav?.sub != null : undefined}
      onMouseEnter={onHover}
      onClick={() => {
        if (entry.disabled) return;
        if (entry.sub) {
          onOpenSub?.();
          return;
        }
        if (entry.id) run(entry.id);
      }}
    >
      <span className="mi-label">
        {entry.radio ? <span className="mi-check" aria-hidden="true" /> : null}
        {entry.label}
      </span>
      {entry.accel ? (
        <kbd>{entry.accel}</kbd>
      ) : entry.sub ? (
        <span className="mi-chev" aria-hidden="true">
          <Icon name="chevron" size={12} />
        </span>
      ) : null}
    </button>
  );

  return (
    <div
      ref={root}
      className="menubar"
      role="menubar"
      aria-label="Application"
      data-dim={dialog ? "true" : undefined}
      data-mn={showMnemonics ? "true" : undefined}
      onMouseDown={(e) => e.preventDefault()}
    >
      {table.map((menu, top) => {
        const isOpen = nav?.open === true && nav.top === top;
        const rows = menu.rows;
        const seps = separatorsBefore(rows);
        return (
          <div
            className="tb-menu"
            role="none"
            key={menu.label}
            onMouseLeave={isOpen ? pointer.leave : undefined}
          >
            <button
              type="button"
              tabIndex={-1}
              data-k={`t${top}`}
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              data-open={isOpen ? "true" : undefined}
              data-armed={nav?.kbd && !nav.open && nav.top === top ? "true" : undefined}
              onClick={() => {
                if (isOpen) close(false);
                else open(top, false);
              }}
              onMouseEnter={() => {
                if (nav?.open && !nav.kbd && nav.top !== top) open(top, false);
              }}
            >
              <Mnemonic label={menu.label} show={showMnemonics} />
            </button>
            {isOpen && loaded ? (
              <div className="menu app" role="menu" aria-label={menu.label}>
                {entries.map((entry, i) => (
                  <div key={entry.key} className="mi-wrap" role="none">
                    {seps.has(i) ? <hr className="mi-sep" /> : null}
                    {renderEntry(
                      entry,
                      `i${top}.${i}`,
                      nav?.item === i,
                      () => pointer.hoverRow(i, entry),
                      () => nav && setNav({ ...nav, item: i, sub: nav.kbd ? 0 : -1 }),
                    )}
                  </div>
                ))}
              </div>
            ) : null}
            {isOpen && loaded && submenu ? (
              <div
                className="menu app sub"
                role="menu"
                aria-label={submenu.label}
                onMouseEnter={pointer.cancelGrace}
              >
                {submenu.sub?.map((s, j) =>
                  renderEntry(s, `s${top}.${nav?.item}.${j}`, nav?.sub === j, () =>
                    pointer.hoverSubRow(j),
                  ),
                )}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function focusOwner(k: string, nav: Nav | null): boolean {
  return nav !== null && k === `i${nav.top}.${nav.item}`;
}
