import { expect, test } from "vitest";
import { guardFileDrops } from "./fileDropGuard";

function dispatch(type: "dragover" | "drop", dataType: string, value = "x") {
  const data = new DataTransfer();
  if (dataType === "Files") data.items.add(new File(["x"], "x.txt"));
  else data.setData(dataType, value);
  const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data });
  let reachedPage = false;
  const seen = () => {
    reachedPage = true;
  };
  document.body.addEventListener(type, seen, { once: true });
  document.body.dispatchEvent(event);
  document.body.removeEventListener(type, seen);
  return { prevented: event.defaultPrevented, reachedPage };
}

guardFileDrops();

test("a file dragged over or dropped on the page is not left to navigate", () => {
  expect(dispatch("dragover", "Files").prevented).toBe(true);
  expect(dispatch("drop", "Files")).toEqual({ prevented: true, reachedPage: false });
});

// WebKitGTK names a file from the file manager `text/uri-list`, with no `Files` type.
test("a file offered only as a URI list never reaches the page", () => {
  const uri = "file:///home/me/notes.md";
  expect(dispatch("dragover", "text/uri-list", uri).prevented).toBe(true);
  expect(dispatch("drop", "text/uri-list", uri)).toEqual({ prevented: true, reachedPage: false });
});

test("a web link reaches the page and is not left to navigate", () => {
  const link = "https://example.com/";
  expect(dispatch("drop", "text/uri-list", link)).toEqual({ prevented: true, reachedPage: true });
});

test("a URI list that names a file never reaches the page, whatever else it names", () => {
  const list = "https://example.com/\r\nfile:///home/me/notes.md";
  expect(dispatch("drop", "text/uri-list", list).reachedPage).toBe(false);
});

test("an in-page drag is left to the page", () => {
  expect(dispatch("dragover", "text/plain")).toEqual({ prevented: false, reachedPage: true });
  expect(dispatch("drop", "text/plain")).toEqual({ prevented: false, reachedPage: true });
});
