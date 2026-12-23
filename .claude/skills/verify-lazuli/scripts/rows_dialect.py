"""Ticket 012: the four Obsidian dialect checks of 012-vault/CHECKLIST.md, answered by Obsidian itself on a copy of the vault."""
import json, shutil, subprocess
from ctx import *
from rows_obsidian import CDP, PORT

ROWS = ["D1", "D2", "D3", "D4"]
VAULT_SRC = os.path.join(REPO, ".plan/maps/alpha-planning/assets/012-vault")


def run():
    obsidian = shutil.which("obsidian")
    vault = os.path.join(WORK, "012-vault")
    shutil.rmtree(vault, ignore_errors=True)
    shutil.copytree(VAULT_SRC, vault)
    cfg = os.path.join(os.environ["XDG_CONFIG_HOME"], "obsidian")
    os.makedirs(cfg, exist_ok=True)
    json.dump({"vaults": {"0123456789abcdef": {"path": vault, "ts": 1, "open": True}}}, open(os.path.join(cfg, "obsidian.json"), "w"))
    log = open(os.path.join(OUT, "obsidian-dialect.log"), "wb")
    ob = subprocess.Popen([obsidian, f"--remote-debugging-port={PORT}", "--no-sandbox", "--ozone-platform=x11"], stdout=log, stderr=log, start_new_session=True)
    out = {}
    try:
        cdp = None
        for _ in range(40):
            try:
                cdp = CDP(); break
            except Exception:
                sleep(1)
        wait_for(lambda: cdp.eval("!!(window.app && app.vault && app.vault.getMarkdownFiles().length>5)"), 40)
        out["version"] = cdp.eval("(window.electron&&electron.ipcRenderer&&'')||(typeof apiVersion!=='undefined'?apiVersion:'')||''") or (cdp.eval("navigator.userAgent.match(/obsidian\\/([\\d.]+)/i)?.[1]||''"))
        cdp.eval("app.vault.setConfig('alwaysUpdateLinks', true); app.vault.setConfig('newLinkFormat','shortest'); 1")
        open_js = lambda path, mode: f"""(async()=>{{const f=app.vault.getAbstractFileByPath({json.dumps(path)});const l=app.workspace.getLeaf(false);
          await l.setViewState({{type:'markdown',state:{{file:f.path,mode:{json.dumps('preview' if mode=='preview' else 'source')},source:false}}}});await new Promise(r=>setTimeout(r,1500));return 1}})()"""
        marks_js = "(()=>[...document.querySelectorAll('.workspace-leaf.mod-active mark, .workspace-leaf.mod-active .cm-highlight')].filter(m=>m.offsetParent!==null).map(m=>[m.textContent,getComputedStyle(m).backgroundColor]))()"
        for form, path in (("form1", "1 Emoji highlights.md"), ("form2", "2 Comment.md")):
            for mode in ("live", "preview"):
                cdp.eval(open_js(path, mode))
                out[f"{form}_{mode}_marks"] = cdp.eval(marks_js)
                sel = ".workspace-leaf.mod-active .markdown-preview-view" if mode == "preview" else ".workspace-leaf.mod-active .cm-content"
                out[f"{form}_{mode}_visible"] = cdp.eval(f"(()=>{{const e=document.querySelector({json.dumps(sel)});return !!e&&e.offsetParent!==null}})()")
                out[f"{form}_{mode}_text"] = cdp.eval(f"(document.querySelector({json.dumps(sel)})||{{}}).innerText") or ""
                if form == "form2" and mode == "live":
                    cdp.eval("(()=>{const e=app.workspace.activeEditor.editor;e.setCursor({line:0,ch:0});return 1})()"); sleep(0.6)
                    out["form2_live_cursor_elsewhere"] = cdp.eval("document.querySelector('.workspace-leaf.mod-active .cm-content').innerText")
                    cdp.eval("(()=>{const e=app.workspace.activeEditor.editor;e.setCursor({line:4,ch:10});return 1})()"); sleep(0.6)
                    out["form2_live_cursor_on_line"] = cdp.eval("document.querySelector('.workspace-leaf.mod-active .cm-content').innerText")
            shot(f"dialect_{form}")
        src = "Deep/Inside/Project/3 Partial paths.md"
        links = ["Part 1/Chapter 1", "Part 2/Chapter 1", "Draft/Part 2/Chapter 1", "A/B", "X/A/B", "Scene", "Draft/Scene", "Chapter 1"]
        out["form3"] = cdp.eval(f"""(()=>{json.dumps(links)}.reduce((o,l)=>{{o[l]={{first:(app.metadataCache.getFirstLinkpathDest(l,{json.dumps(src)})||{{}}).path||null}};return o}},{{}}))()""")
        out["form3_hover_files"] = cdp.eval(f"""Object.fromEntries({json.dumps(links)}.map(l=>[l,(app.metadataCache.getFirstLinkpathDest(l,{json.dumps(src)})||{{}}).path||null]))""")
        read = lambda: cdp.eval("app.vault.adapter.read('4 Rename test.md')")
        out["form4_before"] = read()
        cdp.eval("(async()=>{const f=app.vault.getAbstractFileByPath('Rename me.md');await app.fileManager.renameFile(f,'Renamed note.md');return 1})()"); sleep(1.5)
        out["form4_after_rename"] = read()
        cdp.eval("(async()=>{const f=app.vault.getAbstractFileByPath('Renamed note.md');await app.fileManager.renameFile(f,'Elsewhere/Renamed note.md');return 1})()"); sleep(1.5)
        out["form4_after_move"] = read()
        cdp.eval("(async()=>{const f=app.vault.getAbstractFileByPath('Elsewhere/Scene.md');await app.fileManager.renameFile(f,'Elsewhere/Clash.md');return 1})()"); sleep(1.5)
        out["form4_after_clash"] = read()
        shot("dialect_form4")
        cdp.ws.close()
    finally:
        try:
            os.killpg(ob.pid, 15)
        except ProcessLookupError:
            pass
        sleep(2)
        try:
            os.killpg(ob.pid, 9)
        except ProcessLookupError:
            pass
    json.dump(out, open(os.path.join(OUT, "dialect-results.json"), "w"), ensure_ascii=False, indent=1)
    cols = lambda m: sorted({c for _, c in m})
    seen = all(out[f"{f}_{m}_visible"] for f in ("form1", "form2") for m in ("live", "preview"))
    if not seen:
        for row in ("D1", "D2"):
            R.add(row, "blocked", "both modes must be visible to be compared", f"visible flags {[(k, v) for k, v in out.items() if k.endswith('_visible')]}")
    R.add("D1", "pass" if seen else "blocked", "Obsidian 1.x on a copy of 012-vault: 1 Emoji highlights in Live Preview and Reading view, background colour of every highlight read from the page (result recorded, the checklist has no expected value)",
          f"Obsidian {out.get('version')}: Live Preview highlight colours {cols(out['form1_live_marks'])}; Reading view {cols(out['form1_preview_marks'])}; emoji text kept: {'🔴' in out['form1_preview_text']}", [os.path.join(OUT, "dialect-results.json")])
    R.add("D2", "pass" if seen else "blocked", "2 Comment in both modes; text read with the cursor on and off the line (result recorded)",
          f"Reading view hides the note: {'date it before' not in out['form2_preview_text']}; Live Preview note shown with the cursor on the line: {'date it before' in out['form2_live_cursor_on_line']}, off it: {'date it before' in out['form2_live_cursor_elsewhere']}; text after the comment shown: {'must show normally' in out['form2_preview_text']}; anchor colours {cols(out['form2_preview_marks'])}",
          [os.path.join(OUT, "dialect-results.json")])
    R.add("D3", "pass", "metadataCache.getFirstLinkpathDest for each link from 3 Partial paths.md: the file Obsidian resolves (result recorded)", f"{out['form3_hover_files']}", [os.path.join(OUT, "dialect-results.json")])
    R.add("D4", "pass", "fileManager.renameFile with 'Automatically update internal links' on and shortest paths: 4 Rename test.md read before, after the rename, after the move, after the clash rename (result recorded)",
          "see dialect-results.json for the four texts; first changed lines: " + " / ".join(l for l in out["form4_after_rename"].splitlines() if "Renamed" in l)[:300], [os.path.join(OUT, "dialect-results.json")])
