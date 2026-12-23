"""Rows 1-3 and 9: spell-check underlines in the editor, and what happens with no hunspell dictionary."""
import os, shutil, subprocess
from ctx import *

ROWS = ["1", "2", "3", "9"]
WORDS = ["teh", "recieve", "wrold"]

WORD_RECTS_JS = """
(()=>{
  const lines=[...document.querySelectorAll('.cm-line')];
  const out={};
  for (const w of %s) {
    for (const line of lines) {
      const walker=document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      let n; let found=null;
      while((n=walker.nextNode())){ const i=n.data.indexOf(w); if(i>=0){ const r=document.createRange(); r.setStart(n,i); r.setEnd(n,i+w.length); const b=r.getBoundingClientRect(); found={x:b.x,y:b.y,w:b.width,h:b.height}; } }
      if(found){ out[w]=found; }
    }
  }
  return out;
})()
"""


def underline_counts(run, words, name):
    """Red squiggle pixels under each word, from a real screenshot of the editor."""
    rects = run.pg.eval(WORD_RECTS_JS % json.dumps(words))
    run.refresh()
    path = shot(name)
    out = {}
    for w, b in rects.items():
        x, y = int(run.win["cx"] + b["x"]), int(run.win["cy"] + b["y"] + b["h"] - 8)
        out[w] = count_colour(path, x, y, max(int(b["w"]), 1), 14, is_red)
    return out, rects, path


def type_misspelt(run):
    run.open_doc("Chapter 1")
    run.focus_editor()
    fi().key("enter")
    fi().type("teh recieve wrold ")
    sleep(2.0)


def run():
    proj = make_project("spell check")
    with Run(project=proj, name="text") as r:
        type_misspelt(r)
        c1, rects, p1 = underline_counts(r, WORDS + ["First"], "row1_underlines")
        ok1 = all(c1[w] >= 5 for w in WORDS) and c1.get("First", 0) == 0
        fi().key("backspace"); sleep(1.5)
        c2, _, p2 = underline_counts(r, WORDS, "row2_after_backspace")
        fi().key("space"); sleep(1.5)
        c2b, _, p2b = underline_counts(r, WORDS, "row2_after_space")
        check("2", all(c2[w] >= 5 for w in WORDS[:2]) and all(c2b[w] >= 5 for w in WORDS),
              "Backspace once so the caret sits right after `wrold`, then Space; same pixel count after each",
              f"`teh` and `recieve` stay after Backspace ({c2}); all three are back after Space ({c2b})",
              f"an underline went away: after Backspace {c2}, after Space {c2b}", [p2, p2b])
        fi().key("enter"); sleep(1.5)
        c3, _, p3 = underline_counts(r, WORDS, "row3_after_enter")
        check("3", all(c3[w] >= 5 for w in WORDS), "Enter; same pixel count on the line above",
              f"underlines on the line above stay: {c3}", f"an underline went away: {c3}", [p3])
        # right-click "teh": the native menu offers suggestions; picking the first one must replace the word
        b = rects["teh"]
        r.refresh()
        x, y = r.win["cx"] + b["x"] + b["w"] / 2, r.win["cy"] + b["y"] + b["h"] / 2
        fi().click(x, y, which="right"); sleep(1.0)
        pm = shot("row1_context_menu")
        fi().click(x + 30, y + 22); sleep(1.0)
        txt = r.editor_text()
        line = [l for l in txt.splitlines() if "recieve" in l]
        replaced = bool(line) and not line[0].startswith("teh ")
        check("1", ok1 and replaced, "typed the words, counted red squiggle pixels; right-clicked `teh`, clicked the first menu entry, read the line back",
              f"three underlines drawn ({c1}); the native menu's first entry replaced the word, line is now {line!r}",
              f"underlines ok={ok1} ({c1}); first menu entry replaced the word={replaced} (line {line!r})", [p1, pm])
    run_nodict()


def run_nodict():
    """Row 9: the same typing with the host's hunspell dictionaries masked in a private mount namespace."""
    raw = os.environ.get("VERIFY_RAW_BINARY")
    if not raw:
        R.add("9", "blocked", "needs the extracted AppRun (run.sh makes it)", "VERIFY_RAW_BINARY missing")
        return
    mask = ["bwrap", "--dev-bind", "/", "/", "--tmpfs", "/usr/share/hunspell", "--tmpfs", "/usr/share/myspell"]
    seen = subprocess.run(mask + ["sh", "-c", "find /usr/share/hunspell /usr/share/myspell -type f | wc -l"], capture_output=True, text=True).stdout.strip()
    proj = make_project("spell check nodict")
    with Run(project=proj, binary=raw, prefix=mask, name="nodict") as r:
        type_misspelt(r)
        c, rects, p = underline_counts(r, WORDS, "row9_no_dictionary")
        typed = "wrold" in r.editor_text()
        outcome = "no underlines" if all(v == 0 for v in c.values()) else "underlines drawn"
        check("9", typed and seen == "0", "bwrap masks /usr/share/hunspell and /usr/share/myspell (listing is empty: %s files); typed the same words; counted red pixels" % seen,
              f"Result to note: {outcome} ({c}). The app still takes input. Not a failure either way", f"typed={typed}, dictionary files visible={seen}", [p])
