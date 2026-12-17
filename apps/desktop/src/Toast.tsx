import { useCallback, useEffect, useState } from "react";
import { Icon } from "./Icons";
import "./toast.css";

const TOAST_MS = 5000;

/** One notice at a time: a new message replaces the old one and restarts the timer. */
export function useToast() {
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const show = useCallback(
    (text: string) => setToast((last) => ({ text, key: (last?.key ?? 0) + 1 })),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  return { toast, show };
}

/** A short notice for a background event. The live region lives apart from the message so a screen reader hears each one. */
export function ToastLayer({ text }: { text: string | null }) {
  return (
    <div className="toast-layer" aria-live="polite">
      {text ? (
        <div className="toast">
          <Icon name="info" size={16} />
          <span className="toast-text">{text}</span>
        </div>
      ) : null}
    </div>
  );
}
