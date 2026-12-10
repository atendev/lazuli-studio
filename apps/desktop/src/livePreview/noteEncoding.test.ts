import { expect, test } from "vitest";
import { annotationMarkup, decodeNote, encodeNote } from "./noteEncoding";

const ALPHABET = ["%", "\\", " ", "a"];

function* notes(maxLength: number): Generator<string> {
  let level = [""];
  yield "";
  for (let n = 1; n <= maxLength; n++) {
    const next: string[] = [];
    for (const prefix of level) for (const ch of ALPHABET) next.push(prefix + ch);
    yield* next;
    level = next;
  }
}

test("every note of up to seven characters decodes from its encoding, and the body never ends the comment early", () => {
  let seen = 0;
  for (const note of notes(7)) {
    const body = encodeNote(note);
    expect({ note, decoded: decodeNote(body) }).toEqual({ note, decoded: note });
    expect(body, JSON.stringify(note)).not.toContain("%%");
    expect(body.startsWith("%") || body.endsWith("%")).toBe(false);
    const written = `%%${body}%%`;
    expect(written.indexOf("%%", 2), JSON.stringify(note)).toBe(2 + body.length);
    seen++;
  }
  expect(seen).toBeGreaterThan(20000);
});

test("the examples of the dialect page", () => {
  expect(annotationMarkup("50%")).toBe("%%50% %%");
  expect(annotationMarkup("a%%b")).toBe("%%a%\\%b%%");
  expect(annotationMarkup("a%%%b")).toBe("%%a%\\%\\%b%%");
  expect(annotationMarkup("a%\\%b")).toBe("%%a%\\\\%b%%");
  expect(annotationMarkup(" %x")).toBe("%%  %x%%");
  expect(annotationMarkup("%x", "🔴")).toBe("%%🔴 %x%%");
});

test("a run Lazuli never writes is shown as written", () => {
  expect(decodeNote("a\\%b")).toBe("a\\%b");
  expect(decodeNote("a\\\\\\%b")).toBe("a\\\\\\%b");
  expect(decodeNote("tail\\")).toBe("tail\\");
});

test("every written note decodes by the page's three reading steps for random long notes", () => {
  let s = 12345;
  const next = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 3000; i++) {
    let note = "";
    const len = 8 + Math.floor(next() * 20);
    for (let j = 0; j < len; j++) note += ALPHABET[Math.floor(next() * 4)];
    expect(decodeNote(encodeNote(note))).toBe(note);
    expect(encodeNote(note)).not.toContain("%%");
  }
});
