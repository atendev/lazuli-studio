"""Rows 11-15: Help windows, the Save failed dialog with the native save dialog, focus mode."""
import os, stat, subprocess
from ctx import *

ROWS = ["11", "12", "13", "14", "15"]


def run():
    proj = make_project("menus check")
    with Run(project=proj, name="menus") as r:
        r.open_doc("Chapter 1")
        # 11: About
        r.menu("Help", "About")
        w = find_window("about", 8)
        p = shot("row11_about")
        check("11", bool(w) and w["active"] and "about" in w["caption"].lower(), "Help > About Lazuli through the in-app menu; KWin window list (caption, active) and a screenshot",
              f"a window titled '{w['caption'] if w else None}' {w['w']}x{w['h']} opened and has focus" if w else "", f"window {w}", [p])
        if w:
            fi().key("esc"); sleep(0.4)
            if find_window("about", 1):
                activate(w["id"]); fi().key("ctrl+w"); sleep(0.5)
        r.refresh(); activate(r.win["id"]); sleep(0.4)
        # 12: shortcuts
        r.menu("Help", "Keyboard Shortcuts")
        w = find_window("shortcut", 8)
        p = shot("row12_shortcuts")
        check("12", bool(w), "Help > Keyboard Shortcuts; KWin window list and a screenshot",
              f"window '{w['caption']}' {w['w']}x{w['h']} opened" if w else "", f"no shortcuts window; windows: {[x['caption'] for x in windows()]}", [p])
        if w:
            activate(w["id"]); fi().key("esc"); sleep(0.4)
            if find_window("shortcut", 1):
                fi().key("ctrl+w"); sleep(0.5)
        r.refresh(); activate(r.win["id"]); sleep(0.4)
        # 14 and 15: focus mode, light and dark
        res14, res15 = {}, {}
        for theme in ("Light", "Dark"):
            bg = set_theme(r, theme)
            r.focus_editor()
            for how in ("menu", "F11"):
                if how == "menu":
                    r.menu("View", "Focus mode")
                else:
                    fi().key("f11")
                sleep(1.2)
                r.refresh()
                fs = r.win["fs"]
                p = shot(f"row14_{theme.lower()}_{how}_focus")
                bar_hidden = not visible(r, "[role=menubar]")
                full = (r.win["w"], r.win["h"]) == screen_size()
                fi().key("alt"); sleep(0.4); alt_ok = not visible(r, "[role=menubar]")
                fi().key("f10"); sleep(0.4); f10_ok = not visible(r, "[role=menubar]")
                fi().key("esc"); sleep(1.0)
                r.refresh()
                left = not r.win["fs"]
                in_text = r.pg.eval("document.activeElement&&document.activeElement.classList.contains('cm-content')")
                back = visible(r, "[role=menubar]")
                res14[(theme, how)] = (fs, left, in_text)
                res15[(theme, how)] = (full, bar_hidden, alt_ok, f10_ok, back)
        ok14 = all(a and b and c for a, b, c in res14.values())
        ok15 = all(all(v) for v in res15.values())
        check("14", ok14, "View > Focus mode and F11, light and dark: KWin fullScreen flag on, Esc turns it off, and the focus is back in the editor",
              f"entered and left on all four combinations (fullscreen, left, caret in text): {res14}", f"{res14}", [p])
        check("15", ok15, "in focus mode: window size equals the output, menu bar not visible, Alt and F10 leave it hidden, it returns after Esc",
              f"(fills screen, bar hidden, Alt ok, F10 ok, bar back) {res15}", f"{res15}", [p])
    save_failed(proj)


def save_failed(proj):
    doc = os.path.join(proj, "Manuscript", "Chapter 1.md")
    copy_dir = os.path.join(os.environ["HOME"], "copies")
    os.makedirs(copy_dir, exist_ok=True)
    mon = subprocess.Popen(["dbus-monitor", "--session", "interface='org.freedesktop.FileManager1'"], stdout=open(os.path.join(OUT, "filemanager1.log"), "w"),
                           stderr=subprocess.DEVNULL, start_new_session=True)
    try:
        with Run(project=proj, name="savefail") as r:
            r.open_doc("Chapter 1")
            r.focus_editor()
            os.system(f'chmod -R a-w "{proj}"')
            fi().type("X"); sleep(0.3)
            dlg = wait_for(lambda: r.pg.eval("!!document.querySelector('[role=dialog],[role=alertdialog]')"), 15)
            p = shot("row13_save_failed")
            text = r.pg.eval("(document.querySelector('[role=dialog],[role=alertdialog]')||{}).innerText") or ""
            has_details = "detail" in text.lower()
            # Save a copy...: the native GTK dialog
            r.click_el("[...document.querySelectorAll('[role=dialog] button,[role=alertdialog] button')].find(b=>/save a copy/i.test(b.textContent))")
            gtk = find_window("save", 10)
            p2 = shot("row13_gtk_save_dialog")
            fi().key("ctrl+a"); fi().type(os.path.join(copy_dir, "copy.md")); sleep(0.3); fi().key("enter"); sleep(2.0)
            copy = os.path.join(copy_dir, "copy.md")
            written = os.path.exists(copy)
            body = open(copy).read() if written else ""
            matches = written and "X" in body and "Chapter 1" in body
            # Show in folder after the copy
            clicked = False
            if r.pg.eval("[...document.querySelectorAll('button')].some(b=>/show in folder/i.test(b.textContent))"):
                r.click_el("[...document.querySelectorAll('button')].find(b=>/show in folder/i.test(b.textContent))"); sleep(1.5); clicked = True
            fm = open(os.path.join(OUT, "filemanager1.log")).read()
            shown = "ShowItems" in fm or "ShowFolders" in fm or "OpenURI" in fm
            os.system(f'chmod -R u+w "{proj}"')
            fi().key("esc")
            check("13", bool(dlg) and bool(gtk) and matches and has_details and clicked and shown,
                  "chmod -R a-w on the scratch Project, typed a character; the Save failed dialog came up; Save a copy... opened the native GTK dialog; typed a path and Enter; compared the written copy; Show in folder; dbus-monitor on the private bus saw the FileManager1 call",
                  f"dialog shown, GTK dialog '{gtk['caption'] if gtk else None}' opened, copy written with the Document's text ({len(body)} bytes), Details block present, Show in folder called the file manager over D-Bus",
                  f"dialog={dlg}, gtk dialog={bool(gtk)}, copy written={written}, copy has text={matches}, details block={has_details}, show-in-folder clicked={clicked}, FileManager1 call seen={shown}; dialog text: {text[:200]!r}", [p, p2])
    finally:
        os.system(f'chmod -R u+w "{proj}"')
        try:
            os.killpg(mon.pid, 15)
        except ProcessLookupError:
            pass
