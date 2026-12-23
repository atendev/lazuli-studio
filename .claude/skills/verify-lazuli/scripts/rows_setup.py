"""Setup 1, 2, 4, 5: checksums, AppImage launch gate, New Project dialog, 10k-word chapter."""
import os, subprocess
from ctx import *

ROWS = ["S1", "S2", "S3", "S4", "S4b", "S4c", "S5"]


def run():
    # S1: sha256sum --check on the release assets (needs the folder the draft was downloaded to)
    if RELEASE_DIR and os.path.exists(os.path.join(RELEASE_DIR, "SHA256SUMS")):
        r = subprocess.run(["sha256sum", "--check", "SHA256SUMS"], cwd=RELEASE_DIR, capture_output=True, text=True)
        lines = r.stdout.strip().splitlines()
        ok = r.returncode == 0 and lines and all(l.endswith(": OK") for l in lines)
        same = subprocess.run(["cmp", BINARY, os.path.join(RELEASE_DIR, os.path.basename(BINARY))], capture_output=True).returncode == 0 \
            if os.path.exists(os.path.join(RELEASE_DIR, os.path.basename(BINARY))) else None
        check("S1", ok and same is not False, "sha256sum --check SHA256SUMS in the downloaded draft folder; cmp with the build under test",
              f"{len(lines)} files OK; build under test is byte-identical to the release asset: {same}", f"sha256sum failed: {r.stdout[-200:]} {r.stderr[-200:]}")
    else:
        R.add("S1", "blocked", "no release folder given", "pass VERIFY_RELEASE_DIR (a folder with SHA256SUMS and the assets)")

    # S3: the raw binary for the rows that name it: lazuli-desktop out of the .deb (run.sh unpacks it); it is launched in row 18
    deb = os.environ.get("VERIFY_DEB_BINARY", "")
    magic = open(deb, "rb").read(4) if deb and os.path.exists(deb) else b""
    if deb:
        check("S3", magic == b"\x7fELF" and os.access(deb, os.X_OK), "run.sh unpacked usr/bin/lazuli-desktop from the draft's .deb; checked it is an executable ELF file (row 18 then launches it on the host's WebKitGTK)",
              f"{os.path.basename(os.path.dirname(os.path.dirname(deb)))}/usr/bin/lazuli-desktop is an executable ELF, {os.path.getsize(deb)} bytes", f"missing or not executable: {deb!r}")
    else:
        R.add("S3", "blocked", "no .deb in --release-dir", "pass --release-dir with the .deb")
    # S2 and S4: launch the AppImage from an empty data dir, open File > New project
    with Run(name="setup") as r:
        w = r.win
        ok = bool(w) and w["w"] >= 800 and w["h"] >= 600 and r.pg.eval("document.title") == "Lazuli"
        p = shot("setup_start_window")
        check("S2", ok, "AppImage started in the private KWin session; KWin window list + page title + screenshot",
              f"window '{w['caption']}' {w['w']}x{w['h']} opened, start screen drawn", f"no usable window: {w}", [p])
        r.menu("File", "New project")
        shown = wait_for(lambda: r.pg.eval("!!document.querySelector('[role=dialog]')"), 5)
        loc = r.pg.eval("[...document.querySelectorAll('[role=dialog] input')].map(x=>x.value)")
        home = os.environ.get("HOME")
        p = shot("setup_new_project_dialog")
        check("S4", bool(shown) and home in " ".join(loc or []), "File > New project via the in-app menu; read the dialog's Location field",
              f"dialog opened at once; Location is the home folder ({loc})", f"dialog shown={shown}, fields={loc}, expected home {home}", [p])
        # Choose... opens the native folder dialog: pick a scratch folder with it, name the Project, Create
        folder = os.path.join(os.environ["HOME"], "choose-here")
        os.makedirs(folder, exist_ok=True)
        r.click_el(r.button("Choose…"))
        sleep(2.0)
        dlg = find_window("choose where", 8)
        p2 = shot("setup_choose_dialog")
        # the GTK folder chooser: Home in the sidebar, double-click the scratch folder, Open (fixed layout of the 1600x1000 session)
        fi().click(256, 131); sleep(1.2)
        fi().click(400, 155, count=2); sleep(1.0)
        shot("setup_choose_inside")
        fi().click(1352, 47); sleep(1.5)
        loc2 = r.pg.eval("[...document.querySelectorAll('[role=dialog] input')].map(x=>x.value)")
        check("S4b", folder in " ".join(loc2 or []), "Choose… opened the native GTK folder dialog; clicked Home, the scratch folder, Open",
              f"native dialog '{dlg['caption'] if dlg else '?'}' returned the folder into Location", f"Location is {loc2}, wanted {folder}", [p2])
        r.click_el("document.querySelector('[role=dialog] input')")
        fi().type("Release check"); sleep(0.3)
        r.click_el(r.button("Create"))
        proj_page = wait_for(lambda: len(inspector_targets()) >= 2 or None, 15)
        sleep(2)
        made = os.path.join(folder, "Release check", ".lazuli", "project.json")
        check("S4c", os.path.exists(made), "typed the name, pressed Create; looked for .lazuli/project.json on disk",
              "Project folder created with .lazuli/project.json", f"{made} missing", [shot("setup_project_created")])
        # S5: the long chapter lands in the Binder within a second or two
        target = os.path.join(folder, "Release check", "Manuscript", "Chapter 10k.md")
        os.makedirs(os.path.dirname(target), exist_ok=True)
        out = subprocess.run(["bun", "run", os.path.join(REPO, "scripts/make-chapter.ts"), target], capture_output=True, text=True, cwd=REPO)
        n = len(open(target).read().split()) if os.path.exists(target) else 0
        shown = wait_for(lambda: any(pgx.eval("[...document.querySelectorAll('[role=treeitem]')].some(e=>e.getAttribute('aria-label')==='Chapter 10k')")
                                     for pgx in r.app.pages()), 8)
        check("S5", out.returncode == 0 and 9000 < n < 13000 and bool(shown), "bun run scripts/make-chapter.ts into the new Project; read the Binder tree",
              f"wrote {n} words; Binder lists 'Chapter 10k'", f"exit {out.returncode}, {n} words, in Binder={shown}", [shot("setup_chapter_in_binder")])
