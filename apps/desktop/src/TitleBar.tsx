import { getCurrentWindow, type Window } from "@tauri-apps/api/window";
import { type ReactNode, useEffect, useState } from "react";
import { MenuBar } from "./MenuBar";
import { isMac } from "./shortcutHelp";
import "./titleBar.css";

const MAC = isMac();

/** Runs a window call, and ignores it where there is no Tauri window (tests, a plain browser). */
function onWindow(run: (win: Window) => Promise<unknown>) {
  void (async () => run(getCurrentWindow()))().catch(() => {});
}

/** Closes this window. It does nothing where there is no Tauri window. */
export function closeWindow() {
  onWindow((win) => win.close());
}

/** Escape closes this window (About and Keyboard Shortcuts). */
export function useCloseOnEscape() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeWindow();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Whether the window is maximised or full screen, and whether it has focus. */
function useWindowState() {
  const [maximized, setMaximized] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    if (MAC) return;
    let live = true;
    const offs: (() => void)[] = [];
    const keep = (off: () => void) => (live ? offs.push(off) : off());
    onWindow(async (win) => {
      const read = async () => {
        const [max, full] = await Promise.all([win.isMaximized(), win.isFullscreen()]);
        if (!live) return;
        setMaximized(max);
        setFullscreen(full);
      };
      keep(await win.onResized(() => void read().catch(() => {})));
      keep(await win.onFocusChanged(({ payload }) => setFocused(payload)));
      await read();
      const now = await win.isFocused();
      if (live) setFocused(now);
    });
    return () => {
      live = false;
      for (const off of offs) off();
    };
  }, []);

  return { maximized, fullscreen, focused };
}

function Icon({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** The Document open in a project window, and whether it holds changes not yet saved. */
export type OpenDocTitle = { name: string; edited: boolean };

type Props = {
  title: string;
  doc?: OpenDocTitle | null;
  /** "close" is for About and Keyboard Shortcuts, which have no menus. */
  controls: "all" | "close";
  children: ReactNode;
};

/**
 * The window's own title bar and 1px border around the page. macOS keeps the OS title bar, so the
 * page is returned as it is there.
 */
export function WindowFrame({ title, doc, controls, children }: Props) {
  const { maximized, fullscreen, focused } = useWindowState();
  if (MAC) return <>{children}</>;
  const all = controls === "all";
  return (
    <div className="frame" data-edge={maximized || fullscreen ? "none" : "line"}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: only stops the webview menu, and keeps a double-click from Tauri's maximise where there is no maximise button */}
      <header
        className="titlebar"
        data-controls={controls}
        data-unfocused={focused ? undefined : "true"}
        data-tauri-drag-region
        onContextMenu={(e) => e.preventDefault()}
        onMouseDown={(e) => {
          if (!all && e.detail === 2) e.stopPropagation();
        }}
      >
        <div className="tb-menus" data-tauri-drag-region>
          {all ? <MenuBar project={title} /> : null}
        </div>
        {doc ? (
          <div
            className="tb-name tb-pair"
            title={`${doc.name} \u2013 ${title}`}
            data-tauri-drag-region
          >
            {doc.edited ? <span className="tb-edited" role="img" aria-label="Edited" /> : null}
            <span className="tb-doc" data-tauri-drag-region>
              {doc.name}
            </span>
            <span className="tb-sep" aria-hidden data-tauri-drag-region>
              {" \u2013 "}
            </span>
            <span className="tb-proj" data-tauri-drag-region>
              {title}
            </span>
          </div>
        ) : (
          <div className="tb-name" title={title} data-tauri-drag-region>
            {title}
          </div>
        )}
        <div className="tb-controls">
          {all ? (
            <>
              <button
                type="button"
                aria-label="Minimise"
                onClick={() => onWindow((w) => w.minimize())}
              >
                <Icon d="M3 8.5h10" />
              </button>
              <button
                type="button"
                aria-label={maximized ? "Restore" : "Maximise"}
                onClick={() => onWindow((w) => w.toggleMaximize())}
              >
                <Icon d={maximized ? "M3.5 5.5h7v7h-7z M5.5 5.5v-2h7v7h-2" : "M3.5 3.5h9v9h-9z"} />
              </button>
            </>
          ) : null}
          <button
            type="button"
            className="tb-close"
            aria-label="Close"
            onClick={() => onWindow((w) => w.close())}
          >
            <Icon d="M4 4l8 8 M12 4l-8 8" />
          </button>
        </div>
      </header>
      <div className="frame-body">{children}</div>
    </div>
  );
}
