import { useCallback, useEffect, useState } from "react";
import { Icon } from "./Icons";
import "./toast.css";

const TOAST_MS = 5000;

export type ToastAction = { label: string; run: () => void };
type ToastState = { text: string; action?: ToastAction; key: number };

/** One notice at a time: a new one replaces the old and restarts the timer. A toast with an action stays until dismissed. */
export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const show = useCallback(
    (text: string, action?: ToastAction) =>
      setToast((last) => ({ text, action, key: (last?.key ?? 0) + 1 })),
    [],
  );
  const dismiss = useCallback(() => setToast(null), []);
  useEffect(() => {
    if (!toast || toast.action) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  return { toast, show, dismiss };
}

/** A short notice for a background event. The live region lives apart from the message so a screen reader hears each one. */
export function ToastLayer({
  toast,
  onDismiss,
}: {
  toast: { text: string; action?: ToastAction } | null;
  onDismiss: () => void;
}) {
  const action = toast?.action;
  return (
    <div className="toast-layer" aria-live="polite">
      {toast ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: Escape bubbles up from the buttons inside.
        <div
          className="toast"
          onKeyDown={(e) => {
            if (e.key === "Escape" && action) onDismiss();
          }}
        >
          <Icon name="info" size={16} />
          <span className="toast-text">{toast.text}</span>
          {action ? (
            <span className="toast-actions">
              <button
                type="button"
                className="btn ghost small"
                onClick={() => {
                  onDismiss();
                  action.run();
                }}
              >
                {action.label}
              </button>
              <button type="button" className="btn ghost small" onClick={onDismiss}>
                Dismiss
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
