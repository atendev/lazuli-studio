"""Rows 4-8, 7a, 7b, 10: Mozc through fcitx5 (started by KWin as the session's input method), native Wayland text-input."""
import os, re
from ctx import *

ROWS = ["4", "5", "6", "7", "7a", "7b", "8", "10"]
KANJI = "日本語"
HIRA = "にほんご"
DOC = "# Chapter 1\n\nPlain line.\n\nA **bold** word here.\n\n## Heading\n"

LINE_JS = """
(()=>{const ls=[...document.querySelectorAll('.cm-line')];return ls.map(l=>l.innerText)})()
"""
CARET_AT_END_JS = """
(()=>{const s=getSelection(); if(!s.anchorNode) return null; const line=s.anchorNode.nodeType===1?s.anchorNode.closest('.cm-line'):s.anchorNode.parentElement.closest('.cm-line');
 if(!line) return null; const r=document.createRange(); r.setStart(s.anchorNode,s.anchorOffset); r.setEnd(line,line.childNodes.length); return {rest:r.toString(), line:line.innerText}})()
"""
CARET_RECT_JS = """(()=>{const s=getSelection(); if(!s.rangeCount) return null; const r=s.getRangeAt(0).cloneRange(); r.collapse(true); let b=r.getClientRects()[0]; if(!b){const n=s.anchorNode; const e=n.nodeType===1?n:n.parentElement; b=e.getBoundingClientRect();} return {x:b.x,y:b.y,w:b.width,h:b.height}})()"""


def count(run, s):
    return sum(l.count(s) for l in run.pg.eval(LINE_JS))


def preedit_underlined(run, path, text):
    """True if a continuous dark line sits under the composition text in the screenshot."""
    rect = run.pg.eval(f"""(()=>{{for(const l of document.querySelectorAll('.cm-line')){{const w=document.createTreeWalker(l,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){{const i=n.data.indexOf({json.dumps(text)});if(i>=0){{const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+{len(text)});const b=r.getBoundingClientRect();return {{x:b.x,y:b.y,w:b.width,h:b.height}}}}}}}}return null}})()""")
    if not rect:
        return False, None
    run.refresh()
    x0, y0 = int(run.win["cx"] + rect["x"]), int(run.win["cy"] + rect["y"])
    w, h = max(int(rect["w"]), 1), int(rect["h"]) + 6
    _, _, d = region(path, x0, y0, w, h)
    for j in range(h):
        dark = sum(1 for i in range(w) if (lambda k: d[k] < 110 and d[k + 1] < 110 and d[k + 2] < 140)(j * w * 4 + i * 4))
        if dark >= 0.8 * w:
            return True, rect
    return False, rect


def new_line(run):
    run.focus_editor()
    fi().key("enter")
    sleep(0.3)


def compose(run, name):
    fi().type("nihongo")
    sleep(1.0)
    return shot(name)


def wayland_cursor_rects(logfile):
    """Cursor rectangles the app sent to the compositor for the input method, from WAYLAND_DEBUG=client."""
    out = []
    if not os.path.exists(logfile):
        return out
    for line in open(logfile, errors="replace"):
        m = re.search(r"zwp_text_input_v\d#\d+\.set_cursor_rectangle\((-?\d+), (-?\d+), (-?\d+), (-?\d+)\)", line)
        if m:
            out.append(tuple(int(v) for v in m.groups()))
    return out


def run():
    proj = make_project("ime check")
    open(os.path.join(proj, "Manuscript", "Chapter 1.md"), "w").write(DOC)
    env = {"WAYLAND_DEBUG": "client"}
    with Run(project=proj, name="ime", env=env) as r:
        r.open_doc("Chapter 1")
        # ---- rows 4 to 6 on a new line at the end of the Document
        r.focus_editor()
        fi().key("ctrl+end"); fi().key("enter"); sleep(0.3)
        p4 = compose(r, "row4_preedit")
        hira_span = r.pg.eval(f"""(()=>{{for(const l of document.querySelectorAll('.cm-line')){{const w=document.createTreeWalker(l,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){{const i=n.data.indexOf({json.dumps(HIRA)});if(i>=0){{const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+{len(HIRA)});const b=r.getBoundingClientRect();return {{x:b.x,y:b.y,w:b.width,h:b.height}}}}}}}}return null}})()""")
        txt = count(r, HIRA)
        ul, rect = preedit_underlined(r, p4, HIRA)
        check("4", txt == 1 and ul, "Mozc on (fcitx5 as KWin's input method); typed `nihongo`; read the editor lines and looked for a dark underline under the text in the screenshot",
              f"`{HIRA}` shown inline once ({txt}) and underlined", f"`{HIRA}` count {txt}, underline found {ul}", [p4])
        before = r.app.proc and None
        n_before = len(wayland_cursor_rects(os.path.join(OUT, "ime.log")))
        fi().key("space"); sleep(1.2)
        p5 = shot("row5_after_space")
        span = r.pg.eval(f"""(()=>{{for(const l of document.querySelectorAll('.cm-line')){{const w=document.createTreeWalker(l,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){{const i=n.data.indexOf({json.dumps(KANJI)});if(i>=0){{const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+{len(KANJI)});const b=r.getBoundingClientRect();return {{x:b.x,y:b.y,w:b.width,h:b.height}}}}}}}}return null}})()""")
        rects = wayland_cursor_rects(os.path.join(OUT, "ime.log"))
        ok5 = False
        detail5 = f"no set_cursor_rectangle seen in the Wayland log ({len(rects)}) or no composition text ({span})"
        if rects and span:
            rx, ry, rw, rh = rects[-1]
            end = span["x"] + span["w"]
            ok5 = abs(rx - end) <= 24 and span["y"] - 12 <= ry <= span["y"] + span["h"] + 12
            detail5 = (f"the app told the input method the cursor is at {rects[-1]} (x, y, w, h in window pixels); the composition `{KANJI}` "
                       f"spans x {span['x']:.0f}-{span['x'] + span['w']:.0f} y {span['y']:.0f}-{span['y'] + span['h']:.0f}. The rectangle is {rx - end:+.0f} px from the end of the converted text (limit 24 px, about one character) on the same line. {len(rects) - n_before} new rectangle(s) were sent after Space; the hiragana before it spanned {hira_span['w'] if hira_span else '?'} px, so a rectangle left at the old end would sit {(hira_span['w'] - span['w']) if hira_span else '?'} px further right")
        check("5", ok5, "Space; compared the last cursor rectangle the app sent to the compositor (WAYLAND_DEBUG=client, text-input set_cursor_rectangle) with the end of the converted composition text in the page, same line and within one character (24 px). "
              "The popup itself is drawn by fcitx5/Plasma and does not render in the virtual session, so its placement cannot be pictured here",
              detail5, detail5, [p5])
        fi().key("enter"); sleep(1.0)
        p6 = shot("row6_committed")
        at_end = r.pg.eval(CARET_AT_END_JS)
        lines_after = r.pg.eval(LINE_JS)
        k, h = count(r, KANJI), count(r, HIRA)
        ok6 = k == 1 and h == 0 and at_end and at_end["rest"] == "" and KANJI in at_end["line"] and lines_after[-1].strip() == KANJI
        check("6", ok6, "Enter; counted `日本語` in all lines, checked the caret is at the end of that same line and no new line was added",
              f"`{KANJI}` landed once, caret at its end, no new line (last line {lines_after[-1]!r})", f"kanji count {k}, hiragana left {h}, caret {at_end}, last line {lines_after[-1]!r}", [p6])
        # ---- row 7: inside **bold** and at the end of a heading
        res7 = {}
        for label, target in (("bold", "bold"), ("heading", None)):
            if target:
                b = r.pg.eval(f"""(()=>{{for(const l of document.querySelectorAll('.cm-line')){{const w=document.createTreeWalker(l,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){{const i=n.data.indexOf('bold');if(i>=0){{const rr=document.createRange();rr.setStart(n,i);rr.setEnd(n,i+4);const b=rr.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}}}}}}return null}})()""")
                r.refresh()
                fi().click(r.win["cx"] + b[0], r.win["cy"] + b[1]); sleep(0.4)
                fi().key("right"); fi().key("right"); sleep(0.2)  # inside the word, near its end
            else:
                hx, hy = r.xy("[...document.querySelectorAll('.cm-line')].find(l=>l.innerText.includes('Heading'))")
                fi().click(hx, hy); sleep(0.3); fi().key("end"); sleep(0.2)
            compose(r, f"row7_{label}_preedit")
            fi().key("space"); sleep(0.8); fi().key("enter"); sleep(1.0)
            p = shot(f"row7_{label}_committed")
            lines = r.pg.eval(LINE_JS)
            tgt = [l for l in lines if ("bold" in l and label == "bold") or ("Heading" in l and label == "heading")]
            res7[label] = (tgt[0] if tgt else None, count(r, KANJI))
        want_bold = res7["bold"][0] is not None and res7["bold"][0].count(KANJI) == 1 and "bold" in res7["bold"][0]
        want_head = res7["heading"][0] is not None and res7["heading"][0].strip().endswith(KANJI) and res7["heading"][0].count(KANJI) == 1
        saved = open(os.path.join(proj, "Manuscript", "Chapter 1.md")).read() if wait_for(lambda: KANJI in open(os.path.join(proj, "Manuscript", "Chapter 1.md")).read(), 6) else ""
        check("7", want_bold and want_head, "composed and committed inside `A **bold** word` (caret in the word) and at the end of `## Heading`; read both lines back",
              f"bold line {res7['bold'][0]!r}, heading line {res7['heading'][0]!r}; kanji appears once in each", f"bold={res7['bold']}, heading={res7['heading']}", [shot("row7_final")])
        # ---- row 8: Escape drops the preedit
        r.focus_editor(); fi().key("ctrl+end"); fi().key("enter"); sleep(0.3)
        lines0 = r.pg.eval(LINE_JS)
        compose(r, "row8_preedit"); had = count(r, HIRA)
        fi().key("esc"); sleep(0.8)
        lines1 = r.pg.eval(LINE_JS)
        p8 = shot("row8_after_escape")
        check("8", had == 1 and count(r, HIRA) == 0 and lines1 == lines0, "typed `nihongo` (preedit shown), pressed Escape, compared every line before and after",
              "the preedit disappeared and the lines are exactly as before", f"preedit before={had}, hiragana left={count(r, HIRA)}, lines changed={lines1 != lines0}", [p8])
        # ---- row 7a: Ctrl+Backspace after a commit, plain / bold / heading, then IME off
        res = {}
        for label in ("plain", "bold", "heading"):
            if label == "plain":
                r.focus_editor(); fi().key("ctrl+end"); fi().key("enter")
            elif label == "bold":
                b = r.pg.eval("""(()=>{for(const l of document.querySelectorAll('.cm-line')){const w=document.createTreeWalker(l,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const i=n.data.indexOf('bold');if(i>=0){const rr=document.createRange();rr.setStart(n,i);rr.setEnd(n,i+4);const b=rr.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}}}return null})()""")
                r.refresh(); fi().click(r.win["cx"] + b[0], r.win["cy"] + b[1]); fi().key("right"); fi().key("right")
            else:
                hx, hy = r.xy("[...document.querySelectorAll('.cm-line')].find(l=>l.innerText.includes('Heading'))")
                fi().click(hx, hy); fi().key("end")
            sleep(0.3)
            base = count(r, KANJI)
            fi().type("nihongo"); sleep(0.6); fi().key("space"); sleep(0.6); fi().key("enter"); sleep(0.8)
            afterc = count(r, KANJI)
            fi().keydown("ctrl"); fi().keydown("backspace"); fi().keyup("backspace"); fi().keyup("ctrl"); sleep(1.0)
            reopened = count(r, KANJI)
            p = shot(f"row7a_{label}_ctrl_backspace")
            fi().key("enter"); sleep(1.0)
            final = count(r, KANJI)
            res[label] = (base, afterc, reopened, final)
        ok_a = all(v[1] == v[0] + 1 and v[2] == v[0] + 1 and v[3] == v[0] + 1 for v in res.values())
        # IME off: one two + Ctrl+Backspace deletes only `two`
        fi().key("ctrl+end"); fi().key("enter"); sleep(0.3)
        fi().key("ctrl+space"); sleep(0.6)
        fi().type("one two"); sleep(0.4)
        off_typed = r.pg.eval(LINE_JS)[-1]
        fi().key("ctrl+backspace"); sleep(0.5)
        off_after = r.pg.eval(LINE_JS)[-1]
        fi().key("ctrl+space"); sleep(0.4)
        ok_off = off_typed.strip() == "one two" and off_after.strip() == "one"
        check("7a", ok_a and ok_off, "typed nihongo, Space, Enter, then Ctrl+Backspace, then Enter, in a plain line, inside **bold** and at a heading end, counting `日本語` after each step; then IME off (Ctrl+Space), `one two`, Ctrl+Backspace",
              f"[base, after commit, after Ctrl+Backspace, after Enter] per place: {res}; with the IME off `one two` became {off_after.strip()!r}",
              f"per place [base, commit, ctrl+backspace, enter]: {res}; IME off: typed {off_typed!r} then {off_after!r}", [p])
        r_end = None
    # ---- row 7b: text fields
    ime_fields(proj)
    ime_x11(proj)


FIELD_JS = "(sel)=>{const e=document.querySelector(sel);return e?e.value:null}"


def compose_in_field(run, getval):
    """Rows 7a's first part in a text field: nihongo, Space, Enter, Ctrl+Backspace, Enter. Returns the field value at each step."""
    fi().type("nihongo"); sleep(0.8); fi().key("space"); sleep(0.8)
    before = getval()
    fi().key("enter"); sleep(0.8)
    after = getval()
    fi().keydown("ctrl"); fi().keydown("backspace"); fi().keyup("backspace"); fi().keyup("ctrl"); sleep(1.0)
    reopened = getval()
    fi().key("enter"); sleep(0.8)
    final = getval()
    return before, after, reopened, final


def ime_fields(proj):
    results = {}
    with Run(project=proj, name="ime-fields") as r:
        r.open_doc("Chapter 1")
        # Binder rename: select a row, F2
        r.click_el(r.treeitem("Chapter 2")); sleep(0.4)
        fi().key("f2"); sleep(0.6)
        has = r.pg.eval("document.activeElement&&document.activeElement.tagName")
        fi().key("ctrl+a")
        results["Binder rename"] = (has, *compose_in_field(r, lambda: r.pg.eval("document.activeElement.value")))
        shot("row7b_binder_rename")
        fi().key("esc"); sleep(0.5)
        # Find and Replace: Ctrl+F then the replace field
        r.focus_editor(); fi().key("ctrl+f"); sleep(0.8)
        inputs = r.pg.eval("[...document.querySelectorAll('input')].map(i=>[i.placeholder,i.getAttribute('aria-label'),i.type])")
        results["_find_inputs"] = inputs
        find = "[...document.querySelectorAll('input')].find(i=>i.getAttribute('aria-label')==='Find'||i.placeholder==='Find')"
        r.click_el(find); sleep(0.3)
        results["Find"] = (None, *compose_in_field(r, lambda: r.pg.eval(find + ".value")))
        shot("row7b_find")
        rep = r.pg.eval("[...document.querySelectorAll('input')].findIndex(i=>/replace|with/i.test((i.placeholder||'')+(i.getAttribute('aria-label')||'')))")
        if rep is None or rep < 0:
            fi().key("ctrl+h"); sleep(0.6)
            rep = r.pg.eval("[...document.querySelectorAll('input')].findIndex(i=>/replace|with/i.test((i.placeholder||'')+(i.getAttribute('aria-label')||'')))")
        if rep is not None and rep >= 0 and not r.pg.eval(f"!!document.querySelectorAll('input')[{rep}].offsetParent"):
            r.click_el("[...document.querySelectorAll('button')].find(b=>/replace/i.test((b.getAttribute('aria-label')||'')+b.title+b.textContent)&&b.offsetParent)"); sleep(0.5)
        if rep is not None and rep >= 0:
            r.click_el(f"document.querySelectorAll('input')[{rep}]"); sleep(0.3)
            results["Find and Replace with"] = (rep, *compose_in_field(r, lambda: r.pg.eval(f"document.querySelectorAll('input')[{rep}].value")))
        shot("row7b_replace")
        fi().key("esc"); sleep(0.4)
        # New project name
        r.menu("File", "New project"); sleep(1.0)
        name_sel = "document.querySelector('[role=dialog] input')"
        r.click_el(name_sel); sleep(0.3)
        results["New project name"] = (None, *compose_in_field(r, lambda: r.pg.eval(name_sel + ".value")))
        shot("row7b_new_project")
    good = {k: all(x == KANJI for x in v[1:]) for k, v in results.items() if not k.startswith("_")}
    missing = [k for k in ("Binder rename", "Find", "Find and Replace with", "New project name") if k not in good]
    check("7b", all(good.values()) and not missing, "in each field: Mozc `nihongo`, Space, read the field (before Enter), Enter, Ctrl+Backspace, Enter, reading the field after each step (the first part of 7a through the final Enter)",
          f"each field shows `日本語` exactly once at all four reads (before Enter, after Enter, after Ctrl+Backspace, after the final Enter): {results}", f"fields {results}; missing {missing}")


def ime_x11(proj):
    """Row 10 stand-in: the XIM path (GTK X11 backend) which is what a GNOME or X11 desktop with fcitx5 uses."""
    env = {"GDK_BACKEND": "x11", "XMODIFIERS": "@im=fcitx", "GTK_IM_MODULE": "xim"}
    with Run(project=proj, name="ime-x11", env=env) as r:
        r.open_doc("Chapter 1")
        r.focus_editor(); fi().key("ctrl+end"); fi().key("enter"); sleep(0.3)
        base10 = count(r, KANJI)
        fi().type("nihongo"); sleep(0.8)
        pre = shot("row10_preedit")
        pre_win = [w for w in windows() if w["cls"].lower() == "fcitx"]
        caret = r.pg.eval(CARET_RECT_JS); r.refresh()
        fi().key("space"); sleep(0.8)
        shot("row10_space")
        pop = [w for w in windows() if w["cls"].lower() == "fcitx"]
        fi().key("enter"); sleep(0.8)
        p = shot("row10_committed")
        lines = r.pg.eval(LINE_JS); at_end = r.pg.eval(CARET_AT_END_JS)
        placed = bool(pop) and caret and abs(pop[0]["x"] - (r.win["cx"] + caret["x"])) < 60 and pop[0]["y"] >= r.win["cy"] + caret["y"] + caret["h"] - 4
        ok = lines[-1].strip() == KANJI and at_end and at_end["rest"] == "" and count(r, KANJI) == base10 + 1 and placed
        check("10", ok, "AppImage on the X11 backend (GDK_BACKEND=x11, XIM to fcitx5 in Xwayland): rows 4 to 6 again. Stand-in for an X11 desktop; there is no GNOME or other real X11 session on this host",
              f"`日本語` landed once at the end of its line; fcitx popup window at {pop[0]['x']:.0f},{pop[0]['y']:.0f} {pop[0]['w']:.0f}x{pop[0]['h']:.0f} sits under the caret",
              f"last line {lines[-1]!r}, caret {at_end}, popup windows {pop}, placed under caret={placed}", [pre, p])
