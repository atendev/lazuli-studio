"""Rows 27 and 28: Windows drag and drop (not applicable to this release) and a file dragged in from the file manager."""
import shutil, subprocess
from ctx import *

ROWS = ["27", "28"]


def windows_packages_shipped():
    """Linux-only release: the workflow's bundle targets and the draft's asset names."""
    tauri = open(os.path.join(REPO, "apps/desktop/src-tauri/tauri.conf.json")).read()
    names = [os.path.basename(p) for p in (os.listdir(RELEASE_DIR) if RELEASE_DIR and os.path.isdir(RELEASE_DIR) else [])]
    return tauri, names


def run():
    tauri, names = windows_packages_shipped()
    win_assets = [n for n in names if n.lower().endswith((".msi", ".exe"))]
    R.add("27", "na", "release assets and docs/releasing.md: the draft v0.1.0 holds " + ", ".join(sorted(names)) + "; no .msi or .exe",
          "v0.1.0 ships Linux packages only (an AppImage and a .deb), so there is no Windows build to try. Needs a Windows build before it can be run" if not win_assets else f"Windows assets present: {win_assets}")
    # 28: drag a real file out of Dolphin onto each window; nothing may navigate or open
    dolphin = shutil.which("dolphin")
    proj = make_project("dnd check")
    src = os.path.join(os.environ["HOME"], "dropme")
    os.makedirs(src, exist_ok=True)
    open(os.path.join(src, "dragged.md"), "w").write("# dragged\n")
    if not dolphin:
        R.add("28", "blocked", "needs a file manager", "dolphin not installed")
        return
    dp = subprocess.Popen([dolphin, "--new-window", src], start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                          env=dict(os.environ, QT_QPA_PLATFORM="wayland"))
    results, shots, icons = {}, [], {}
    try:
        wd = find_window("dolphin", 20)
        if not wd:
            R.add("28", "blocked", "dolphin did not open", "no Dolphin window in the private session")
            return
        set_geometry(wd["id"], 10, 560, 560, 420); sleep(1.5)
        for target in ("Project window", "start window", "About", "Keyboard Shortcuts"):
            with Run(project=proj if target != "start window" else None, name="dnd-start" if target == "start window" else "dnd") as r:
                sleep(0.5)
                if target == "start window" and r.pg.eval("!!document.querySelector('[role=treeitem]')"):
                    raise RuntimeError("row 28: a Project opened where the start window was expected")
                if target in ("About", "Keyboard Shortcuts"):
                    r.menu("Help", "About" if target == "About" else "Keyboard Shortcuts"); sleep(1.0)
                w = find_window("about" if target == "About" else "shortcut" if target == "Keyboard Shortcuts" else "lazuli", 10)
                set_geometry(w["id"], 600, 20, w["w"] if target in ("About", "Keyboard Shortcuts") else 980, w["h"] if target in ("About", "Keyboard Shortcuts") else 520); sleep(1.0)
                w = find_window("about" if target == "About" else "shortcut" if target == "Keyboard Shortcuts" else "lazuli", 5)
                wd = find_window("dolphin", 3)
                state = lambda: [(p.eval("location.href"), p.eval("document.body.innerText.length")) for p in r.app.pages()]
                before = state()
                fx, fy = wd["x"] + 240, wd["y"] + 118
                tx, ty = w["cx"] + w["cw"] / 2, w["cy"] + w["ch"] / 2
                fi().move(fx, fy); sleep(0.3); fi().button("left", 1); sleep(0.4)
                for i in range(1, 31):
                    fi().move(fx + (tx - fx) * i / 30, fy + (ty - fy) * i / 30); sleep(0.04)
                sleep(0.6)
                mid = shot(f"row28_{target.split()[0].lower()}_mid_drag")
                fi().button("left", 0); sleep(1.5)
                p = shot(f"row28_{target.split()[0].lower()}_after_drop"); shots += [mid, p]
                after = state()
                _, _, a_ = region(mid, int(tx) - 90, int(ty) - 40, 180, 100)
                _, _, b_ = region(p, int(tx) - 90, int(ty) - 40, 180, 100)
                icons[target] = sum(1 for i in range(0, len(a_), 4) if abs(a_[i] - b_[i]) + abs(a_[i + 1] - b_[i + 1]) + abs(a_[i + 2] - b_[i + 2]) > 60)
                results[target] = "unchanged" if before == after else f"CHANGED {before} -> {after}"
        unchanged = all(v == "unchanged" for v in results.values())
        live = all(v > 150 for v in icons.values())
        check("28", unchanged and live, "dragged a real file (dragged.md) out of Dolphin with pointer events onto the Project window, the start window, About and Keyboard Shortcuts; a mid-drag screenshot proves each drag was live (drag icon pixels); page URL and text length before and after",
              f"each drag was live ({icons}) and no page changed: {results}", f"{results}; drag icon pixels {icons} (a drag needs >150 or it never started)", shots[-2:] + shots[:2])
    finally:
        try:
            os.killpg(dp.pid, 15)
        except ProcessLookupError:
            pass
