import { expect, test } from "vitest";
import { guardFileDrops } from "./fileDropGuard";

function dispatch(type: "dragover" | "drop", dataType: string): boolean {
  const data = new DataTransfer();
  if (dataType === "Files") data.items.add(new File(["x"], "x.txt"));
  else data.setData(dataType, "x");
  const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data });
  document.body.dispatchEvent(event);
  return event.defaultPrevented;
}

guardFileDrops();

test("a file dragged over or dropped on the page is not left to navigate", () => {
  expect(dispatch("dragover", "Files")).toBe(true);
  expect(dispatch("drop", "Files")).toBe(true);
});

test("an in-page drag is left to the page", () => {
  expect(dispatch("dragover", "text/plain")).toBe(false);
  expect(dispatch("drop", "text/plain")).toBe(false);
});
