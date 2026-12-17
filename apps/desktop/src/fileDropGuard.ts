const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;

/**
 * Stops a file dragged in from outside from replacing the page. The windows turn off Tauri's drop
 * handler so in-page drags work on Windows, which leaves the webview's own file drop, and that
 * navigates to the file. In-page drags carry no `Files` type and are left alone.
 */
export function guardFileDrops(target: Document = document): void {
  const stop = (event: DragEvent) => {
    if (carriesFiles(event)) event.preventDefault();
  };
  target.addEventListener("dragover", stop);
  target.addEventListener("drop", stop);
}
