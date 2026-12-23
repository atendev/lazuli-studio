"""Shared fixtures for the row groups: the app under test, scratch Projects, and common UI moves."""
import os, shutil, subprocess, sys
from vlib import *

REPO = os.environ.get("VERIFY_REPO") or subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True,
                                                       cwd=os.path.dirname(os.path.abspath(__file__))).stdout.strip()
BINARY = os.environ["VERIFY_BINARY"]            # AppImage (or raw binary) under test
RAW_BINARY = os.environ.get("VERIFY_RAW_BINARY")  # usr/bin/lazuli-desktop out of the same AppImage, for the "raw binary" rows
RELEASE_DIR = os.environ.get("VERIFY_RELEASE_DIR")
WORK = os.path.join(VD, "work")
os.makedirs(WORK, exist_ok=True)
_fi = [None]


def fi():
    if _fi[0] is None:
        _fi[0] = FakeInput()
    return _fi[0]


BINDER = '{\n  "manuscript": [],\n  "research": [],\n  "trash": [],\n  "missing": []\n}\n'


def make_project(name="Release check", chapter_words=0, src=None):
    """A scratch Project folder. src copies a fixture; otherwise a minimal one with Manuscript/ and Research/."""
    root = os.path.join(WORK, name.replace(" ", "_"))
    shutil.rmtree(root, ignore_errors=True)
    if src:
        shutil.copytree(src, root)
    else:
        os.makedirs(os.path.join(root, ".lazuli"))
        with open(os.path.join(root, ".lazuli", "project.json"), "w") as f:
            f.write('{\n  "format": 1,\n  "labels": [],\n  "statuses": []\n}\n')
        with open(os.path.join(root, ".lazuli", "binder.json"), "w") as f:
            f.write(BINDER)
        os.makedirs(os.path.join(root, "Manuscript"))
        os.makedirs(os.path.join(root, "Research"))
        with open(os.path.join(root, "Manuscript", "Chapter 1.md"), "w") as f:
            f.write("# Chapter 1\n\nFirst line of the chapter.\n")
        with open(os.path.join(root, "Manuscript", "Chapter 2.md"), "w") as f:
            f.write("# Chapter 2\n\nSecond chapter.\n")
        with open(os.path.join(root, "Research", "Notes.md"), "w") as f:
            f.write("# Notes\n\nA note.\n")
    if chapter_words:
        subprocess.run(["bun", "run", os.path.join(REPO, "scripts/make-chapter.ts"), os.path.join(root, "Manuscript", "Chapter 10k.md"),
                        str(chapter_words)], check=True, capture_output=True, cwd=REPO)
    return root


class Run:
    """One launched app plus the handles every row needs."""

    def __init__(self, project=None, binary=None, env=None, args=None, name="lazuli", data=None, prefix=None):
        self.app = App(binary or BINARY, project=project, env=env, args=args, name=name, prefix=prefix,
                       data=data or os.path.join(WORK, "data-" + name))
        self.win = None

    def __enter__(self):
        self.app.start()
        sleep(1.5)
        self.refresh()
        return self

    def __exit__(self, *a):
        self.app.stop()

    @property
    def pg(self):
        """The newest webview (the Project window once one is open)."""
        return self.app.page()

    def refresh(self, match="lazuli"):
        self.win = find_window(match)
        return self.win

    def xy(self, js_el):
        """Screen coordinates of the centre of the element returned by the JS expression."""
        r = self.pg.eval(f"(()=>{{const e={js_el};if(!e)return null;const r=e.getBoundingClientRect();const x0=Math.max(r.x,0),y0=Math.max(r.y,0),x1=Math.min(r.right,innerWidth),y1=Math.min(r.bottom,innerHeight);return [(x0+x1)/2,(y0+y1)/2]}})()")
        if r is None:
            raise RuntimeError("element not found: " + js_el)
        self.refresh()
        return self.win["cx"] + r[0], self.win["cy"] + r[1]

    def click_el(self, js_el, **kw):
        x, y = self.xy(js_el)
        fi().click(x, y, **kw)

    def sel(self, css, index=0):
        return f"document.querySelectorAll({json.dumps(css)})[{index}]"

    def treeitem(self, label):
        return f"[...document.querySelectorAll('[role=treeitem]')].find(e=>e.getAttribute('aria-label')===({json.dumps(label)}))"

    def button(self, label):
        return (f"[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==={json.dumps(label)}||b.textContent.trim()==={json.dumps(label)})")

    def open_doc(self, label):
        self.click_el(self.treeitem(label), count=2)
        wait_for(lambda: self.pg.eval("!!document.querySelector('.cm-content')"), 10)
        sleep(0.8)

    def focus_editor(self, end=True):
        self.click_el("document.querySelector('.cm-content')")
        sleep(0.3)
        if end:
            fi().key("ctrl+end")
        sleep(0.2)

    def editor_text(self):
        return self.pg.eval("document.querySelector('.cm-content').innerText")

    def menu(self, top, item=None):
        """Click a top-level in-app menu, then (optionally) one of its items by visible text."""
        self.click_el(f"[...document.querySelectorAll('[role=menubar] button[role=menuitem]')].find(b=>b.textContent.trim()==={json.dumps(top)})")
        sleep(0.5)
        if item:
            self.click_el(f"[...document.querySelectorAll('[role=menu] [role=menuitem], [role=menuitem]')].find(b=>b.textContent.trim().toLowerCase().startsWith({json.dumps(item.lower())}))")
            sleep(0.6)

    def menu_items(self):
        return self.pg.eval("[...document.querySelectorAll('[role=menu] [role=menuitem]')].map(e=>e.textContent.trim())")


def set_theme(run, name):
    """View > Theme > Light or Dark through the in-app menu. Returns the page's resulting background colour."""
    run.menu("View", "Theme")
    sleep(0.4)
    run.click_el(f"[...document.querySelectorAll('[role^=menuitem]')].filter(e=>e.offsetParent).find(e=>e.textContent.trim().toLowerCase().startsWith({json.dumps(name.lower())}))")
    sleep(0.8)
    return run.pg.eval("getComputedStyle(document.body).backgroundColor")


def visible(run, css):
    return run.pg.eval(f"(()=>{{const e=document.querySelector({json.dumps(css)});if(!e)return false;const r=e.getBoundingClientRect();return r.height>0&&r.bottom>0&&getComputedStyle(e).visibility!=='hidden'&&e.offsetParent!==null}})()")


def screen_size():
    return int(os.environ.get("VD_W", 1600)), int(os.environ.get("VD_H", 1000))
