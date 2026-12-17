export type Size = { width: number; height: number };

/** Where a context menu opened at (x, y) sits so it stays `margin` inside the window, and how tall it may grow. */
export function fitContextMenu(
  at: { x: number; y: number },
  size: Size,
  view: Size,
  margin: number,
): { left: number; top: number; maxHeight: number } {
  const maxHeight = view.height - 2 * margin;
  const height = Math.min(size.height, maxHeight);
  return {
    left: Math.max(margin, Math.min(at.x, view.width - size.width - margin)),
    top: Math.max(margin, Math.min(at.y, view.height - height - margin)),
    maxHeight,
  };
}

/** The next enabled choice after `from` in direction `step`, wrapping, or -1 when every choice is disabled. */
export function stepEnabled(disabled: boolean[], from: number, step: 1 | -1): number {
  const n = disabled.length;
  for (let k = 1; k <= n; k++) {
    const i = (((from + step * k) % n) + n) % n;
    if (!disabled[i]) return i;
  }
  return -1;
}

/** The next enabled choice after `from` whose label starts with `letter`, or -1. */
export function typeAhead(
  items: { label: string; disabled?: boolean }[],
  from: number,
  letter: string,
): number {
  const want = letter.toLowerCase();
  for (let k = 1; k <= items.length; k++) {
    const i = (from + k + items.length) % items.length;
    const item = items[i];
    if (!item?.disabled && item?.label.slice(0, 1).toLowerCase() === want) return i;
  }
  return -1;
}
