"""Build 078-preview.html: the 078 proposal in light (top row) and dark (bottom row).

Usage: python3 078-preview-build.py <fonts-dir>
<fonts-dir> holds the unpacked @fontsource-variable packages (inter, literata, jetbrains-mono),
each under <name>/package/. Their Latin files are embedded so the page shows the bundled faces.
"""

import base64
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
TOKENS = ROOT / "design-system" / "tokens.css"
OUT = HERE / "078-preview.html"

FACES = [
    ("Inter Variable", "inter/package/files/inter-latin-wght-normal.woff2", "normal", "100 900"),
    ("Literata Variable", "literata/package/files/literata-latin-opsz-normal.woff2", "normal", "200 900"),
    ("Literata Variable", "literata/package/files/literata-latin-opsz-italic.woff2", "italic", "200 900"),
    ("JetBrains Mono Variable", "jetbrains-mono/package/files/jetbrains-mono-latin-wght-normal.woff2", "normal", "100 800"),
]


def drop_block(css: str, opener: str) -> str:
    while (start := css.find(opener)) != -1:
        depth, i = 0, css.index("{", start)
        while True:
            depth += {"{": 1, "}": -1}.get(css[i], 0)
            i += 1
            if depth == 0:
                break
        css = css[:start] + css[i:]
    return css


def scoped_tokens() -> str:
    css = drop_block(TOKENS.read_text(), "@media (prefers-color-scheme: dark)")
    css = css.replace(':root[data-theme="dark"]', ".lz-dark")
    return css.replace(':root[data-theme="light"]', ".lz-light")


def font_faces(fonts: Path) -> str:
    rules = []
    for family, rel, style, weight in FACES:
        data = base64.b64encode((fonts / rel).read_bytes()).decode()
        rules.append(
            f'@font-face{{font-family:"{family}";font-style:{style};font-weight:{weight};'
            f'font-display:block;src:url(data:font/woff2;base64,{data}) format("woff2");}}'
        )
    return "\n".join(rules)


CSS = """
* { box-sizing: border-box; }
body { margin: 0; background: #d9dce2; font: 13px/1.4 system-ui, sans-serif; }
.theme { padding: 24px 28px 32px; background: var(--lz-bg-canvas); color: var(--lz-text-primary); }
.theme > h1 { margin: 0 0 16px; font: 600 var(--lz-text-xl) var(--lz-font-ui); }
.wrap { font-family: var(--lz-font-ui); font-size: var(--lz-text-md); line-height: var(--lz-leading-ui); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 20px; align-items: start; }
.panel { background: var(--lz-bg-page); border: 1px solid var(--lz-border-subtle); border-radius: var(--lz-radius-lg); padding: 16px; box-shadow: var(--lz-shadow-sm); min-width: 0; }
.panel > h2 { margin: 0 0 4px; font-size: var(--lz-text-lg); font-weight: 600; }
.panel > .note { margin: 0 0 12px; color: var(--lz-text-secondary); font-size: var(--lz-text-sm); }
.tag { display: inline-block; font-size: var(--lz-text-xs); color: var(--lz-text-tertiary); margin: 10px 0 4px; text-transform: uppercase; letter-spacing: .04em; }

.ms { font-family: var(--lz-font-manuscript); font-size: var(--lz-ms-size); line-height: var(--lz-ms-leading); margin: 0; }
.ms.h { font-size: 30px; line-height: 1.2; font-weight: 500; }
.ms.before { font-family: "Literata", "Source Serif 4", Georgia, serif; }
.ui.before { font-family: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif; }
.mono { font-family: var(--lz-font-mono); font-size: var(--lz-text-sm); color: var(--lz-text-secondary); }
table.sz { width: 100%; border-collapse: collapse; font-size: var(--lz-text-sm); font-variant-numeric: tabular-nums; }
table.sz td { padding: 3px 0; border-bottom: 1px solid var(--lz-border-subtle); }
table.sz td:last-child { text-align: right; }

.btn { height: var(--lz-control-lg); padding: 0 14px; border-radius: var(--lz-radius-md); border: 0; font: 500 var(--lz-text-md) var(--lz-font-ui); cursor: pointer; transition: transform var(--lz-duration-fast) var(--lz-ease-out); }
.btn.primary { background: var(--lz-accent); color: var(--lz-text-on-accent); }
.btn.primary.hover { background: var(--lz-accent-hover); }
.btn.secondary { background: var(--lz-bg-hover); color: var(--lz-text-primary); }
.btn.secondary.hover { background: var(--lz-bg-active); }
.btn.danger { background: var(--lz-danger); color: var(--lz-text-on-danger); }
.btn.danger.hover { background: var(--lz-danger-hover); }
.btn.press, .btn:active:not([disabled]) { transform: scale(var(--lz-scale-press)); }
.btn.focus, .btn:focus-visible { outline: var(--lz-focus-ring-width) solid var(--lz-focus-ring); outline-offset: var(--lz-focus-ring-offset); }
.btn[disabled] { background: var(--lz-bg-disabled); color: var(--lz-text-disabled); cursor: default; }
.brow-states { display: grid; grid-template-columns: 64px repeat(3, 1fr); gap: 10px 8px; align-items: center; font-size: var(--lz-text-xs); color: var(--lz-text-tertiary); }

.frame { position: relative; height: 300px; border-radius: var(--lz-radius-md); overflow: hidden; background: var(--lz-bg-canvas); border: 1px solid var(--lz-border-subtle); }
.frame.short { height: 260px; }
.scrim { position: absolute; inset: 0; background: var(--lz-scrim); display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; padding: var(--lz-dialog-margin); }
.dialog { container-type: inline-size; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: var(--lz-space-4); width: min(var(--lz-dialog-width-narrow), 100%); max-height: 100%; background: var(--lz-bg-raised); border-radius: var(--lz-radius-lg); padding: var(--lz-space-6); box-shadow: var(--lz-shadow-lg); overflow-wrap: anywhere; }
.dialog h3 { margin: 0; font-size: var(--lz-text-lg); font-weight: 600; }
.dialog .body { min-height: 0; overflow: auto; color: var(--lz-text-secondary); }
.dialog .body p { margin: 0 0 8px; }
.dialog .pth { font: var(--lz-text-sm) var(--lz-font-mono); color: var(--lz-text-tertiary); }
.btns { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--lz-space-3); }
@container (max-width: 239px) { .btns { flex-direction: column-reverse; } .btns .btn { width: 100%; } }
.dialog.tiny { width: min(280px, 100%); }
.enter .scrim { animation: lz-fade var(--lz-duration-fast) var(--lz-ease-out); }
.enter .dialog { animation: lz-pop var(--lz-duration-base) var(--lz-ease-out); }
@keyframes lz-fade { from { opacity: 0; } }
@keyframes lz-pop { from { opacity: 0; transform: scale(var(--lz-scale-enter)); } }

.sidebar { background: var(--lz-bg-sidebar); border-radius: var(--lz-radius-md); padding: 6px; height: 260px; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--lz-scrollbar-thumb) transparent; }
.sidebar::-webkit-scrollbar { width: var(--lz-scrollbar-size); }
.sidebar::-webkit-scrollbar-track { background: transparent; }
.sidebar::-webkit-scrollbar-thumb { background: var(--lz-scrollbar-thumb); border-radius: var(--lz-radius-full); border: var(--lz-scrollbar-thumb-inset) solid transparent; background-clip: content-box; }
.sidebar::-webkit-scrollbar-thumb:hover { background-color: var(--lz-scrollbar-thumb-hover); }
.sec { height: var(--lz-row-height); display: flex; align-items: center; padding: 0 8px; font-size: var(--lz-text-xs); font-weight: 600; color: var(--lz-text-tertiary); text-transform: uppercase; letter-spacing: .04em; }
.row { position: relative; height: var(--lz-row-height); display: flex; align-items: center; gap: 6px; padding: 0 8px 0 calc(8px + var(--d, 0) * 16px); border-radius: var(--lz-radius-sm); color: var(--lz-text-primary); white-space: nowrap; }
.row.sel { background: var(--lz-bg-selected); }
.row.sel-inactive { background: var(--lz-bg-selected-inactive); }
.row.kbd-focus { outline: var(--lz-focus-ring-width) solid var(--lz-focus-ring); outline-offset: calc(var(--lz-focus-ring-width) * -1); }
.row.drop-into { background: var(--lz-bg-selected); }
.sidebar.static { height: auto; overflow: visible; }
.drag-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.drag-pair .row { font-size: var(--lz-text-sm); }
.row.empty { color: var(--lz-text-tertiary); font-size: var(--lz-text-sm); }
.dropline { position: absolute; left: calc(8px + var(--d, 0) * 16px); right: 4px; bottom: -1px; height: var(--lz-dropline-height); background: var(--lz-accent); border-radius: 1px; pointer-events: none; }
.chev { width: 12px; height: 12px; color: var(--lz-text-tertiary); transition: transform var(--lz-duration-fast) var(--lz-ease-out); }
.chev.open { transform: rotate(90deg); }
.ico { width: 14px; height: 14px; color: var(--lz-text-tertiary); flex: none; }

.menubar { display: flex; align-items: center; gap: 2px; height: var(--lz-titlebar-height); padding: 0 6px; background: var(--lz-bg-canvas); border: 1px solid var(--lz-border-subtle); border-radius: var(--lz-radius-md); transition: opacity var(--lz-duration-fast) var(--lz-ease-out); }
.menubar.dim { opacity: var(--lz-opacity-dim); }
.mb { height: var(--lz-menubar-item-height); padding: 0 9px; display: flex; align-items: center; border-radius: var(--lz-radius-sm); color: var(--lz-text-secondary); }
.mb.hover { background: var(--lz-bg-hover); }
.mb.armed { background: var(--lz-bg-active); color: var(--lz-text-primary); outline: var(--lz-focus-ring-width) solid var(--lz-focus-ring); outline-offset: calc(var(--lz-focus-ring-width) * -1); }
.mb.open { background: var(--lz-bg-active); color: var(--lz-text-primary); }
.menu { width: 230px; background: var(--lz-bg-raised); border-radius: var(--lz-radius-lg); padding: var(--lz-menu-padding); box-shadow: var(--lz-shadow-md); border: 1px solid var(--lz-border-subtle); }
.mi { height: var(--lz-menu-row-height); display: flex; align-items: center; gap: 8px; padding: 0 8px; border-radius: var(--lz-radius-sm); color: var(--lz-text-primary); cursor: default; }
.mi[data-active] { background: var(--lz-menu-item-active); }
.mi[aria-disabled="true"] { color: var(--lz-text-disabled); }
.mi .r { margin-left: auto; display: flex; align-items: center; }
.mi kbd { font: var(--lz-text-xs) var(--lz-font-ui); color: var(--lz-text-tertiary); font-variant-numeric: tabular-nums; }
.mi .r svg { width: 12px; height: 12px; color: var(--lz-text-tertiary); }
.sep { height: 1px; background: var(--lz-border-subtle); margin: 4px 0; }
.ctx.enter { animation: lz-fade var(--lz-duration-fast) var(--lz-ease-out); }

.editor { background: var(--lz-bg-page); border: 1px solid var(--lz-border-subtle); border-radius: var(--lz-radius-md); padding: 56px 18px 16px; position: relative; }
.find { position: absolute; top: var(--lz-find-offset); right: var(--lz-find-offset); display: flex; gap: 4px; align-items: center; padding: var(--lz-find-pad); background: var(--lz-bg-raised); border: 1px solid var(--lz-border-subtle); border-radius: var(--lz-radius-lg); box-shadow: var(--lz-shadow-md); }
.ffield { position: relative; width: 210px; height: var(--lz-control-md); border: 1px solid var(--lz-accent); border-radius: var(--lz-radius-md); background: var(--lz-input-bg); box-shadow: 0 0 0 var(--lz-focus-halo-width) var(--lz-focus-halo); display: flex; align-items: center; padding: 0 8px; }
.ffield span.q { flex: 1; }
.fcount { min-width: var(--lz-find-count-width); text-align: right; font-size: var(--lz-text-sm); font-variant-numeric: tabular-nums; color: var(--lz-text-tertiary); }
.fbtn { width: var(--lz-control-md); height: var(--lz-control-md); display: grid; place-items: center; border-radius: var(--lz-radius-sm); color: var(--lz-text-secondary); font-size: var(--lz-text-sm); }
.fbtn.on { background: var(--lz-accent-subtle); color: var(--lz-accent-text); }
.fbtn.focus { outline: var(--lz-focus-ring-width) solid var(--lz-focus-ring); outline-offset: var(--lz-focus-ring-offset); }
mark { color: inherit; background: var(--lz-highlight-search); border-radius: 2px; }
mark.cur { background: var(--lz-highlight-search-current); }

.fm { position: relative; height: 210px; background: var(--lz-bg-page); border: 1px solid var(--lz-border-subtle); border-radius: var(--lz-radius-md); overflow: hidden; display: flex; flex-direction: column; }
.fm .reveal { position: absolute; top: 0; left: 0; right: 0; height: var(--lz-titlebar-height); display: flex; align-items: center; justify-content: space-between; padding: 0 10px; background: var(--lz-bg-canvas); border-bottom: 1px solid var(--lz-border-subtle); box-shadow: var(--lz-shadow-sm); font-size: var(--lz-text-sm); }
.fm .zone { position: absolute; top: 0; left: 0; right: 0; height: var(--lz-focus-reveal-zone); background: repeating-linear-gradient(90deg, var(--lz-accent-subtle) 0 6px, transparent 6px 12px); }
.fm .txt { flex: 1; padding: 52px 24px 0; }
.fm .foot { height: var(--lz-focus-footer-height); display: flex; justify-content: space-between; align-items: center; padding: 0 20px; font-size: var(--lz-text-sm); color: var(--lz-text-tertiary); font-variant-numeric: tabular-nums; }

.rlist { list-style: none; margin: 0; padding: 0; }
.rlist .row { justify-content: space-between; }
.rlist .row small { color: var(--lz-text-tertiary); font-size: var(--lz-text-sm); }
.motion td { padding: 3px 6px 3px 0; border-bottom: 1px solid var(--lz-border-subtle); font-size: var(--lz-text-sm); vertical-align: top; }
.motion td:first-child { font-family: var(--lz-font-mono); font-size: var(--lz-text-xs); color: var(--lz-text-secondary); white-space: nowrap; }
"""

CHEV = '<svg class="chev{cls}" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4.5 3l3 3-3 3"/></svg>'
DOC = '<svg class="ico" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M3.5 1.5h5l2.5 2.5v8.5h-7.5z"/></svg>'
SUB = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4.5 3l3 3-3 3"/></svg>'

PANELS = f"""
<section class="panel">
  <h2>1. Fonts</h2>
  <p class="note">Bundled Inter, Literata (opsz) and JetBrains Mono, Latin files embedded. "Today" is what v0.1.0 draws: the system fallback.</p>
  <span class="tag">078, Literata</span>
  <p class="ms h">Chapter Three</p>
  <p class="ms">The lamp had gone out hours ago, and still she wrote, <em>half by memory</em>, half by the grey light at the window.</p>
  <span class="tag">Today, fallback serif</span>
  <p class="ms before">The lamp had gone out hours ago, and still she wrote, <em>half by memory</em>, half by the grey light at the window.</p>
  <span class="tag">UI: 078 Inter, then today's fallback</span>
  <div>Binder · 1,284 words · Saved</div>
  <div class="ui before">Binder · 1,284 words · Saved</div>
  <div class="mono" style="margin-top:6px">**bold** [[Link]] ^[note]</div>
  <span class="tag">Bundle size</span>
  <table class="sz">
    <tr><td>Inter, wght, upright</td><td>219 KB</td></tr>
    <tr><td>Literata, wght + opsz, upright + italic</td><td>746 KB</td></tr>
    <tr><td>JetBrains Mono, wght, upright</td><td>86 KB</td></tr>
    <tr><td><b>Total in the bundle</b></td><td><b>1.05 MB</b></td></tr>
    <tr><td>Latin files at first paint</td><td>199 KB</td></tr>
  </table>
</section>

<section class="panel">
  <h2>2. Dialog frame</h2>
  <p class="note">Long names wrap, the four Save failed buttons wrap, the scrim is a token. <button class="btn secondary replay" type="button">Replay enter</button></p>
  <div class="frame anim">
    <div class="scrim"><div class="dialog">
      <h3>Lazuli couldn’t save “The_extremely_long_working_title_of_chapter_three_final_v2”</h3>
      <div class="body"><p>The disk is full. Your text is still here.</p><div class="pth">/home/writer/Projects/Novel/Draft/The_extremely_long_working_title_of_chapter_three_final_v2.md</div></div>
      <div class="btns"><button class="btn secondary">Keep editing</button><button class="btn secondary">Save a copy…</button><button class="btn danger">Close anyway</button><button class="btn primary">Retry</button></div>
    </div></div>
  </div>
  <span class="tag">Short, narrow window: body scrolls, title and buttons stay, buttons stack</span>
  <div class="frame short">
    <div class="scrim"><div class="dialog tiny">
      <h3>Open failed</h3>
      <div class="body"><p>Lazuli couldn’t read project.json.</p><p>Line 14: expected a string for “title”.</p><p>The file may have been edited outside Lazuli. Fix it in a text editor, or restore it from a snapshot.</p><div class="pth">/home/writer/Projects/Novel/project.json</div></div>
      <div class="btns"><button class="btn secondary">Show file</button><button class="btn primary">OK</button></div>
    </div></div>
  </div>
</section>

<section class="panel">
  <h2>3. Focus and states</h2>
  <p class="note">One ring colour; press scales to 0.97; disabled keeps readable text and loses the blue.</p>
  <div class="brow-states">
    <span></span><span>Primary</span><span>Secondary</span><span>Danger</span>
    <span>Rest</span><button class="btn primary">Retry</button><button class="btn secondary">Cancel</button><button class="btn danger">Delete</button>
    <span>Hover</span><button class="btn primary hover">Retry</button><button class="btn secondary hover">Cancel</button><button class="btn danger hover">Delete</button>
    <span>Press</span><button class="btn primary press">Retry</button><button class="btn secondary press">Cancel</button><button class="btn danger press">Delete</button>
    <span>Focus</span><button class="btn primary focus">Retry</button><button class="btn secondary focus">Cancel</button><button class="btn danger focus">Delete</button>
    <span>Disabled</span><button class="btn primary" disabled>Retry</button><button class="btn secondary" disabled>Cancel</button><button class="btn danger" disabled>Delete</button>
  </div>
  <span class="tag">Menu bar: hover, armed by Alt (keyboard), open</span>
  <div class="menubar"><span class="mb hover">File</span><span class="mb armed">Edit</span><span class="mb open">View</span><span class="mb">Help</span></div>
  <span class="tag">Menu bar dimmed while a dialog is open</span>
  <div class="menubar dim"><span class="mb">File</span><span class="mb">Edit</span><span class="mb">View</span><span class="mb">Help</span></div>
</section>

<section class="panel">
  <h2>4. Menus</h2>
  <p class="note">One highlight from data-active, 28px rows, disabled rows dim with no hover, tabular kbd, SVG chevron. <button class="btn secondary replay-ctx" type="button">Replay fade</button></p>
  <div class="menu ctx">
    <div class="mi">New Document<span class="r"><kbd>Ctrl+N</kbd></span></div>
    <div class="mi" data-active>Rename<span class="r"><kbd>F2</kbd></span></div>
    <div class="mi">Move to<span class="r">{SUB}</span></div>
    <div class="sep"></div>
    <div class="mi" aria-disabled="true">Put Back<span class="r"><kbd>Ctrl+Z</kbd></span></div>
    <div class="mi">Move to Trash<span class="r"><kbd>Del</kbd></span></div>
    <div class="mi" aria-disabled="true">Empty Trash…</div>
  </div>
</section>

<section class="panel">
  <h2>5. Find card</h2>
  <p class="note">28px controls, count in a reserved 12ch, current match in a stronger orange.</p>
  <div class="editor">
    <div class="find"><div class="ffield"><span class="q">lamp</span><span class="fcount">2 of 14</span></div><span class="fbtn on">Aa</span><span class="fbtn">↑</span><span class="fbtn">↓</span></div>
    <p class="ms" style="font-size:16px">The <mark>lamp</mark> had gone out hours ago. She lit a second <mark class="cur">lamp</mark> from the first, and the <mark>lamp</mark>light caught the page.</p>
  </div>
  <span class="tag">Count widths: no reflow</span>
  <div class="ffield" style="box-shadow:none;border-color:var(--lz-input-border)"><span class="q">x</span><span class="fcount">No matches</span></div>
  <div class="ffield" style="box-shadow:none;border-color:var(--lz-input-border);margin-top:4px"><span class="q">x</span><span class="fcount">999+ matches</span></div>
</section>

<section class="panel">
  <h2>6. Focus mode</h2>
  <p class="note">Pointer resting in the striped 8px zone reveals the title bar as an overlay with a way out. Footer 32px.</p>
  <div class="fm">
    <div class="reveal"><span>Novel — Chapter Three</span><button class="btn secondary" style="height:var(--lz-control-md)">Leave focus mode</button></div>
    <div class="txt"><p class="ms" style="font-size:16px">The lamp had gone out hours ago, and still she wrote.</p></div>
    <div class="foot"><span>Esc to leave</span><span>1,284 words</span></div>
  </div>
  <span class="tag">Hidden state: only the reveal zone</span>
  <div class="fm" style="height:120px"><div class="zone"></div><div class="txt" style="padding-top:24px"><p class="ms" style="font-size:16px">The lamp had gone out hours ago.</p></div><div class="foot"><span></span><span>1,284 words</span></div></div>
</section>

<section class="panel">
  <h2>7 and 8. Binder rows, drop line, empty rows, scrollbar</h2>
  <p class="note">28px rows. Selected with focus, selected without, keyboard ring, an absolute drop line, a folder drop, quiet empty rows, a thin themed scrollbar.</p>
  <div class="sidebar">
    <div class="sec">Draft</div>
    <div class="row">{CHEV.format(cls=" open")}Part One</div>
    <div class="row sel" style="--d:1">{DOC}Chapter One</div>
    <div class="row kbd-focus" style="--d:1">{DOC}Chapter Two</div>
    <div class="row" style="--d:1">{DOC}Chapter Three</div>
    <div class="row" style="--d:1">{DOC}Chapter Four</div>
    <div class="row">{CHEV.format(cls="")}Part Two</div>
    <div class="row">{CHEV.format(cls="")}Part Three</div>
    <div class="sec">Research</div>
    <div class="row empty" style="--d:1">Nothing here yet</div>
    <div class="sec">Trash</div>
    <div class="row empty" style="--d:1">Trash is empty</div>
    <div class="sec">Unfocused tree</div>
    <div class="row sel-inactive" style="--d:1">{DOC}Chapter One</div>
    <div class="row" style="--d:1">{DOC}Notes</div>
  </div>
  <span class="tag">While dragging: between rows, or into a folder</span>
  <div class="drag-pair">
    <div class="sidebar static"><div class="row" style="--d:1">{DOC}Chapter Three<span class="dropline" style="--d:1"></span></div><div class="row" style="--d:1">{DOC}Chapter Four</div></div>
    <div class="sidebar static"><div class="row drop-into">{CHEV.format(cls="")}Part Two</div><div class="row">{CHEV.format(cls="")}Part Three</div></div>
  </div>
  <span class="tag">Start screen recents: no standing fill on the first row</span>
  <ul class="rlist"><li class="row">Novel<small>~/Projects</small></li><li class="row kbd-focus">Short stories<small>~/Writing</small></li><li class="row">Essays<small>~/Writing</small></li></ul>
</section>

<section class="panel">
  <h2>9 and 10. Motion and scrollbar tokens</h2>
  <p class="note">Opacity and transform only. No motion on hover, drag indicators or keyboard-opened UI.</p>
  <table class="motion">
    <tr><td>--lz-duration-fast</td><td>100ms: chevron, press, scrim, context menu fade, menu bar dim</td></tr>
    <tr><td>--lz-duration-base</td><td>160ms: dialog enter, focus-mode title bar reveal</td></tr>
    <tr><td>--lz-duration-hint</td><td>240ms (= slow): focus hint fade</td></tr>
    <tr><td>--lz-scale-enter</td><td>0.96, dialog only; 1 under reduced motion</td></tr>
    <tr><td>--lz-scale-press</td><td>0.97, buttons; 1 under reduced motion</td></tr>
    <tr><td>Instant</td><td>menu bar popups, Find and its replace row, focus mode on/off, hover fills, drop line, Binder children</td></tr>
    <tr><td>--lz-scrollbar-*</td><td>10px gutter, 6px thumb, transparent track</td></tr>
  </table>
</section>
"""

PAGE = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>078 design-system proposal preview</title>
<style>
{fonts}
{tokens}
{css}
</style></head>
<body>
<div class="theme lz-light"><div class="wrap" data-proposal="078"><h1>078 proposal · Light</h1><div class="grid">{panels}</div></div></div>
<div class="theme lz-dark"><div class="wrap" data-proposal="078"><h1>078 proposal · Dark</h1><div class="grid">{panels}</div></div></div>
<script>
for (const b of document.querySelectorAll(".replay")) b.addEventListener("click", () => {{
  const f = b.closest(".panel").querySelector(".anim");
  f.classList.remove("enter"); void f.offsetWidth; f.classList.add("enter");
}});
for (const b of document.querySelectorAll(".replay-ctx")) b.addEventListener("click", () => {{
  const m = b.closest(".panel").querySelector(".ctx");
  m.classList.remove("enter"); void m.offsetWidth; m.classList.add("enter");
}});
</script>
</body></html>
"""


def main() -> None:
    fonts = Path(sys.argv[1])
    OUT.write_text(PAGE.format(fonts=font_faces(fonts), tokens=scoped_tokens(), css=CSS, panels=PANELS))
    print(OUT, OUT.stat().st_size)


if __name__ == "__main__":
    main()
