import { expect, test } from "vitest";
import { blockedNameReason, isUsableName, joinPath } from "./names";

test.each([
  ["Part 1: Draft", ":"],
  ["a/b", "/"],
  ["a\\b", "\\"],
  ["what?", "?"],
  ["[draft]", "["],
  ["#1", "#"],
])("%s is blocked and the hint names %s", (name, bad) => {
  expect(blockedNameReason(name)).toContain(`can't contain ${bad}`);
  expect(isUsableName(name)).toBe(false);
});

test.each([
  [".hidden", "start with a dot"],
  ["draft ", "end with a space"],
  ["draft.", "end with a space or a period"],
  ["CON", "reserved by Windows"],
  ["nul.txt", "reserved by Windows"],
  ["com1", "reserved by Windows"],
])("%s is blocked", (name, hint) => {
  expect(blockedNameReason(name)).toContain(hint);
});

test("good names pass, and blank is unusable without an error", () => {
  expect(blockedNameReason("My Novel")).toBeNull();
  expect(isUsableName("My Novel")).toBe(true);
  expect(blockedNameReason("")).toBeNull();
  expect(isUsableName("   ")).toBe(false);
});

test("joinPath keeps the separator the parent uses", () => {
  expect(joinPath("/home/a", "Book")).toBe("/home/a/Book");
  expect(joinPath("/home/a/", "Book")).toBe("/home/a/Book");
  expect(joinPath("C:\\Users\\a", "Book")).toBe("C:\\Users\\a\\Book");
});
