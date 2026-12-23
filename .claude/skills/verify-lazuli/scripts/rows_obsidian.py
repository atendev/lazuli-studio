"""Rows 22-26: the Obsidian round trip on a copy of a scratch Project, with Obsidian 1.x in a private profile driven over its debug port."""
import filecmp, json, shutil, subprocess, urllib.request
from ctx import *

ROWS = ["22", "23", "24", "25", "26"]
PORT = free_port()


class CDP:
    def __init__(self):
        tabs = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json", timeout=5).read())
        tab = next(t for t in tabs if t.get("type") == "page")
        self.ws = WS("127.0.0.1", PORT, tab["webSocketDebuggerUrl"].split(str(PORT), 1)[1])
        self.n = 0

    def eval(self, expr):
        self.n += 1
        self.ws.send(json.dumps({"id": self.n, "method": "Runtime.evaluate", "params": {"expression": expr, "returnByValue": True, "awaitPromise": True}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("id") == self.n:
                res = m["result"]
                if "exceptionDetails" in res:
                    raise RuntimeError(json.dumps(res["exceptionDetails"])[:300])
                return res["result"].get("value")


def tree_files(root):
    out = {}
    for d, _, fs in os.walk(root):
        for f in fs:
            p = os.path.join(d, f)
            out[os.path.relpath(p, root)] = open(p, "rb").read()
    return out


def diff_set(a, b):
    ka, kb = tree_files(a), tree_files(b)
    return {k for k in set(ka) | set(kb) if ka.get(k) != kb.get(k)}


def run():
    obsidian = shutil.which("obsidian")
    proj = make_project("rt vault")
    ms = os.path.join(proj, "Manuscript")
    docs = {"A body": "# A body\n\nFirst line.\nSecond line to edit.\nThird line.\n",
            "B props": "---\nstatus: draft\ncustom_key: keep me\n---\n\n# B props\n\nBody of B.\n",
            "C rename": "# C rename\n\nBody of C.\n", "D untouched": "# D\n\nUntouched.\n", "E untouched": "# E\n\n![[D untouched]]\n"}
    for n, t in docs.items():
        open(os.path.join(ms, n + ".md"), "w").write(t)
    before = os.path.join(WORK, "rt-before"); work = os.path.join(WORK, "rt-work")
    for p in (before, work):
        shutil.rmtree(p, ignore_errors=True)
    # let Lazuli index the Project once so .lazuli/index.json exists, as in a Project that has been used
    with Run(project=proj, name="rt-prep") as r:
        sleep(2.5)
    shutil.copytree(proj, before); shutil.copytree(proj, work)
    if not obsidian:
        R.add("22", "blocked", "obsidian not installed", "")
        return
    cfg = os.path.join(os.environ["XDG_CONFIG_HOME"], "obsidian")
    os.makedirs(cfg, exist_ok=True)
    json.dump({"vaults": {"0123456789abcdef": {"path": work, "ts": 1, "open": True}}}, open(os.path.join(cfg, "obsidian.json"), "w"))
    log = open(os.path.join(OUT, "obsidian.log"), "wb")
    ob = subprocess.Popen([obsidian, f"--remote-debugging-port={PORT}", "--no-sandbox", "--ozone-platform=x11"], stdout=log, stderr=log, start_new_session=True)
    try:
        cdp = None
        for _ in range(40):
            try:
                cdp = CDP(); break
            except Exception:
                sleep(1)
        if cdp is None:
            R.add("22", "blocked", "Obsidian started with --remote-debugging-port in a private profile", "the debug port never answered; see obsidian.log")
            return
        ready = wait_for(lambda: cdp.eval("!!(window.app && app.vault && app.vault.getMarkdownFiles().length>0)"), 30)
        version = cdp.eval("(window.electron&&1)||navigator.userAgent.match(/obsidian\\/([\\d.]+)/i)?.[1]")
        shot("row22_obsidian_open")
        lazuli_before = tree_files(os.path.join(work, ".lazuli"))
        # edit one body, change one property (Obsidian's own frontmatter writer, the one behind the Properties panel)
        cdp.eval("""(async()=>{const a=app.vault.getAbstractFileByPath('Manuscript/A body.md');await app.vault.process(a,d=>d.replace('Second line to edit.','Second line EDITED in Obsidian.'));
          const b=app.vault.getAbstractFileByPath('Manuscript/B props.md');await app.fileManager.processFrontMatter(b,fm=>{fm.status='final'});return 1})()""")
        sleep(2.0)
        shot("row22_obsidian_edited")
        lazuli_after_obsidian = tree_files(os.path.join(work, ".lazuli"))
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
    obs_changed = diff_set(before, work)
    # Lazuli: rename a third Document and edit its body
    with Run(project=work, name="rt-lazuli") as r:
        sleep(1.5)
        r.click_el(r.treeitem("C rename")); sleep(0.5)
        r.pg.eval("document.querySelector('[role=tree]').focus()"); sleep(0.2)
        fi().key("f2"); sleep(0.6); fi().key("ctrl+a"); fi().type("C renamed"); fi().key("enter"); sleep(1.2)
        r.open_doc("C renamed"); r.focus_editor(); fi().type(" Edited in Lazuli."); sleep(2.5)
        shot("row22_lazuli_edited")
        r.menu("File", "Quit")
        wait_for(lambda: not r.app.alive(), 8)
    changed = diff_set(before, work)
    allowed = {"Manuscript/A body.md", "Manuscript/B props.md", "Manuscript/C rename.md", "Manuscript/C renamed.md"}
    extra = {c for c in changed if c not in allowed and not c.startswith(".obsidian/") and c not in (".lazuli/binder.json", ".lazuli/index.json")}
    check("22", ready and not extra and {"Manuscript/A body.md", "Manuscript/B props.md"} <= changed and any("C rename" in c for c in changed),
          f"Obsidian {version or ''} in a private profile on a copy of a scratch Project (vault opened through obsidian.json, driven over --remote-debugging-port), then Lazuli renamed and edited a third Document; compared the folder with the copy made before ({sorted(changed)})",
          f"differences are only the three Documents, Lazuli's own .lazuli files and Obsidian's .obsidian folder: {sorted(changed)}", f"unexpected differences: {sorted(extra)} (all: {sorted(changed)}); obsidian ready={ready}")
    a_new = open(os.path.join(work, "Manuscript", "A body.md")).read().splitlines(); a_old = docs["A body"].splitlines()
    b_new = open(os.path.join(work, "Manuscript", "B props.md")).read().splitlines(); b_old = docs["B props"].splitlines()
    a_diff = [(x, y) for x, y in zip(a_old, a_new) if x != y]
    b_diff = [(x, y) for x, y in zip(b_old, b_new) if x != y]
    check("23", len(a_old) == len(a_new) and len(a_diff) == 1 and a_diff[0][1] == "Second line EDITED in Obsidian." and len(b_old) == len(b_new) and b_diff == [("status: draft", "status: final")] and "custom_key: keep me" in b_new,
          "line-by-line comparison of the two Documents Obsidian touched against the copy",
          f"body edit changed only line {a_diff}; property edit changed only {b_diff}, the unknown key survived", f"A diff {a_diff} (lines {len(a_old)}->{len(a_new)}); B diff {b_diff}; B now {b_new}")
    check("24", lazuli_before == lazuli_after_obsidian, "byte comparison of every file in .lazuli/ before Obsidian opened the vault and after Obsidian's edits",
          "Obsidian changed nothing in .lazuli/", f"files changed in .lazuli by Obsidian: {[k for k in lazuli_after_obsidian if lazuli_after_obsidian[k] != lazuli_before.get(k)]}")
    same = [n for n in ("D untouched.md", "E untouched.md") if filecmp.cmp(os.path.join(before, "Manuscript", n), os.path.join(work, "Manuscript", n), shallow=False)]
    check("25", len(same) == 2, "filecmp (byte for byte) of every untouched Document", f"{same} are byte-identical", f"only {same} identical")
    with Run(project=work, name="rt-reopen") as r:
        sleep(1.5)
        labels = r.pg.eval("[...document.querySelectorAll('[role=treeitem]')].map(e=>e.getAttribute('aria-label'))")
        err = r.pg.eval("!!document.querySelector('[role=dialog],[role=alertdialog]')")
        r.open_doc("C renamed"); ctext = r.editor_text()
        p = shot("row26_reopened")
    need = ["A body", "B props", "C renamed", "D untouched", "E untouched"]
    check("26", all(n in labels for n in need) and "C rename" not in labels and not err and "Edited in Lazuli" in ctext,
          "reopened the work copy in Lazuli; read the Binder rows, looked for an error dialog, opened the renamed Document",
          f"Binder shows {need}, no error dialog, the renamed Document holds the Lazuli edit", f"binder {labels}, dialog={err}, text {ctext[:60]!r}", [p])
