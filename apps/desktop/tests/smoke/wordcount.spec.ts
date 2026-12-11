import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import {
  addDocument,
  editorText,
  emitEvent,
  exists,
  projectsDir,
  read,
  row,
  until,
} from "./support";
import { insertAtCursor, openTitle, statusWords } from "./wordcountPage";

const name = "Count Check";
const manuscript = (file: string) => join(projectsDir(), name, "Manuscript", file);

// Plain text with no Markdown marks. Nine words: "café" is one.
const sentence = "The quiet lake held the café lights until morning";
// Five more words after the sentence. Nine plus five is fourteen.
const second = " and a second sentence follows";
// The live preview hides the marks, but the editor's text still holds them, so it equals the file.
// Marks the count has to cut out: the bold stars and the link target are not words. "plus", "bold",
// "words", "and", "a" and "link" are six. Fourteen plus six is twenty.
const marked = " plus **bold** words and a [link](https://example.com/page)";
const full = sentence + second + marked;

// Waits until the status bar shows the count, and names the last text it saw if it never does.
async function expectWords(count: number): Promise<void> {
  const want = `${count} words`;
  let seen = "";
  await browser
    .waitUntil(
      async () => {
        seen = await browser.execute(statusWords);
        return seen === want;
      },
      { timeout: 20_000, interval: 250, timeoutMsg: `the status bar never showed "${want}"` },
    )
    .catch((error: Error) => {
      throw new Error(`${error.message}; it last showed "${seen}"`);
    });
}

// Opens a Document the way a writer does and waits until the breadcrumb names it and the editor
// shows it. The breadcrumb matters when two Documents hold the same text, as two empty ones do.
async function open(title: string, expected: string): Promise<void> {
  await row(title).click();
  await until(
    `${title} in the breadcrumb`,
    async () => (await browser.execute(openTitle)) === title,
  );
  await until(`${title} in the editor`, async () => (await editorText()) === expected);
}

// Types after what is there: the cursor goes to the end first, then the text goes in as one input.
async function typeAtEnd(text: string, expected: string): Promise<void> {
  await $('[aria-label="Document text"]').click();
  await browser.keys(["Control", "End"]);
  const inserted = await browser.execute(insertAtCursor, text);
  if (!inserted) throw new Error("the editor refused the inserted text");
  await until("the editor to hold the typed text", async () => (await editorText()) === expected);
}

describe("the word count in the built app", () => {
  before(async () => {
    mkdirSync(projectsDir(), { recursive: true });
    await $("button=New project…").waitForExist({ timeout: 30_000 });
    await emitEvent("new-project-requested", { parentDir: projectsDir() });
    const dialog = $('[role="dialog"]');
    await dialog.waitForExist({ timeout: 10_000 });
    await dialog.$('//label[.//span[normalize-space()="Name"]]//input').click();
    await browser.keys(name);
    await dialog.$("button=Create").click();
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 10_000 });
    await addDocument("Counting");
    await addDocument("Other");
    await until(
      "both files",
      () => exists(manuscript("Counting.md")) && exists(manuscript("Other.md")),
    );
  });

  it("an empty Document shows 0 words", async () => {
    // Other is the Document the last addDocument left open.
    await expectWords(0);
    await open("Counting", "");
    await expectWords(0);
  });

  it("typing a sentence shows its word count", async () => {
    await typeAtEnd(sentence, sentence);
    await expectWords(9);
  });

  it("a second insertion changes the count", async () => {
    await typeAtEnd(second, sentence + second);
    await expectWords(14);
  });

  it("Markdown marks and link targets are not counted, and the saved file holds the text", async () => {
    await typeAtEnd(marked, full);
    await expectWords(20);
    // The save follows the 1 s debounce. The file is the typed text, so the count was of real text.
    await until("the saved text", () => read(manuscript("Counting.md")) === full);
  });

  it("the count follows the open Document", async () => {
    await open("Other", "");
    await expectWords(0);
    await open("Counting", full);
    await expectWords(20);
  });
});
