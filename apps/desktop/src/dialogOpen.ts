import { useSyncExternalStore } from "react";

let open = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Called by `Modal` while it is mounted, so the menus know a dialog is open. */
export function registerDialog(): () => void {
  open += 1;
  emit();
  return () => {
    open -= 1;
    emit();
  };
}

export function dialogIsOpen(): boolean {
  return open > 0;
}

/** True while any dialog is open. */
export function useDialogOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    dialogIsOpen,
    () => false,
  );
}
