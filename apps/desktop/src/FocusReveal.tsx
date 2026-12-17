import { useEffect, useRef, useState } from "react";
import "./focusReveal.css";

/** Reads a millisecond token such as `--lz-focus-reveal-delay` from the element's styles. */
function readMs(el: HTMLElement | null, name: string, fallback: number): number {
  const raw = el ? getComputedStyle(el).getPropertyValue(name).trim() : "";
  const value = Number.parseFloat(raw);
  if (Number.isNaN(value)) return fallback;
  return raw.endsWith("ms") ? value : value * 1000;
}

type Props = {
  title: string;
  onLeave: () => void;
};

/**
 * Focus mode's way out for the mouse. Resting the pointer in the thin strip at the top edge shows
 * a bar with the name and a Leave button over the text, without moving it. The bar hides once the
 * pointer has left it for a moment. Keys never reveal it.
 */
export function FocusReveal({ title, onLeave }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [shown, setShown] = useState(false);

  const clear = () => clearTimeout(timer.current);
  const schedule = (show: boolean, token: string, fallback: number) => {
    clear();
    timer.current = setTimeout(() => setShown(show), readMs(root.current, token, fallback));
  };
  const reveal = () => schedule(true, "--lz-focus-reveal-delay", 120);
  const hide = () => schedule(false, "--lz-focus-hide-delay", 600);

  useEffect(() => clear, []);

  return (
    <div ref={root} className="focus-reveal" data-shown={shown ? "true" : undefined}>
      <div
        className="focus-reveal-zone"
        data-testid="focus-reveal-zone"
        onPointerEnter={reveal}
        onPointerLeave={shown ? hide : clear}
      />
      <div className="focus-reveal-bar" onPointerEnter={clear} onPointerLeave={hide}>
        <span className="focus-reveal-title">{title}</span>
        <button type="button" className="btn secondary" onClick={onLeave}>
          Leave focus mode
        </button>
      </div>
    </div>
  );
}
