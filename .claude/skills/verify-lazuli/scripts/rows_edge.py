"""Row 29: the window edge: rounded corners, hairline, shadow, on a copy of the user's own KWin settings, light and dark."""
import shutil, subprocess
from ctx import *

ROWS = ["29a", "29b"]
GREY = (128, 128, 128)


def near(a, b, tol=10):
    return all(abs(x - y) <= tol for x, y in zip(a[:3], b[:3]))


def edge_probe(path, w):
    x, y, ww, hh = w["x"], w["y"], w["w"], w["h"]
    corners = {"top-left": (x, y), "top-right": (x + ww - 1, y), "bottom-left": (x, y + hh - 1), "bottom-right": (x + ww - 1, y + hh - 1)}
    corner = {k: pixel(path, *v) for k, v in corners.items()}
    inside = {k: pixel(path, v[0] + (4 if "left" in k else -4), v[1] + (4 if "top" in k else -4)) for k, v in corners.items()}
    radius_ok = {k: near(corner[k], GREY, 14) and not near(inside[k], GREY, 14) for k in corner}
    top_mid = pixel(path, x + ww // 2, y)
    below_mid = pixel(path, x + ww // 2, y + 3)
    hairline = not near(top_mid, GREY, 14) and sum(abs(a - b) for a, b in zip(top_mid[:3], below_mid[:3])) > 6
    outside = [pixel(path, x + ww // 2, y - d) for d in (2, 6, 12, 24)]
    far = pixel(path, x + ww // 2, max(y - 80, 2))
    shadow = any(sum(o[:3]) < sum(far[:3]) - 15 for o in outside)
    return dict(corner=corner, radius_ok=radius_ok, hairline=hairline, hairline_px=(top_mid[:3], below_mid[:3]), shadow=shadow, outside=[o[:3] for o in outside], far=far[:3])


def run():
    proj = make_project("edge check")
    bd = subprocess.Popen(["python3", os.path.join(os.path.dirname(os.path.abspath(__file__)), "backdrop.py")], start_new_session=True,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=dict(os.environ, GDK_BACKEND="wayland"))
    try:
        sleep(2)
        info = subprocess.run(["busctl", "--user", "call", "org.kde.KWin", "/KWin", "org.kde.KWin", "supportInformation"], capture_output=True, text=True).stdout
        info = info.replace("\\n", "\n")
        comp = next((l.strip() for l in info.splitlines() if "Compositing Type" in l or "Compositing is not" in l), "compositing type unknown")
        res = {}
        with Run(project=proj, name="edge") as r:
            for theme in ("Light", "Dark"):
                set_theme(r, theme)
                sleep(0.6)
                r.refresh(); w = r.win
                fi().move(5, 5); sleep(0.5)
                p = shot(f"row29_project_{theme.lower()}")
                res[f"project {theme}"] = (edge_probe(p, w), p)
            r.refresh(); set_geometry(r.win["id"], 10, 60, r.win["w"], r.win["h"]); sleep(0.8)
            r.menu("Help", "About")
            wa = find_window("about", 8)
            sleep(0.6)
            if wa:
                set_geometry(wa["id"], 1200, 300, wa["w"], wa["h"]); sleep(1.0)
                wa = find_window("about", 3)
                pa = shot("row29_about")
                res["about"] = (edge_probe(pa, wa), pa)
        # control: a window with a server-side decoration in the same session, to show the shadow probe can see a shadow
        ctl = None
        kon = shutil.which("konsole")
        if kon:
            kp = subprocess.Popen([kon, "--separate"], start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                  env=dict(os.environ, QT_QPA_PLATFORM="wayland"))
            wk = find_window("konsole", 12)
            if wk:
                set_geometry(wk["id"], 300, 250, 700, 450); sleep(1.5)
                wk = find_window("konsole", 3)
                pk = shot("row29_control_konsole")
                ctl = (edge_probe(pk, wk), pk)
            try:
                os.killpg(kp.pid, 15)
            except ProcessLookupError:
                pass
        shapes = {k: dict(corners_rounded=all(v[0]["radius_ok"].values()), hairline=v[0]["hairline"], shadow=v[0]["shadow"]) for k, v in res.items()}
        ctl_shadow = ctl[0]["shadow"] if ctl else None
        ok_shape = len(res) == 3 and all(s["corners_rounded"] and s["hairline"] for s in shapes.values())
        check("29a", ok_shape,
              f"KWin with a copy of the user's effect plugin list and colours ({comp}); a grey backdrop window behind; screenshot pixels at the four corners (must equal the backdrop colour = rounded, no square corner or frame), the top edge against the pixel 3 px in (hairline); light and dark for the Project window, About in the last theme (dark). A corner counts as rounded only if the corner pixel is the backdrop colour and the pixel 4 px inside is not",
              f"all four corners of the Project window (light, dark) and of About (dark) show the backdrop through them, and a hairline runs round the edge: {shapes}", f"{shapes}", [v[1] for v in res.values()])
        if ctl_shadow:
            check("29b", all(s["shadow"] for s in shapes.values()), "pixels above the top edge against a point 80 px away; a decorated control window proved the probe sees shadows",
                  f"shadow drawn: {shapes}", f"no shadow behind the app windows although the control window has one: {shapes}", [v[1] for v in res.values()])
        else:
            R.add("29b", "human", f"same shadow probe on a decorated Konsole control window: it shows no shadow in this virtual session ({comp}), so the probe cannot tell whether Lazuli's shadow is drawn; blur cannot be seen on an opaque window",
                  "Shadow and blur on the user's own compositor settings are the only part of row 29 left. The user's real KWin (blur and translucency effects enabled) draws them; this virtual output does not.", [v[1] for v in res.values()])
    finally:
        try:
            os.killpg(bd.pid, 15)
        except ProcessLookupError:
            pass
