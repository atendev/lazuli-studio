import { type ReactNode, useEffect, useId, useRef } from "react";
import { registerDialog } from "./dialogOpen";
import "./dialogs.css";

type ModalProps = {
  title: string;
  narrow?: boolean;
  onCancel: () => void;
  children: ReactNode;
};

/** A centred dialog over a dimmed page. Escape cancels, and focus moves into it on open. */
export function Modal({ title, narrow, onCancel, children }: ModalProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => registerDialog(), []);

  useEffect(() => {
    const root = ref.current;
    const first =
      root?.querySelector<HTMLElement>("[data-autofocus]") ??
      root?.querySelector<HTMLElement>("input, button:not([disabled])");
    first?.focus();
  }, []);

  return (
    <div className="scrim">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={narrow ? "dialog narrow" : "dialog"}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onCancel();
          }
        }}
      >
        <h3 id={titleId}>{title}</h3>
        {children}
      </div>
    </div>
  );
}
