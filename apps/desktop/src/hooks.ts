import { useEffect, useRef } from "react";
import { commands, events } from "./bindings";
import { applyPrefs } from "./prefs";

type Unlisten = () => void;
type Listenable<T> = { listen: (cb: (event: { payload: T }) => void) => Promise<Unlisten> };

/** Subscribes to a typed event for the life of the component. */
export function useEvent<T>(source: Listenable<T>, handler: (payload: T) => void) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    let active = true;
    let unlisten: Unlisten | null = null;
    source
      .listen((event) => latest.current(event.payload))
      .then(
        (off) => {
          if (active) unlisten = off;
          else off();
        },
        () => {},
      );
    return () => {
      active = false;
      unlisten?.();
    };
    // `source` is a module-level constant, so it never changes.
  }, [source]);
}

/** Keeps the page's theme and zoom in step with the saved prefs, in every window. */
export function usePrefs() {
  useEffect(() => {
    let live = true;
    commands.prefsGet().then(
      (prefs) => {
        if (live) applyPrefs(prefs);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  useEvent(events.prefsChanged, (prefs) => applyPrefs(prefs));
}
