import { type ReactNode, useEffect, useId, useRef } from "react";
import { registerDialog } from "./dialogOpen";
import { useModalFocus } from "./useModalFocus";
import "./dialogs.css";

type ModalProps = {
  title: string;
  narrow?: boolean;
  onCancel: () => void;
  children: ReactNode;
};

/** A centred dialog over a dimmed page. Escape cancels wherever focus is, Tab stays inside, and focus returns to the opener on close. */
export function Modal({ title, narrow, onCancel, children }: ModalProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => registerDialog(), []);

  useModalFocus(ref, onCancel);

  return (
    <div className="scrim">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={narrow ? "dialog narrow" : "dialog"}
        tabIndex={-1}
      >
        <h3 id={titleId}>{title}</h3>
        {children}
      </div>
    </div>
  );
}
