"""Rows 30-34: Binder drag and drop, keyboard moves, Trash keys, Empty Trash toast, the Find card."""
import json, os, shutil, subprocess
from ctx import *

ROWS = ["30", "31", "32", "33", "34"]
ORDER_JS = "[...document.querySelectorAll('[role=treeitem]')].map(e=>e.getAttribute('aria-label'))"
DRAG_DEBUG_JS = """(()=>{const out=[];for(const e of document.querySelectorAll('[class*=drop],[class*=drag],[class*=ghost]')){const r=e.getBoundingClientRect();if(r.width>0)out.push([e.className.toString().slice(0,40),Math.round(r.y),Math.round(r.height),getComputedStyle(e).opacity])}return out})()"""


def place(r, label):
    """The row's position among the rows of its level, so an open Folder next to it does not count."""
    return r.pg.eval("""(()=>{const all=[...document.querySelectorAll('[role=treeitem]')];const me=all.find(e=>e.getAttribute('aria-label')===%s);
      return all.filter(e=>e.getAttribute('aria-level')===me.getAttribute('aria-level')).indexOf(me)})()""" % json.dumps(label))


def row_xy(r, label):
    return r.xy(r.treeitem(label))


def toast(r):
    """Text of the toast that holds an Undo button, or any status/alert text."""
    return r.pg.eval("""(()=>{const u=[...document.querySelectorAll('button')].find(b=>/^undo$/i.test(b.textContent.trim()));
      if(u){let p=u.parentElement;while(p&&p.innerText.trim()===u.innerText.trim())p=p.parentElement;return p?p.innerText.replace(/\\s+/g,' '):u.innerText}
      return [...document.querySelectorAll('[role=status],[role=alert],[class*=toast],[class*=Toast]')].map(e=>e.innerText).join(' | ')})()""") or ""


def select_row(r, label):
    """Click a row. A click on a Document hands focus to the editor (open ticket 141), so press Shift+Tab, the way a person
    would, until the Binder tree has the focus again. Returns the number of Shift+Tab presses it took (0 for a Folder)."""
    r.click_el(r.treeitem(label)); sleep(0.5)
    on_tree = "document.activeElement.getAttribute('role')==='tree'"
    presses = 0
    while not r.pg.eval(on_tree) and presses < 10:
        fi().key("shift+tab"); sleep(0.3); presses += 1
    return presses


def human_drag(x0, y0, x1, y1):
    fi().drag(x0, y0, x1, y1, steps=30, hold=0.3)


def run():
    proj = make_project("binder check")
    ms = os.path.join(proj, "Manuscript")
    for name in ("Chapter 3", "Epilogue"):
        open(os.path.join(ms, name + ".md"), "w").write(f"# {name}\n\nText of {name}.\n")
    for part in ("Part 2", "Part 3"):
        os.makedirs(os.path.join(ms, part), exist_ok=True)
        open(os.path.join(ms, part, "Scene.md"), "w").write("# Scene\n\nA scene.\n")
    long_proj = make_project("find check", chapter_words=10000)
    with Run(project=proj, name="binder") as r:
        sleep(1.0)
        # ---- 30a: reorder with the drop line; the dragged row dims
        x, y = row_xy(r, "Chapter 1")
        tx, ty = row_xy(r, "Chapter 3")
        fi().move(x, y); sleep(0.2); fi().button("left", 1); sleep(0.3)
        for i in range(1, 31):
            fi().move(x + (tx - x) * i / 30, y + (ty + 9 - y) * i / 30); sleep(0.04)
        sleep(0.5)
        dbg = r.pg.eval(DRAG_DEBUG_JS)
        dim = r.pg.eval("(()=>{const e=[...document.querySelectorAll('[role=treeitem]')].find(e=>e.getAttribute('aria-label')==='Chapter 1');return +getComputedStyle(e).opacity})()")
        fi().button("left", 0); sleep(1.0)
        pd = shot("row30_after_reorder")
        order = r.pg.eval(ORDER_JS)
        i1, i2, i3 = order.index("Chapter 1"), order.index("Chapter 2"), order.index("Chapter 3")
        moved = i2 < i3 < i1
        # ---- 30b: onto a Folder
        x, y = row_xy(r, "Epilogue"); fx, fy = row_xy(r, "Part 2")
        human_drag(x, y, fx, fy); sleep(1.0)
        in_folder = os.path.exists(os.path.join(proj, "Manuscript", "Part 2", "Epilogue.md")) and not os.path.exists(os.path.join(proj, "Manuscript", "Epilogue.md"))
        # ---- 30c: onto the Trash, then Undo
        x, y = row_xy(r, "Chapter 2"); tx, ty = row_xy(r, "Trash")
        human_drag(x, y, tx, ty); sleep(0.8)
        t_msg = toast(r); pt = shot("row30_trash_toast")
        trashed = not os.path.exists(os.path.join(proj, "Manuscript", "Chapter 2.md"))
        if r.pg.eval("[...document.querySelectorAll('button')].some(b=>/^undo$/i.test(b.textContent.trim()))"):
            r.click_el("[...document.querySelectorAll('button')].find(b=>/^undo$/i.test(b.textContent.trim()))"); sleep(1.0)
        undone = os.path.exists(os.path.join(proj, "Manuscript", "Chapter 2.md"))
        # ---- 30d: a quick drop
        x, y = row_xy(r, "Chapter 3"); fx, fy = row_xy(r, "Part 3")
        human_drag(x, y, fx, fy); sleep(1.0)
        quick_once = os.path.exists(os.path.join(proj, "Manuscript", "Part 3", "Chapter 3.md")) and not os.path.exists(os.path.join(proj, "Manuscript", "Chapter 3.md")) \
            and len([n for n in r.pg.eval(ORDER_JS) if n == "Chapter 3"]) <= 1
        has_line = any(abs(h) > 0 and ("drop" in c) for c, y_, h, o in dbg)
        check("30", moved and in_folder and trashed and "undo" in t_msg.lower() and undone and quick_once and dim < 1 and has_line,
              "real pointer drags: Chapter 1 down below Chapter 3, Epilogue onto Part 2, Chapter 2 onto the Trash (Undo toast, then Undo), a second drag (Chapter 3 onto Part 3) right after; DOM during the first drag for the drop line and the dragged row's opacity; the files on disk after each drop",
              f"reorder ok, folder drop ok, Trash drop showed {t_msg!r} and Undo restored it, quick drop moved once; drop line elements {dbg[:3]}, dragged row opacity {dim}",
              f"reorder={moved} (order {order[:12]}), folder drop={in_folder}, trash drop={trashed}, toast={t_msg!r}, undone={undone}, quick drop once={quick_once}, drop line={has_line} {dbg[:4]}, dragged opacity {dim}", [pd, pt])
        # ---- 31: Alt+Down and Alt+Up, on a Document row and on a Folder row
        res31 = {}
        for label in ("Chapter 1", "Part 2"):
            stolen = select_row(r, label)
            a = place(r, label)
            fi().key("alt+down"); sleep(0.7); b2 = place(r, label)
            fi().key("alt+up"); sleep(0.7); c = place(r, label)
            res31[label] = (a, b2, c, f"Shift+Tab pressed {stolen}x to get the Binder focus back (ticket 141)" if stolen else "focus stayed in the Binder")
        ok31 = all(v[1] == v[0] + 1 and v[2] == v[0] for v in res31.values())
        check("31", ok31, "selected a Document row and a Folder row, Alt+Down then Alt+Up, read each row's place among the rows of its level; a click on a Document hands focus to the editor (open ticket 141), so Shift+Tab was pressed until the Binder tree had focus again",
              f"both rows moved one place each way: {res31}", f"(index, after Alt+Down, after Alt+Up, focus note) per row: {res31}", [shot("row31_alt_move")])
        # ---- 32: Delete / Backspace / Delete on a Trash row
        trash_dir = os.path.join(proj, "Trash")
        listing = lambda: os.listdir(trash_dir) if os.path.exists(trash_dir) else []
        select_row(r, "Chapter 1")
        fi().key("delete"); sleep(0.8)
        m1 = toast(r)
        in_trash = any("Chapter 1" in n for n in listing())
        select_row(r, "Chapter 1")
        fi().key("backspace"); sleep(1.0)
        back = os.path.exists(os.path.join(proj, "Manuscript", "Chapter 1.md"))
        select_row(r, "Epilogue"); fi().key("delete"); sleep(0.8)
        select_row(r, "Epilogue"); fi().key("delete"); sleep(0.8)
        btns = r.pg.eval("[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>b.textContent.trim()||b.getAttribute('aria-label')).slice(-6)")
        dlg = r.pg.eval("""(()=>{const c=[...document.querySelectorAll('button')].find(b=>/cancel/i.test(b.textContent));if(!c)return null;let p=c.parentElement;while(p&&p.querySelectorAll('button').length<2)p=p.parentElement;
          return {text:p.innerText.slice(0,160),focus:document.activeElement.textContent.trim()}})()""") or {"text": "none found; visible buttons %s" % btns, "focus": ""}
        pd2 = shot("row32_confirm")
        if dlg["focus"]:
          r.click_el("""(()=>{const c=[...document.querySelectorAll('button')].find(b=>/cancel/i.test(b.textContent));let p=c.parentElement;while(p&&p.querySelectorAll('button').length<2)p=p.parentElement;return [...p.querySelectorAll('button')].find(b=>b!==c)})()"""); sleep(1.0)
        gone = not any("Epilogue" in n for n in listing())
        others = os.path.exists(os.path.join(ms, "Part 3", "Scene.md")) and os.path.exists(os.path.join(ms, "Chapter 1.md"))
        check("32", "undo" in m1.lower() and in_trash and back and bool(dlg) and dlg["focus"].lower() == "cancel" and gone and others,
              "Delete on a Document (toast with Undo, file moved to Trash), Backspace on its Trash row (back in Manuscript), then Delete on another Document and Delete again on its Trash row (confirm dialog, focus read from the page), confirmed; checked the disk",
              f"Delete toast {m1!r}; Backspace restored the Document; the confirm dialog opened with focus on {dlg['focus'] if dlg else None!r}; only that item was removed",
              f"toast {m1!r}, in trash {in_trash}, restored {back}, confirm {dlg}, removed {gone}, others intact {others}", [pd2])
        # ---- 33: Empty Trash on an empty Trash
        r.click_el("[...document.querySelectorAll('[role=menubar] button[role=menuitem]')].find(b=>b.textContent.trim()==='File')"); sleep(0.5)
        items33 = r.pg.eval("[...document.querySelectorAll('[role^=menuitem]')].filter(e=>e.offsetParent).map(e=>e.textContent.trim())")
        if r.pg.eval("![...document.querySelectorAll('[role=menuitem]')].some(e=>/empty.*trash/i.test(e.textContent))"):
            fi().key("esc"); sleep(0.3)
            tx, ty = row_xy(r, "Trash"); fi().click(tx, ty, which="right"); sleep(0.6)
            via_ctx = r.pg.eval("[...document.querySelectorAll('[role=menuitem]')].some(e=>/empty.*trash/i.test(e.textContent))")
            toast_ctx = None
            if via_ctx:
                r.click_el("[...document.querySelectorAll('[role=menuitem]')].find(e=>/empty.*trash/i.test(e.textContent))"); sleep(1.0)
                toast_ctx = r.pg.eval("document.body.innerText.match(/[^\\n]*already empty[^\\n]*/i)||['']")[0]
            route = ("does offer it; choosing it on the empty Trash showed %r, so the 'already empty' toast did not appear by that route either (or was gone before it was read; not explained)" % toast_ctx
                     if via_ctx and not toast_ctx else "does offer it and shows %r" % toast_ctx) if via_ctx else "does not offer it either"
            check("33", False, "File menu opened and searched for an Empty Trash item; then the Trash row's context menu as the other route",
                  "", f"the in-app File menu has no Empty Trash item (items: {items33}). The Trash row's context menu {route}", [shot("row33_file_menu")])
        else:
            r.click_el("[...document.querySelectorAll('[role=menuitem]')].find(e=>/empty.*trash/i.test(e.textContent))"); sleep(0.8)
            m3 = r.pg.eval("document.body.innerText.match(/[^\\n]*already empty[^\\n]*/i)||['']")[0]
            check("33", "already empty" in m3.lower(), "File > Empty Trash on an empty Trash; read the toast",
                  f"toast says {m3!r}", f"toast was {m3!r}", [shot("row33_empty_trash")])
    # ---- 34: the Find card
    with Run(project=long_proj, name="find") as r:
        r.open_doc("Chapter 10k")
        r.focus_editor(end=False); fi().key("ctrl+home"); sleep(0.3)
        fi().key("ctrl+f"); sleep(0.6)
        r.click_el("[...document.querySelectorAll('input')].find(i=>/^find$/i.test(i.getAttribute('aria-label')||i.placeholder))"); sleep(0.2)
        fi().type("Opening"); sleep(0.6); fi().key("enter"); sleep(0.6)
        card = r.pg.eval("(()=>{const i=[...document.querySelectorAll('input')].find(i=>/^find$/i.test(i.getAttribute('aria-label')||i.placeholder));let c=i;while(c&&c.getBoundingClientRect().height<30)c=c.parentElement;const b=c.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,text:c.innerText.slice(0,80)}})()")
        mt = r.pg.eval("""(()=>{const t=document.querySelector('.cm-content');const w=document.createTreeWalker(t,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const i=n.data.indexOf('Opening');if(i>=0){const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+7);const b=r.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}}}return null})()""")
        marks = r.pg.eval("[...document.querySelectorAll('[class*=search],[class*=match],[class*=Match]')].filter(e=>e.offsetParent).map(e=>[e.className.toString().slice(0,40),getComputedStyle(e).backgroundColor])")
        overlap = mt and not (mt["y"] + mt["h"] <= card["y"] or mt["y"] >= card["y"] + card["h"] or mt["x"] + mt["w"] <= card["x"] or mt["x"] >= card["x"] + card["w"])
        p = shot("row34_find_card")
        has_count = any(ch.isdigit() for ch in card["text"])
        filled = any(bg not in ("rgba(0, 0, 0, 0)", "transparent") for _, bg in marks)
        check("34", bool(mt) and has_count and filled and not overlap,
              "Ctrl+F in the 10k chapter, typed `Opening` (first line), Enter; read the card's text, the match highlights' background colours, and compared the first-line match rectangle with the card rectangle",
              f"card shows {card['text']!r}; match highlight filled {marks[:2]}; the first-line match at y={mt['y']:.0f} is clear of the card (y {card['y']:.0f}-{card['y'] + card['h']:.0f})",
              f"match {mt}, card {card}, highlights {marks[:3]}, overlap={overlap}", [p])
