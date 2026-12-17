import { BINDER_MAX, BINDER_MIN, clampBinderWidth } from "./binderModel";
import "./binder.css";

type Props = {
  width: number;
  /** Called on every step of a resize. */
  onResize: (width: number) => void;
  /** Called once when a resize ends, with the final width. */
  onCommit: (width: number) => void;
};

/** The splitter on the Binder's right edge: dragged with the pointer or stepped with Left and Right. */
export function BinderGrip({ width, onResize, onCommit }: Props) {
  function step(next: number) {
    const clamped = clampBinderWidth(next);
    onResize(clamped);
    onCommit(clamped);
  }

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const left = event.currentTarget.parentElement?.getBoundingClientRect().left ?? 0;
    let last = width;
    const move = (e: PointerEvent) => {
      last = clampBinderWidth(e.clientX - left);
      onResize(last);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      onCommit(last);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: a draggable splitter, not a thematic break
    <div
      className="grip"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize Binder"
      aria-valuemin={BINDER_MIN}
      aria-valuemax={BINDER_MAX}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={startDrag}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(width - 16);
        else if (e.key === "ArrowRight") step(width + 16);
        else return;
        e.preventDefault();
      }}
    />
  );
}
