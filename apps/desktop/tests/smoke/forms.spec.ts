import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { $, browser } from "@wdio/globals";
import { type ImageState, imageStates, type LinkMark, linkMarks, statusMessage } from "./formsPage";
import { findOwnProcess, hasExited } from "./proc";
import { editorText, emitEvent, projectsDir, read, row, until } from "./support";

// Two Projects built on disk by this spec, then opened by path the way the Open dialog would. The
// first folder name has no spaces, the second has some, and the asset protocol scope must cover both.
const plain = "FormsCheck";
const spaced = "Forms Spaced Out";
const closingText = "The end of the harbour road";

// A valid 1x1 PNG, so a decoded image has naturalWidth 1. The IHDR, IDAT and IEND chunks all carry
// their CRC, which the webview checks while it decodes.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/**
 * Writes a Project the way the core lays one out (docs/project-format.md): the marker, an empty
 * Binder and the three sections, then the given files. The app has not seen it yet, so opening it
 * is what indexes the files and gives them their ids.
 */
function buildProject(root: string, files: Record<string, string | Buffer>): void {
  const write = (path: string, data: string | Buffer) => {
    const full = join(root, path);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, data);
  };
  for (const section of ["Manuscript", "Research", "Trash"]) {
    mkdirSync(join(root, section), { recursive: true });
  }
  write(".lazuli/project.json", `${JSON.stringify({ format: 1, labels: [], statuses: [] })}\n`);
  write(
    ".lazuli/binder.json",
    `${JSON.stringify({ manuscript: [], research: [], trash: [], missing: [] })}\n`,
  );
  for (const [path, data] of Object.entries(files)) write(path, data);
}

/** Calls a Rust command from the page the way the generated bindings do. */
async function invokeCommand(cmd: string, args: Record<string, unknown>): Promise<unknown> {
  const outcome = await browser.executeAsync(
    (
      name: string,
      payload: Record<string, unknown>,
      done: (result: { ok: boolean; value: unknown }) => void,
    ) => {
      const internals = (
        window as unknown as {
          __TAURI_INTERNALS__: {
            invoke: (command: string, data: Record<string, unknown>) => Promise<unknown>;
          };
        }
      ).__TAURI_INTERNALS__;
      internals.invoke(name, payload).then(
        (value) => done({ ok: true, value }),
        (error) => done({ ok: false, value: String(JSON.stringify(error) ?? error) }),
      );
    },
    cmd,
    args,
  );
  if (!outcome.ok) throw new Error(`${cmd} failed: ${String(outcome.value)}`);
  return outcome.value;
}

const dataDir = (): string => {
  const dir = process.env.LAZULI_DATA_DIR;
  if (!dir) throw new Error("LAZULI_DATA_DIR is not set; run the suite through wdio.conf.ts");
  return dir;
};

const loadedImages = async (count: number): Promise<ImageState[]> => {
  let last: ImageState[] = [];
  await until(`${count} images to load through the asset protocol`, async () => {
    last = await browser.execute(imageStates);
    return last.length === count && last.every((image) => image.loaded && !image.broken);
  });
  return last;
};

// The webview loads Project images from asset://localhost/<encoded path> (http://asset.localhost on
// Windows), so any other scheme means the app did not go through the protocol.
const ASSET = /^(asset:\/\/localhost|https?:\/\/asset\.localhost)\//;

// Click through the page's own elements. A link is a mark, so the center of its shown text is where
// a writer would click.
const linkMark = (text: string) =>
  $(`//*[@aria-label="Document text"]//*[contains(@class,"lp-wiki")][normalize-space()="${text}"]`);

describe("the live preview forms in the built app", () => {
  before(async () => {
    const root = join(projectsDir(), plain);
    buildProject(root, {
      "Manuscript/Opening.md":
        "Go on to [[Closing Chapter]] or to [[Nowhere Ever]].\n\n" +
        "![plain](Research/Pictures/plain.png)\n\n" +
        "![up](../Research/Pictures/up.png)\n",
      "Manuscript/Closing Chapter.md": closingText,
      "Research/Pictures/plain.png": PNG,
      "Research/Pictures/up.png": PNG,
    });
    buildProject(join(projectsDir(), spaced), {
      "Manuscript/Chapter One.md":
        "![[harbour map.png]]\n\n![by path](Research/Maps/harbour%20map.png)\n",
      "Research/Maps/harbour map.png": PNG,
    });

    await $("button=New project…").waitForExist({ timeout: 30_000 });
    // The folder picker is native, so open by path through the command the picker's answer calls.
    // This window has no Project, so the Project takes it, and the shell's own attach event makes
    // the page read it.
    const opened = (await invokeCommand("project_open", { path: root })) as { kind: string };
    assert.equal(opened.kind, "opened", "the start window takes the Project");
    await emitEvent("project-attached", null);
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 20_000 });
    await browser.waitUntil(async () => (await browser.getTitle()) === plain, {
      timeout: 10_000,
      timeoutMsg: "the window never took the Project's name",
    });
  });

  it("opening a Project indexes the files built on disk", async () => {
    for (const title of ["Opening", "Closing Chapter"]) {
      await row(title).waitForExist({ timeout: 10_000 });
      assert.equal(
        await row(title).getAttribute("data-kind"),
        "document",
        `${title} is a Document`,
      );
    }
  });

  it("Project images load through the asset protocol, by a plain path and by a ../ path", async () => {
    await row("Opening").click();
    await until("Opening in the editor", async () => (await editorText()).includes("Nowhere Ever"));
    const images = await loadedImages(2);
    for (const name of ["plain.png", "up.png"]) {
      const image = images.find((candidate) => candidate.src.endsWith(`%2F${name}`));
      assert.ok(image, `an image for ${name}: ${JSON.stringify(images)}`);
      assert.match(image.src, ASSET, `${name} loads through the asset protocol`);
      assert.ok(image.src.includes(plain), `${name} comes from this Project's folder`);
    }
  });

  it("a click on a Document link opens that Document", async () => {
    await row("Opening").click();
    await until("Opening in the editor", async () => (await editorText()).includes("Nowhere Ever"));
    await until("both links drawn", async () => (await browser.execute(linkMarks)).length === 2);
    const marks: LinkMark[] = await browser.execute(linkMarks);
    assert.deepEqual(
      marks.map((mark) => [mark.text, mark.missing]),
      [
        ["Closing Chapter", false],
        ["Nowhere Ever", true],
      ],
    );

    await linkMark("Closing Chapter").click();
    await until("Closing Chapter in the editor", async () => (await editorText()) === closingText);
    assert.equal(await row("Closing Chapter").getAttribute("aria-selected"), "true");
    assert.equal(await row("Opening").getAttribute("aria-selected"), "false");
  });

  it("a missing link shows its status message and opens nothing", async () => {
    await row("Opening").click();
    await until("Opening in the editor", async () => (await editorText()).includes("Nowhere Ever"));
    await until("the links drawn", async () => (await browser.execute(linkMarks)).length === 2);

    await linkMark("Nowhere Ever").click();
    // The note stays for four seconds, which the 250 ms poll catches.
    await until(
      "the missing link's message",
      async () => (await browser.execute(statusMessage)) === "No Document named Nowhere Ever",
    );
    assert.equal(await row("Opening").getAttribute("aria-selected"), "true");
    assert.ok((await editorText()).includes("Nowhere Ever"), "the editor still shows Opening");
  });

  it("an image loads in a Project whose folder name has spaces", async function () {
    if (process.platform !== "linux") this.skip();
    this.timeout(150_000);
    // A second Project would open in a window the driver may not see, so end this session and let the
    // app start again on the second Project instead, the way documents.spec relaunches. SIGTERM runs
    // the quit flush. The open list in state.json then names only the spaced Project, so launch
    // reopens exactly that one.
    const pid = findOwnProcess("lazuli-desktop", "LAZULI_DATA_DIR", dataDir());
    process.kill(pid, "SIGTERM");
    await until("the app to exit", () => hasExited(pid), 30_000);

    const file = join(dataDir(), "state.json");
    const state = JSON.parse(read(file)) as Record<string, unknown>;
    state.openProjects = [join(projectsDir(), spaced)];
    writeFileSync(file, JSON.stringify(state));
    await browser.reloadSession();

    await browser.waitUntil(async () => (await browser.getTitle()) === spaced, {
      timeout: 30_000,
      timeoutMsg: "the Project with spaces never opened at launch",
    });
    await $('[role="tree"][aria-label="Binder"]').waitForExist({ timeout: 20_000 });
    await row("Chapter One").waitForExist({ timeout: 10_000 });
    await row("Chapter One").click();
    await until("Chapter One in the editor", async () => (await editorText()).includes("harbour"));

    const images = await loadedImages(2);
    for (const image of images) {
      assert.match(image.src, ASSET, "loads through the asset protocol");
      assert.ok(
        image.src.includes("Forms%20Spaced%20Out"),
        `the address holds the encoded folder name: ${image.src}`,
      );
      assert.ok(
        image.src.endsWith("harbour%20map.png"),
        `the file name's space is encoded: ${image.src}`,
      );
    }
  });
});
