const carried = (event: DragEvent, type: string) =>
  event.dataTransfer?.types.includes(type) ?? false;

const carriesOutsideData = (event: DragEvent) =>
  carried(event, "Files") || carried(event, "text/uri-list");

const carriesWebLink = (event: DragEvent) => {
  if (carried(event, "Files")) return false;
  const list = event.dataTransfer?.getData("text/uri-list") ?? "";
  return /^https?:/im.test(list) && !/^file:/im.test(list);
};

/**
 * Stops a file dragged in from outside from replacing the page or being inserted into it. The
 * windows turn off Tauri's drop handler so in-page drags work on Windows, which leaves the webview's
 * own file drop, and that navigates to the file. WebKitGTK offers such a file as `text/uri-list`
 * without a `Files` type. A dropped web link still reaches the page, so the editor can insert it.
 * In-page drags carry neither type and are left alone.
 */
export function guardFileDrops(target: Document = document): void {
  target.addEventListener("dragover", (event) => {
    if (carriesOutsideData(event)) event.preventDefault();
  });
  target.addEventListener(
    "drop",
    (event) => {
      if (!carriesOutsideData(event) || carriesWebLink(event)) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
  target.addEventListener("drop", (event) => {
    if (carriesOutsideData(event)) event.preventDefault();
  });
}
