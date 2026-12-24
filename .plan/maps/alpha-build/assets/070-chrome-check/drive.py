"""Drive the built app under one desktop and record each chrome check. Runs inside the lz070 container.

usage: drive.py <gnome-wayland|gnome-x11|openbox|xfwm4|kwin> <light|dark> [flags]

kwin runs only --look, inside the virtual KWin session that verify-lazuli's vd.sh starts.

--look           how the rounded window looks over a striped backdrop: corners, hairline, shadow or blur outside,
                 maximised, tiled, About, and pictures of the open menu and of a drag

--start          open the start window and stop after measuring it
--scale15        1.5 scale (Mutter monitor scale, or Xft.dpi 144 on the X11 targets)
--xwayland       run the app under Xwayland on gnome-wayland
--relaunch       close and reopen twice, recording the restored geometry
--repeat-super   only modifier+drag, before and after a control window and a maximise
--control-first  open and close a plain GTK window before the app
"""
import functools, json, os, shutil, subprocess, sys, time, traceback

sys.path[:0] = ["/src/.claude/skills/verify-lazuli/scripts", "/src/.plan/maps/alpha-build/assets/065-chrome-check/harness"]
os.environ.update(OUT="/out", VERIFY_INSPECTOR_PORT="19222")
import vlib
from px import load, px
from gi.repository import Gio, GLib

TARGET, THEME = sys.argv[1], sys.argv[2]
FLAGS = set(sys.argv[3:])
GNOME = TARGET.startswith("gnome")
KWIN = TARGET == "kwin"
X11 = TARGET not in ("gnome-wayland", "kwin")
OUT = "/out"
ROWS = []


def sleep(s):
    time.sleep(s)


def sh(*a, **kw):
    return subprocess.run(a, capture_output=True, text=True, **kw).stdout


def row(name, ok, detail=""):
    status = ok if isinstance(ok, str) else ("pass" if ok else "FAIL")
    ROWS.append({"row": name, "status": status, "detail": str(detail)})
    print(f"{status:5} {name}: {detail}", flush=True)
    with open(f"{OUT}/results.json", "w") as f:
        json.dump(ROWS, f, indent=1)


def bus(dest, path, iface, method, sig=None, *args):
    conn = Gio.bus_get_sync(Gio.BusType.SESSION, None)
    params = GLib.Variant(sig, args) if sig else None
    r = conn.call_sync(dest, path, iface, method, params, None, Gio.DBusCallFlags.NONE, 15000, None)
    return r.unpack() if r else None


def js(code):
    ok, out = bus("org.gnome.Shell", "/org/gnome/Shell", "org.gnome.Shell", "Eval", "(s)", code)
    if not ok:
        raise RuntimeError(f"Eval failed: {out} :: {code[:120]}")
    return json.loads(out) if out else None


def gset(schema, key, value):
    subprocess.run(["gsettings", "set", schema, key, value], check=False, capture_output=True)


# ---------------------------------------------------------------- input
KEYSYM = {"alt": ("Alt_L", 0xFFE9), "super": ("Super_L", 0xFFEB), "escape": ("Escape", 0xFF1B), "f": ("f", 0x66),
          "f10": ("F10", 0xFFC7), "down": ("Down", 0xFF54), "up": ("Up", 0xFF52), "left": ("Left", 0xFF51),
          "right": ("Right", 0xFF53)}


def vdev(call):
    js("if(!global._lz){const C=imports.gi.Clutter,s=C.get_default_backend().get_default_seat();"
       "global._lz={p:s.create_virtual_device(C.InputDeviceType.POINTER_DEVICE),"
       "k:s.create_virtual_device(C.InputDeviceType.KEYBOARD_DEVICE)}}; const t=imports.gi.GLib.get_monotonic_time(); " + call)


@functools.cache
def pointer():
    return vlib.FakeInput()


def move(x, y):
    if KWIN:
        pointer().move(x, y)
    elif X11:
        sh("xdotool", "mousemove", str(int(x)), str(int(y)))
    else:
        vdev(f"global._lz.p.notify_absolute_motion(t,{int(x)},{int(y)})")


def button(b, down):
    if KWIN:
        pointer().button({1: "left", 2: "middle", 3: "right"}[b], 1 if down else 0)
    elif X11:
        sh("xdotool", "mousedown" if down else "mouseup", str(b))
    else:
        # evdev order: 1 primary, 2 middle, 3 secondary
        vdev(f"global._lz.p.notify_button(t,{b},{1 if down else 0})")


def key(name, down):
    xname, sym = KEYSYM[name]
    if X11:
        sh("xdotool", "keydown" if down else "keyup", xname)
    else:
        vdev(f"global._lz.k.notify_keyval(t,{sym},{1 if down else 0})")


def tap(*names):
    for n in names:
        key(n, True)
        sleep(0.05)
    for n in reversed(names):
        key(n, False)
        sleep(0.05)
    sleep(0.6)


def click(x, y, count=1):
    move(x, y)
    sleep(0.15)
    for _ in range(count):
        button(1, True)
        sleep(0.04)
        button(1, False)
        sleep(0.08)
    sleep(0.8)


def drag(x0, y0, x1, y1, b=1, mod=None):
    move(x0, y0)
    sleep(0.25)
    if mod:
        key(mod, True)
        sleep(0.1)
    button(b, True)
    sleep(0.25)
    for i in range(1, 16):
        move(x0 + (x1 - x0) * i / 15, y0 + (y1 - y0) * i / 15)
        sleep(0.04)
    sleep(0.4)
    button(b, False)
    if mod:
        sleep(0.1)
        key(mod, False)
    sleep(1.0)


# ---------------------------------------------------------------- windows
KWIN_WINDOWS = ("for (const w of workspace.windowList()) if (w.normalWindow) PRINT(JSON.stringify({id: String(w.internalId),"
                "title: w.caption, x: Math.round(w.frameGeometry.x), y: Math.round(w.frameGeometry.y),"
                "w: Math.round(w.frameGeometry.width), h: Math.round(w.frameGeometry.height), max: w.maximizeMode,"
                "min: w.minimized, noborder: w.noBorder}));")


def kwin_window(win_id, code):
    vlib.kwin_script(f'for (const w of workspace.windowList()) if (String(w.internalId) === "{win_id}") {{ {code} }}')


def windows():
    if KWIN:
        return [json.loads(line) for line in vlib.kwin_script(KWIN_WINDOWS)]
    if GNOME:
        return js("global.get_window_actors().map(a=>a.meta_window).filter(w=>w.get_window_type()===0).map(w=>{"
                  "const r=w.get_frame_rect(),b=w.get_buffer_rect();return {id:w.get_id(),title:w.get_title(),x:r.x,y:r.y,"
                  "w:r.width,h:r.height,buffer:[b.x,b.y,b.width,b.height],max:w.get_maximized(),min:w.minimized,"
                  "x11:w.get_client_type()===1,decorated:w.decorated}})")
    out = []
    ids = sh("xprop", "-root", "_NET_CLIENT_LIST").split("#")[-1].replace(",", " ").split()
    for i in ids:
        p = sh("xprop", "-id", i, "_NET_WM_STATE", "_GTK_FRAME_EXTENTS", "_NET_FRAME_EXTENTS", "_NET_WM_NAME", "WM_STATE")
        g = dict(l.strip().split(":", 1) for l in sh("xwininfo", "-id", i).splitlines() if ":" in l)
        x, y = int(g["Absolute upper-left X"]), int(g["Absolute upper-left Y"])
        w, h = int(g["Width"]), int(g["Height"])
        line = {l.split("(")[0].split(":")[0].strip(): l for l in p.splitlines()}
        ext = line.get("_GTK_FRAME_EXTENTS", "")
        left = right = top = bottom = 0
        if "=" in ext:
            left, right, top, bottom = (int(v) for v in ext.split("=")[1].split(","))
        state = line.get("_NET_WM_STATE", "")
        out.append({"id": i, "title": line.get("_NET_WM_NAME", "").split('= "')[-1].rstrip('"'),
                    "x": x + left, "y": y + top, "w": w - left - right, "h": h - top - bottom,
                    "buffer": [x, y, w, h], "max": 3 if "MAXIMIZED_VERT" in state and "MAXIMIZED_HORZ" in state else 0,
                    "min": "HIDDEN" in state or "Iconic" in p, "x11": True,
                    "wm_frame": line.get("_NET_FRAME_EXTENTS", "").split("=")[-1].strip()})
    return out


def win():
    w = [w for w in windows() if "azuli" in w["title"] or "Novel" in w["title"]]
    if not w:
        raise RuntimeError(f"no app window: {windows()}")
    return w[0]


def geo(w=None):
    w = w or win()
    return (w["x"], w["y"], w["w"], w["h"])


def place(x=300, y=150, w=1100, h=700):
    cur = win()
    if KWIN:
        kwin_window(cur["id"], f"w.setMaximize(false, false); w.tile = null; "
                    f"w.frameGeometry = {{x: {x}, y: {y}, width: {w}, height: {h}}}; workspace.activeWindow = w;")
    elif GNOME:
        js(f"const m=global.get_window_actors().map(a=>a.meta_window).find(m=>m.get_id()==={cur['id']});"
           f"m.unmaximize(3);m.unminimize();m.move_resize_frame(false,{x},{y},{w},{h});m.activate(0)")
    else:
        if cur["max"]:
            click(cur["x"] + cur["w"] / 2, cur["y"] + 19, count=2)
        sh("xdotool", "windowsize", cur["id"], str(w), str(h))
        sh("xdotool", "windowmove", cur["id"], str(x), str(y))
        sh("xdotool", "windowactivate", cur["id"])
    sleep(1.0)


def shot(name):
    if KWIN:
        return vlib.shot(name)
    path = f"{OUT}/{name}.png"
    if X11:
        subprocess.run(["import", "-window", "root", "-depth", "8", f"PNG24:{path}"], check=True)
    else:
        bus("org.gnome.Shell.Screenshot", "/org/gnome/Shell/Screenshot", "org.gnome.Shell.Screenshot", "Screenshot",
            "(bbs)", False, False, path)
    sleep(0.3)
    return path


# ---------------------------------------------------------------- app and desktop
BACKDROP = ("import gi; gi.require_version('Gtk','3.0'); from gi.repository import Gtk, Gdk; "
            "p=Gtk.CssProvider(); p.load_from_data(b'window{background:#ff00ff}'); "
            "Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), p, 800); "
            "w=Gtk.Window(title='Backdrop'); w.set_type_hint(Gdk.WindowTypeHint.DESKTOP); w.move(0,0); "
            "w.set_default_size(1920,1080); w.show(); Gtk.main()")

def start_desktop():
    if KWIN:
        # KWin's fresh output config replaces vd.sh's --scale with 1, so it is applied again here
        subprocess.run(["kscreen-doctor", f"output.1.scale.{os.environ['VD_SCALE']}"], check=True)
        sleep(2)
        return
    gset("org.gnome.desktop.interface", "color-scheme", "prefer-dark" if THEME == "dark" else "default")
    gset("org.gnome.desktop.interface", "enable-animations", "false")
    gset("org.gnome.desktop.background", "picture-options", "none")
    gset("org.gnome.desktop.background", "primary-color", "#ff00ff")
    gset("org.gnome.shell", "welcome-dialog-last-shown-version", "99")
    gset("org.gnome.shell", "enabled-extensions", "[]")
    # a banner in the backdrop picture reads as something drawn around the window
    gset("org.gnome.desktop.notifications", "show-banners", "false")
    if "--scale15" in FLAGS and GNOME:
        gset("org.gnome.mutter", "experimental-features", "['scale-monitor-framebuffer']")
    log = open(f"{OUT}/desktop.log", "w")
    env = dict(os.environ)
    if X11:
        os.environ["DISPLAY"] = env["DISPLAY"] = ":7"
        os.environ["XDG_SESSION_TYPE"] = env["XDG_SESSION_TYPE"] = "x11"
    if GNOME:
        env["XDG_CURRENT_DESKTOP"] = "GNOME"
        args = ["gnome-shell", "--unsafe-mode"]
        args += ["--x11"] if X11 else ["--headless", "--wayland", "--virtual-monitor", "1920x1080", "--wayland-display", "wl-lz"]
        subprocess.Popen(args, env=env, stdout=log, stderr=log)
        for _ in range(60):
            sleep(0.5)
            try:
                js("1")
                break
            except Exception:
                pass
        sleep(3)
        js("Main.overview.hide()")
        if not X11:
            os.environ["WAYLAND_DISPLAY"] = "wl-lz"
            os.environ["XDG_SESSION_TYPE"] = "wayland"
    else:
        sh("xsetroot", "-solid", "#ff00ff")
        subprocess.Popen(["openbox"] if TARGET == "openbox" else ["xfwm4"], env=env, stdout=log, stderr=log)
        sleep(2)
        if TARGET == "xfwm4":
            for k, v in (("wrap_windows", "false"), ("tile_on_move", "true"), ("use_compositing", "true")):
                sh("xfconf-query", "-c", "xfwm4", "-p", f"/general/{k}", "-n", "-t", "bool", "-s", v)
            subprocess.Popen(["python3", "-c", BACKDROP])
            sleep(2)
    sleep(2)
    if "--scale15" in FLAGS:
        if TARGET == "gnome-wayland":
            serial, mons, logical, props = bus("org.gnome.Mutter.DisplayConfig", "/org/gnome/Mutter/DisplayConfig",
                                               "org.gnome.Mutter.DisplayConfig", "GetCurrentState")
            conn, mode = mons[0][0][0], [m for m in mons[0][1] if m[6].get("is-current")][0]
            scale = min(mode[5], key=lambda s: abs(s - 1.5))
            bus("org.gnome.Mutter.DisplayConfig", "/org/gnome/Mutter/DisplayConfig", "org.gnome.Mutter.DisplayConfig",
                "ApplyMonitorsConfig", "(uua(iiduba(ssa{sv}))a{sv})", serial, 1,
                [(0, 0, scale, 0, True, [(conn, mode[0], {})])], {})
            row("monitor scale set", True, scale)
            sleep(2)
        else:
            subprocess.run(["xrdb", "-merge"], input="Xft.dpi: 144\n", text=True)


def start_app():
    data = "/tmp/appdata"
    os.makedirs(data, exist_ok=True)
    if not os.path.exists(f"{data}/state.json"):
      with open(f"{data}/state.json", "w") as f:
        json.dump({"version": 1, "prefs": {"theme": THEME}}, f)
    argv = ["/bin-lz/lazuli-desktop"]
    if "--start" not in FLAGS:
        root = "/tmp/Novel"
        for d in (".lazuli", "Manuscript", "Research"):
            os.makedirs(f"{root}/{d}", exist_ok=True)
        with open(f"{root}/.lazuli/project.json", "w") as f:
            f.write('{"format":1,"labels":[],"statuses":[]}\n')
        with open(f"{root}/.lazuli/binder.json", "w") as f:
            f.write('{"manuscript":[],"research":[],"trash":[],"missing":[]}\n')
        with open(f"{root}/Manuscript/Chapter 1.md", "w") as f:
            f.write("# Chapter 1\n\nFirst line of the chapter.\n")
        argv.append(root)
    env = dict(os.environ, LAZULI_DATA_DIR=data, WEBKIT_INSPECTOR_HTTP_SERVER="127.0.0.1:19222")
    if KWIN and "--xwayland" not in FLAGS:
        env["GDK_BACKEND"] = "wayland"
    if "--xwayland" in FLAGS:
        env.pop("WAYLAND_DISPLAY")
        env["GDK_BACKEND"] = "x11"
        if GNOME:
            env["DISPLAY"] = js("imports.gi.GLib.getenv('DISPLAY')")
            env["XAUTHORITY"] = js("imports.gi.GLib.getenv('XAUTHORITY')") or ""
    log = open(f"{OUT}/app.log", "w")
    proc = subprocess.Popen(argv, env=env, stdout=log, stderr=log, start_new_session=True)
    for _ in range(90):
        sleep(0.5)
        t = vlib.inspector_targets()
        if t:
            break
    else:
        raise RuntimeError("no webview target appeared")
    sleep(4)
    if GNOME:
        js("Main.overview.hide()")
    return proc, vlib.Page(t[0]["page"], t[0]["conn"])


# ---------------------------------------------------------------- checks
def state(page):
    return page.eval("(()=>{const a=document.activeElement;const m=[...document.querySelectorAll('[role=menu]')]"
                     ".map(e=>e.getAttribute('aria-label')).filter(Boolean);return {menus:m,"
                     "focus:a&&a.getAttribute('role')==='menuitem'?a.textContent.trim():null}})()")


def centre(page, selector, index=0):
    r = page.rect(selector, index)
    x, y, _, _ = geo()
    dpr = page.eval("devicePixelRatio") if X11 else 1
    return x + (r["x"] + r["w"] / 2) * dpr, y + (r["y"] + r["h"] / 2) * dpr


def bar_point():
    x, y, w, _ = geo()
    return x + w / 2, y + 19


def neutral(page):
    """A click on the page where nothing is: the middle of an empty Project pane holds a button."""
    x, y, w, h = geo()
    click(x + w - 80, y + h - 80)


def menus(page):
    items = "[role=menubar] [role=menuitem]"
    neutral(page)
    page.eval("window._k=[];for(const t of ['keydown','keyup','blur','focus'])addEventListener(t,e=>_k.push([t,e.key,e.code,e.repeat,'c',e.ctrlKey,'m',e.metaKey,'s',e.shiftKey]),true)")
    tap("alt")
    print("alt events", page.eval("_k"), flush=True)
    s = state(page)
    row("menus: Alt alone focuses the bar", bool(s["focus"]), s)
    tap("escape")
    after = state(page)
    tap("down")
    # DOM focus stays on the button when nothing held it before (seen in 065); Down proves the bar was left
    row("menus: Escape ends bar navigation (Down opens nothing)", not after["menus"] and not state(page)["menus"], (after, state(page)))
    click(*centre(page, items, 0))
    s = state(page)
    row("menus: click opens File", s["menus"] == ["File"], s)
    shot("menu-file")
    r = page.eval("(()=>{const e=[...document.querySelectorAll('[role=menubar] [role=menuitem]')].find(e=>e.textContent.trim()==='Edit');"
                  "const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    ex, ey = geo()[0] + r[0], geo()[1] + r[1]
    move(ex - 3, ey)
    sleep(0.2)
    move(ex, ey)
    sleep(0.8)
    s = state(page)
    row("menus: hover switches to Edit", s["menus"] == ["Edit"], s)
    tap("escape")
    row("menus: Escape closes", not state(page)["menus"], state(page))
    tap("escape")
    neutral(page)
    tap("alt", "f")
    s = state(page)
    row("menus: Alt+F opens File", s["menus"] == ["File"], s)
    tap("escape")
    tap("escape")
    neutral(page)
    idle = state(page)
    tap("f10")
    s = state(page)
    row("menus: F10 from the page focuses the bar", bool(s["focus"]) and not idle["focus"], (idle, s))
    tap("escape")


def near(a, b, tol=6):
    return all(abs(i - j) <= tol for i, j in zip(a, b))


def edge_samples(path):
    img = load(path)
    x, y, w, h = geo()
    at = {"left": lambda d: (x + d, y + h // 2), "right": lambda d: (x + w - 1 - d, y + h // 2),
          "top": lambda d: (x + w // 3 * 2, y + d), "bottom": lambda d: (x + w // 2, y + h - 1 - d)}
    return {k: [px(img, *f(d)) for d in (0, 1, 3)] for k, f in at.items()}


def border():
    place()
    path = shot("window")
    for side, (p0, p1, p3) in edge_samples(path).items():
        if THEME == "light":
            want = tuple(round(0.82 * c + 0.18 * i) for c, i in zip(p3, (16, 20, 28)))
            ok = near(p0, want) and near(p1, p3)
        else:
            ok = near(p0, tuple(round(0.4 * c) for c in p3)) and not near(p1, p3, 3)
        row(f"border: 1px on the {side}", ok, f"edge {p0} next {p1} inside {p3}")
    if TARGET == "openbox":
        square_corners(path, "square")
        return
    clear_corners(path, "transparent")
    if TARGET == "xfwm4":
        for composited, label in ((False, "square after compositor stops"), (True, "transparent after compositor returns")):
            sh("xfconf-query", "-c", "xfwm4", "-p", "/general/use_compositing", "-s", str(composited).lower())
            sleep(3)
            (clear_corners if composited else square_corners)(shot(f"window-composited-{composited}".lower()), label)


def corners():
    x, y, w, h = geo()
    return {"top-left": (x, y, 1, 1), "top-right": (x + w - 1, y, -1, 1), "bottom-left": (x, y + h - 1, 1, -1),
            "bottom-right": (x + w - 1, y + h - 1, -1, -1)}


def clear_corners(path, label):
    img = load(path)
    for name, (cx, cy, _, _) in corners().items():
        c = px(img, cx, cy)
        row(f"corner {label}: {name}", c[0] > 100 and c[2] > 100 and c[1] < 90, c)


def square_corners(path, label):
    """The corner pixel is the window's own edge over what is just inside it, so neither black nor backdrop."""
    img = load(path)
    at = corners()
    for name, (cx, cy, _, _) in at.items():
        # the top left's neighbours can hold a menu's focus ring, so it borrows the top right's title bar
        ix, iy, sx, sy = at["top-right" if name == "top-left" else name]
        c, inside = px(img, cx, cy), px(img, ix + 3 * sx, iy + 3 * sy)
        if THEME == "light":
            want = tuple(round(0.82 * v + 0.18 * i) for v, i in zip(inside, (16, 20, 28)))
        else:
            want = tuple(round(0.4 * v) for v in inside)
        row(f"corner {label}: {name}", near(c, want), f"corner {c} inside {inside}")


RESIZE = {
    # name: grab point as (fx, fy) of the frame, drag delta, expected change of (x, y, w, h)
    "left": ((0, .5), (-60, 0), (-60, 0, 60, 0)), "right": ((1, .5), (60, 0), (0, 0, 60, 0)),
    "top": ((.5, 0), (0, -50), (0, -50, 0, 50)), "bottom": ((.5, 1), (0, 50), (0, 0, 0, 50)),
    "top-left": ((0, 0), (-50, -40), (-50, -40, 50, 40)), "top-right": ((1, 0), (50, -40), (0, -40, 50, 40)),
    "bottom-left": ((0, 1), (-50, 40), (-50, 0, 50, 40)), "bottom-right": ((1, 1), (50, 40), (0, 0, 50, 40)),
}


def resizes():
    for name, ((fx, fy), (dx, dy), want) in RESIZE.items():
        place()
        before = geo()
        x, y, w, h = before
        inset = lambda f, a, n: a + 2 if f == 0 else a + n - 3 if f == 1 else a + n / 2
        gx, gy = inset(fx, x, w), inset(fy, y, h)
        drag(gx, gy, gx + dx, gy + dy)
        got = tuple(a - b for a, b in zip(geo(), before))
        row(f"resize: {name}", near(got, want, 8), f"change {got}, wanted {want}")


def buttons_and_drag(page):
    place()
    before = geo()
    bx, by = bar_point()
    drag(bx, by, bx + 120, by + 90)
    got = tuple(a - b for a, b in zip(geo(), before))
    row("drag by the bar", near(got, (120, 90, 0, 0), 8), f"change {got}")

    place()
    before = geo()
    click(*bar_point(), count=2)
    m = win()
    row("double-click bar: maximise", m["max"] == 3, geo(m))
    mx = shot("maximised")
    samples = edge_samples(mx)
    row("border: gone when maximised", all(near(p0, p3) for k, (p0, _, p3) in samples.items() ),
        {k: (v[0], v[2]) for k, v in samples.items()})
    click(*bar_point(), count=2)
    row("double-click bar: restore", win()["max"] == 0 and near(geo(), before, 8), geo())

    place()
    before = geo()
    click(*centre(page, "[aria-label=Maximise]"))
    row("button: maximise", win()["max"] == 3, geo())
    click(*centre(page, "[aria-label=Restore]"))
    row("button: maximise again restores", win()["max"] == 0 and near(geo(), before, 8), geo())


def snap():
    if TARGET == "openbox":
        row("snap: drag to a screen edge", "n/a", "openbox has no edge tiling")
        return
    top = 0 if TARGET == "xfwm4" else win()["y"]
    place()
    before = geo()
    bx, by = bar_point()
    drag(bx, by, 0, 540)
    s = geo()
    row("snap: left edge tiles half", s[0] == 0 and abs(s[2] - 960) <= 8 and s[3] > 1000, s)
    shot("tiled-left")
    samples = edge_samples(f"{OUT}/tiled-left.png")
    p0, _, p3 = samples["right"]
    row("snap: border kept when tiled", not near(p0, p3, 3), (p0, p3))
    bx, by = bar_point()
    drag(bx, by, 900, 400)
    r = geo()
    row("snap: drag off restores the size", near(r[2:], before[2:], 8), r)
    place()
    bx, by = bar_point()
    drag(bx, by, 960, 0)
    row("snap: top edge maximises", win()["max"] == 3, geo())


def modifier_keys():
    mod = "super" if GNOME else "alt"
    place()
    before = geo()
    x, y, w, h = before
    drag(x + w * .7, y + h * .5, x + w * .7 + 100, y + h * .5 + 60, mod=mod)
    got = tuple(a - b for a, b in zip(geo(), before))
    row(f"{mod}+drag in the page moves", near(got, (100, 60, 0, 0), 8), f"change {got}")
    place()
    before = geo()
    b = 2 if GNOME else 3
    drag(x + w * .9, y + h * .9, x + w * .9 + 60, y + h * .9 + 40, b=b, mod=mod)
    got = tuple(a - b for a, b in zip(geo(), before))
    row(f"{mod}+{'middle' if b == 2 else 'right'}-drag resizes", got[2] > 30 and got[3] > 20, f"change {got}")
    if GNOME:
        place()
        before = geo()
        tap("super", "left")
        sleep(0.5)
        s = geo()
        row("super+left tiles", s[0] == 0 and abs(s[2] - 960) <= 8, s)
        tap("super", "up")
        row("super+up maximises", win()["max"] == 3, geo())
        tap("super", "down")
        row("super+down restores", win()["max"] == 0 and near(geo()[2:], before[2:], 8), geo())


CONTROL = ("import gi; gi.require_version('Gtk','3.0'); from gi.repository import Gtk; "
           "w=Gtk.Window(title='Control'); w.set_default_size(600,400); w.show(); Gtk.main()")


def control():
    """Modifier+drag on a plain GTK window, so a failure on the app can be told from a harness one."""
    mod = "super" if GNOME else "alt"
    proc = subprocess.Popen(["python3", "-c", CONTROL], env=dict(os.environ, GDK_BACKEND="x11" if X11 else "wayland"))
    sleep(3)
    find = lambda: [w for w in windows() if w["title"] == "Control"][0]
    x, y, w, h = geo(find())
    drag(x + w / 2, y + h / 2, x + w / 2 + 100, y + h / 2 + 60, mod=mod)
    got = tuple(a - b for a, b in zip(geo(find()), (x, y, w, h)))
    row(f"control: {mod}+drag moves a plain GTK window", near(got, (100, 60, 0, 0), 8), f"change {got}")
    proc.kill()
    sleep(1)


# ---------------------------------------------------------------- look
STRIPES = ("import gi; gi.require_version('Gtk','3.0'); from gi.repository import Gtk, Gdk; "
           "p=Gtk.CssProvider(); p.load_from_data(b'window{background-image:repeating-linear-gradient("
           "45deg,#ff00ff 0,#ff00ff 6px,#00ffff 6px,#00ffff 12px)}'); "
           "Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), p, 800); "
           "w=Gtk.Window(title='Backdrop'); w.set_decorated(False); w.maximize(); w.show(); Gtk.main()")


def scale(image):
    if not KWIN:
        return 1
    return image[0] / float(vlib.kwin_script("PRINT(workspace.virtualScreenSize.width);")[-1])


def probe(name, g, base):
    """Compare a screenshot with the bare backdrop around and at the corners of the frame g (logical px)."""
    path = shot(name)
    img = load(path)
    k = scale(img)
    # KWin snaps each edge to the device grid, halves up
    x, y, right, bottom = (int(v * k + 0.5) for v in (g[0], g[1], g[0] + g[2], g[1] + g[3]))
    w, h = right - x, bottom - y
    W, H = img[0], img[1]

    def same(px_, py):
        return near(px(img, px_, py), px(base, px_, py), 8)

    corners = {"top-left": (x, y, 1, 1), "top-right": (x + w - 1, y, -1, 1),
               "bottom-left": (x, y + h - 1, 1, -1), "bottom-right": (x + w - 1, y + h - 1, -1, -1)}
    clear = {n: next((d for d in range(40) if not same(cx + sx * d, cy + sy * d)), 40)
             for n, (cx, cy, sx, sy) in corners.items()}
    outside = []
    for d in (1, 2, 4, 8, 16, 32):
        for f in (.25, .5, .75):
            outside += [(x - 1 - d, y + int(h * f)), (x + w + d, y + int(h * f)),
                        (x + int(w * f), y - 1 - d), (x + int(w * f), y + h + d)]
    # GNOME's top panel and its clock are not part of the backdrop
    top = 0 if KWIN else 40
    changed = [(a, b) for a, b in outside if 0 <= a < W and top <= b < H and not same(a, b)]
    deep = max(1, round(4 * k))
    at = {"left": (x, y + h // 2, 1, 0), "right": (x + w - 1, y + h // 2, -1, 0),
          "top": (x + w // 3 * 2, y, 0, 1), "bottom": (x + w // 2, y + h - 1, 0, -1)}
    edges = {n: (px(img, ex, ey), px(img, ex + dx * deep, ey + dy * deep)) for n, (ex, ey, dx, dy) in at.items()}
    return k, clear, changed, edges


def hairline(p0, inside):
    if THEME == "light":
        return near(p0, tuple(round(0.82 * c + 0.18 * i) for c, i in zip(inside, (16, 20, 28))))
    return near(p0, tuple(round(0.4 * c) for c in inside))


def judge(case, g, base, rounded=True, edged=True):
    k, clear, changed, edges = probe(case, g, base)
    if rounded:
        # a 12px radius leaves 3.5px of backdrop along each corner diagonal
        row(f"{case}: corners rounded and clear", all(2 * k <= v <= 6 * k for v in clear.values()), f"scale {k} clear {clear}")
        row(f"{case}: nothing drawn outside", not changed, f"{len(changed)} changed points {changed[:6]}")
    else:
        row(f"{case}: corners square", all(v == 0 for v in clear.values()), clear)
    if edged:
        row(f"{case}: hairline on all four edges", all(hairline(*v) for v in edges.values()), edges)
    else:
        row(f"{case}: no hairline", all(near(*v) for v in edges.values()), edges)


def frame_of(title):
    w = next(w for w in windows() if title in w["title"])
    return (w["x"], w["y"], w["w"], w["h"])


def look(page, base):
    place(200, 120, 1100, 700)
    move(5, 5)
    sleep(0.5)
    print("window", win(), flush=True)
    judge("window", geo(), base)

    bx, by = bar_point()
    move(bx, by)
    sleep(0.2)
    button(1, True)
    for i in range(1, 9):
        move(bx + 25 * i, by + 12 * i)
        sleep(0.03)
    shot("mid-drag")
    button(1, False)
    sleep(1.0)

    place(200, 120, 1100, 700)
    items = "[role=menubar] [role=menuitem]"
    click(*centre(page, items, 0))
    shot("menu")
    # no virtual keyboard on the kwin target, so Escape goes in through the page
    page.eval("document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))")
    click(*centre(page, "[aria-label=Maximise]"))
    move(5, 5)
    sleep(0.8)
    judge("maximised", geo(), base, rounded=False, edged=False)

    place(200, 120, 1100, 700)
    if KWIN:
        vlib.kwin_script("workspace.slotWindowQuickTileLeft();")
    elif GNOME:
        tap("super", "left")
    sleep(1.0)
    move(1500, 900)
    sleep(0.5)
    row("tiled: the window is at the left edge", geo()[0] == 0, geo())
    judge("tiled", geo(), base)

    place(100, 100, 1100, 700)
    names = page.eval(f"[...document.querySelectorAll('{items}')].map(e=>e.textContent.trim())")
    click(*centre(page, items, names.index("Help")))
    r = page.eval("(()=>{const e=[...document.querySelectorAll('[role=menu] [role^=menuitem]')]"
                  ".find(e=>e.textContent.includes('About'));const r=e.getBoundingClientRect();"
                  "return [r.x+r.width/2,r.y+r.height/2]})()")
    click(geo()[0] + r[0], geo()[1] + r[1])
    sleep(2)
    place(20, 120, 600, 600)
    about = next(w for w in windows() if "About" in w["title"])
    if KWIN:
        kwin_window(about["id"], "const g = w.frameGeometry; w.frameGeometry = {x: 750, y: 200, width: g.width, height: g.height};"
                    " workspace.activeWindow = w;")
    else:
        js(f"const m=global.get_window_actors().map(a=>a.meta_window).find(m=>m.get_id()==={about['id']});"
           "const g=m.get_frame_rect();m.move_resize_frame(false,750,200,g.width,g.height);m.activate(0)")
    sleep(0.8)
    move(5, 5)
    sleep(0.5)
    judge("about", frame_of("About"), base)

    # the probe has to be able to see a shadow: a decorated window of the same session must change pixels outside it
    argv = ["kdialog", "--title", "Control", "--msgbox", "shadow control"] if KWIN else ["python3", "-c", CONTROL]
    proc = subprocess.Popen(argv, env=dict(os.environ, GDK_BACKEND="x11" if X11 else "wayland"))
    sleep(3)
    for w in windows():
        if w["title"] not in ("Control", "Backdrop"):
            if KWIN:
                kwin_window(w["id"], "w.minimized = true;")
            else:
                js(f"global.get_window_actors().map(a=>a.meta_window).find(m=>m.get_id()==={w['id']}).minimize()")
    sleep(1)
    move(5, 500)
    _, _, changed, _ = probe("control", frame_of("Control"), base)
    row("control: the probe sees a decorated window's shadow", "info", f"{len(changed)} changed points {changed[:6]}")
    proc.kill()


def main():
    start_desktop()
    if "--look" in FLAGS:
        backdrop = subprocess.Popen(["python3", "-c", STRIPES], env=dict(os.environ, GDK_BACKEND="x11" if X11 else "wayland"))
        sleep(3)
        move(5, 5)
        base = load(shot("base"))
        if KWIN:
            row("output scale", abs(scale(base) - float(os.environ["VD_SCALE"])) < 0.01, scale(base))
        proc, page = start_app()
        row("initial window", "info", win())
        try:
            look(page, base)
        finally:
            backdrop.kill()
            os.killpg(proc.pid, 15)
        return
    if "--control-first" in FLAGS:
        # rules out "the first window after the shell starts" as the cause of a modifier+drag failure
        control()
    proc, page = start_app()
    w = win()
    row("opened without a dialog", not page.eval("!!document.querySelector('[role=dialog]')"), w["title"])
    if GNOME and X11:
        # Mutter sets this on a window that was mapped decorated, which also loses it the Super+drag grabs
        prop = sh("xprop", "-name", w["title"], "_MUTTER_NEEDS_FRAME")
        row("mapped without a frame", "not found" in prop, prop.strip())
    size = page.eval("({inner:[innerWidth,innerHeight],dpr:devicePixelRatio,"
                     "dark:matchMedia('(prefers-color-scheme: dark)').matches,"
                     "bg:getComputedStyle(document.querySelector('.titlebar')).backgroundColor})")
    row("initial window", "info", {**w, **size})
    shot("start")
    if "--relaunch" in FLAGS:
        place(300, 100, 1000, 600)
        row("size before close", "info", geo())
        for n in (2, 3):
            move(5, 500)  # a new virtual pointer can lose its first events
            sleep(1)
            click(*centre(page, "[aria-label=Close]"))
            proc.wait(10)
            vlib.wait_for(lambda: not vlib.inspector_targets(), 20)
            proc, page = start_app()
            row(f"size on launch {n}", near(geo()[2:], (1000, 600), 0), geo())
        return
    if "--start" in FLAGS:
        return
    if "--repeat-super" in FLAGS:
        modifier_keys()
        control()
        print("-- after the control window came and went", flush=True)
        modifier_keys()
        x, y, w, h = geo()
        click(*bar_point(), count=2)
        click(*bar_point(), count=2)
        print("-- after maximise and restore", flush=True)
        modifier_keys()
        return
    for step in (lambda: menus(page), border, resizes, lambda: buttons_and_drag(page), snap, modifier_keys, control):
        try:
            step()
        except Exception:
            row("harness error", "ERROR", traceback.format_exc()[-800:])
    place()
    click(*centre(page, "[aria-label=Minimise]"))
    row("button: minimise", win()["min"], win()["min"])
    place()
    if GNOME:
        js(f"global.get_window_actors().map(a=>a.meta_window).find(m=>m.get_id()==={win()['id']}).unminimize()")
    cx, cy = centre(page, "[aria-label=Close]")
    click(cx, cy)
    sleep(2)
    row("button: close", proc.poll() is not None, f"exit {proc.poll()}")


try:
    main()
except Exception:
    row("harness error", "ERROR", traceback.format_exc()[-1500:])
