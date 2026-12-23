# Release checklist

The manual checks for a release build. They cover what the automated suites cannot reach: the in-app menu bar, real input methods, a real window manager, the native file dialog, and Obsidian. Run them on Arch with the packages from the draft release (see `docs/releasing.md`, step 10). Every row has a result box.

**Most rows are run by an agent.** The `verify-lazuli` skill (`.claude/skills/verify-lazuli/`) starts the build in an isolated virtual KWin session, drives it with real pointer and key input (Mozc through fcitx5 included), and writes a pass/fail report with screenshots: `.claude/skills/verify-lazuli/scripts/run.sh <AppImage> --out <dir> --release-dir <dir with SHA256SUMS and the .deb>`. The **Run by** column says which group covers each row. Only one part of one row is left for a person: the shadow and blur half of row 29 (see its cell). The first run failed seven rows (2, 7a, 7b, 17, 28, 30, 33), each with a ticket; a rerun on a new AppImage from `main` passed every automated row (`.plan/maps/alpha-build/assets/verify-lazuli-rerun-report.md`). Row 27 is Windows only and not applicable to a release that ships Linux packages only. The first run is in `.plan/maps/alpha-build/assets/verify-lazuli-report.md`. A failed row becomes a new ticket on the alpha-build map before the release goes out.

**Known limitation to print in the release notes:** window position is not restored on Wayland. Tiling compositors and scripts set a tiled window's size.

## Setup

Do this once per release build.

1. Download the AppImage, the `.deb` and `SHA256SUMS` from the draft. In that folder run `sha256sum --check SHA256SUMS`. Every line must say `OK`. ☐ *(agent: `setup`, S1)*
2. Make the AppImage executable and start it: `chmod +x Lazuli_*.AppImage && ./Lazuli_*.AppImage`. It opens a window. ☐ (This is the "AppImage launches on Arch" gate.) *(agent: `setup`, S2)*
3. Keep a raw binary for the rows that name it: `target/release/lazuli-desktop` from a local `bun run tauri build`, or the binary from the installed `.deb` at `/usr/bin/lazuli-desktop`. *(agent: `run.sh` unpacks the `.deb` and runs its binary on the host's WebKitGTK)*
4. Make a scratch Project. In the app choose File > New Project…. The dialog opens at once, with Location set to your home folder. Use Choose… to pick a folder you can delete, and name the Project `Release check`. *(agent: `setup`, S4 to S4c, including the native folder dialog)*
5. Write the long chapter into it. The script writes a 10,000-word Markdown file with every v0.1.0 form and never lives in git:

   ```sh
   bun run scripts/make-chapter.ts "<Project folder>/Manuscript/Chapter 10k.md"
   ```

   The file shows up in the Binder within a second or two. *(agent: `setup`, S5)*
6. Packages needed on the machine: `fcitx5`, `fcitx5-mozc` (or another IME), `hunspell` and `hunspell-en_us`. *(prerequisite; the agent run needs the host tools listed in the skill's SKILL.md)*

Record the build under test: version ______ commit ______ date ______

## Rows

Run each row in **light and dark** where it says so. Switch with View > Theme > Light or Dark.

### Text input (ticket 027)

| # | Step | Expected | Run by | Pass |
|---|---|---|---|---|
| 1 | Open a Document. Type `teh recieve wrold` and a space. | Three red underlines. Right-click one: suggestions show. | agent: `text` | ☐ |
| 2 | Press Backspace once, so the caret sits right after `wrold`. Then press Space. | After Backspace, `teh` and `recieve` stay underlined; `wrold` has none while the caret touches it, which is how WebKitGTK works. After Space all three are underlined again. | agent: `text` | ☐ |
| 3 | Press Enter. | The underlines on the line above stay. | agent: `text` | ☐ |
| 4 | With Mozc on, type `nihongo` and stop. | `にほんご` shows inline in the editor, underlined. | agent: `ime` | ☐ |
| 5 | Press Space. | The candidate popup sits under the cursor. | agent: `ime`. Checks what the app hands the input method; the popup itself is drawn by fcitx5 or Plasma and does not render in a virtual session | ☐ |
| 6 | Press Enter. | `日本語` lands once, no duplicates. The cursor goes to the end of it, not to a new line. | agent: `ime` | ☐ |
| 7 | Repeat 4 to 6 inside `**bold**` and at the end of a heading. | It lands in the right place, nothing garbled. | agent: `ime` | ☐ |
| 7a | With Mozc on, type `nihongo`, Space, Enter, then hold Ctrl and press Backspace. Then press Enter. Repeat inside `**bold**` and at the end of a heading. Then turn the IME off, type `one two` and press Ctrl+Backspace. | `日本語` turns back into an open composition, shown once and never twice, and Enter commits it once. With the IME off only `two` is deleted. On a webview that carries out the input method's delete (none known today), type `日本語` twice first: one copy stays. | agent: `ime` | ☐ |
| 7b | With Mozc on, repeat the first part of 7a (through the final Enter) in the New project name, the Binder rename field, Find and Replace with. | Each field shows `日本語` once, before and after Enter. | agent: `ime` | ☐ |
| 8 | Type `nihongo`, then press Escape. | The preedit text disappears, nothing is left behind. | agent: `ime` | ☐ |
| 9 | AppImage only: remove `hunspell-en_us` (or run on a machine without it), repeat row 1. | Note the result: underlines or none. Not a failure either way. | agent: `text`. Masks the dictionaries in a private mount namespace; records the result | ☐ |
| 10 | On a GNOME or X11 desktop if you have one, repeat rows 4 to 6. | Same as above. Skip and say so if you have none. | agent: `ime`, on the X11 input path (XIM in Xwayland). A GNOME or real X11 session is not run (see the report) | ☐ |

### In-app menu and windows (tickets 036, 048, 049, 062)

| # | Step | Expected | Run by | Pass |
|---|---|---|---|---|
| 11 | Help > About Lazuli. | A small About window opens with the right title and takes focus. | agent: `menus` | ☐ |
| 12 | Help > Keyboard Shortcuts. | The shortcuts window opens. | agent: `menus` | ☐ |
| 13 | Open a Document. In a terminal run `chmod -R a-w "<Project folder>"`, then type a character and wait a few seconds. | The Save failed dialog appears. Choose **Save a copy…**: the native GTK save dialog opens, and the file you pick is written with the Document's text. The dialog also has a Details block and, after the copy, Show in folder, which opens the folder holding it. Afterwards run `chmod -R u+w "<Project folder>"` and use Retry or Close anyway. | agent: `menus` | ☐ |
| 14 | View > Focus mode (menu bar in the title bar), then press Esc. Do it again with F11. Run both in light and dark. | The menu row and F11 both enter it. Esc leaves it and puts the cursor back in the text. | agent: `menus` | ☐ |
| 15 | In focus mode, look at the screen edge to edge. | The window fills the screen. The title bar and its menus are hidden, Alt and F10 do nothing, and they return on Esc. | agent: `menus` | ☐ |

### Window and long chapter (tickets 041, 042, 050)

| # | Step | Expected | Run by | Pass |
|---|---|---|---|---|
| 16 | On Wayland with the window floating, resize it, quit, relaunch. | The window keeps its size. Record the display scale and the sizes: scale ____ saved ____ measured ____. | agent: `window` | ☐ |
| 17 | Quit. Launch with `GDK_BACKEND=x11 ./Lazuli_*.AppImage`, move the window, quit, relaunch the same way. | The position is restored. Then launch normally on Wayland: the saved position is unchanged. | agent: `window` | ☐ |
| 18 | Open `Chapter 10k` from the Binder. Do this in the AppImage and in the raw binary, light and dark. | It opens within about 100 ms, with the live preview drawn. Say if you can see it lag. | agent: `window` | ☐ |
| 19 | Scroll from the top to the bottom and back with the wheel and with Page Down. | Smooth, no stutter or blank areas. | agent: `window` | ☐ |
| 20 | Type a word in the middle of the chapter. | The text appears with no visible delay. | agent: `window` | ☐ |

### Row 21: dropped

The planning decision called for a hidden Linux renderer-fallback switch. No ticket built one, and the user dropped the row on 2026-12-11 because nobody has hit a GPU problem. Ticket 054 found the stutter in our code, so no switch was built.

### Obsidian round-trip (done-list item 4)

Open the scratch Project as an Obsidian vault and edit it in both apps. Use a copy of the Project, never a real manuscript.

1. Close Lazuli. Copy the Project twice: `cp -a "Release check" /tmp/rt-before` and `cp -a "Release check" /tmp/rt-work`. Open `/tmp/rt-work` in Obsidian with File > Open folder as vault.
2. In Obsidian: edit the body of one Document, and change one value in another Document's Properties panel. Close Obsidian.
3. Open `/tmp/rt-work` in Lazuli. In Lazuli: rename a third Document and edit its body. Quit Lazuli.
4. Run the diff and read it:

   ```sh
   diff -rq /tmp/rt-before /tmp/rt-work
   diff -ru /tmp/rt-before /tmp/rt-work | head -120
   ```

| # | Expected | Run by | Pass |
|---|---|---|---|
| 22 | Only the three Documents you touched differ (two edited in Obsidian, one renamed and edited in Lazuli), plus Lazuli's own `.lazuli/binder.json` and `index.json` and the `.obsidian/` folder Obsidian adds. Nothing else. | agent: `obsidian` | ☐ |
| 23 | The Obsidian body edit changed only that line. The Properties edit rewrote only that file's frontmatter (comments and quoting may be normalised; key order and unknown keys stay). | agent: `obsidian` | ☐ |
| 24 | `.lazuli/` shows no change made by Obsidian. | agent: `obsidian` | ☐ |
| 25 | Every untouched Document is byte-identical: `diff -q` prints nothing for it. | agent: `obsidian` | ☐ |
| 26 | Reopening `/tmp/rt-work` in Lazuli shows all three Documents correctly, with no error and no missing item. | agent: `obsidian` | ☐ |

### Windows drag and drop (ticket 125, unverified)

Every window turns Tauri's drop handler off so the Binder's in-page drag works on Windows. This was read from the Tauri and wry source and never run on Windows. Run these on a Windows build; on Arch, run row 28 only.

| # | Step | Expected | Run by | Pass |
|---|---|---|---|---|
| 27 | On Windows, open a Project and drag a Binder row to another place. | The drop line follows the pointer and the row moves on drop, as it does on Arch. | not applicable to v0.1.0: Linux packages only. Needs a Windows build | ☐ |
| 28 | Drag a file from the file manager onto a Project window, the start window, About and Keyboard Shortcuts. | The page does not change or navigate to the file, and nothing opens. | agent: `dnd` | ☐ |

### Window edge, Binder and Find (tickets 079, 107, 082, 090, 112, 115, 116, 120, 126)

| # | Step | Expected | Run by | Pass |
|---|---|---|---|---|
| 29 | Look at a Project window on your own KWin settings (your shadow and blur), in light and dark. Look at all four corners and edges, then open About. | The corners are rounded (12px) with no square corner or grey frame behind them, a fine hairline edge runs round the window, and the shadow and blur you set draw behind it as for other windows. Say what looks wrong and on which setting. On GNOME, repeat if you have it. | agent: `edge` for the corners, the hairline and the About window (29a); **human** for the shadow and blur (29b): this virtual output draws no shadow even for a decorated control window, so only your own KWin can show it | ☐ |
| 30 | Drag a Binder row to another place, then drop it onto a Folder, then onto the Trash. Then quickly drag and drop another row. | A drop line follows the pointer and the dragged row dims in the list (the ghost under the pointer may not dim). Each drop moves the row once, even a quick one. The Trash drop shows an Undo toast, and Undo puts it back. | agent: `binder` | ☐ |
| 31 | Select a row and press Alt+Down, then Alt+Up. | The row moves one place each time. | agent: `binder` | ☐ |
| 32 | Move a Document to the Trash with the Delete key. In the Trash, select it and press Backspace. Trash another and press Delete on its Trash row. | Delete shows the Undo toast. Backspace puts a top-level row back. Delete on a top-level Trash row asks first, with focus on Cancel, and removes only that item. | agent: `binder` | ☐ |
| 33 | Choose Edit > Empty Trash… with nothing in the Trash. | A toast says "The Trash is already empty." | agent: `binder` | ☐ |
| 34 | Press Ctrl+F in a long Document, type a word that appears on the first line, then press Enter to step on. | The card shows the count, the current match is filled, and the first-line match is not hidden under the card. | agent: `binder` | ☐ |

## Recording a result

Paste the row numbers that passed and the ones that failed into ticket 030. For a failed row, write what happened and open a new ticket on the alpha-build map, blocked by nothing. The release ticket waits for it. A row you could not run (no GNOME machine) is recorded as skipped with the reason, not as passed.
