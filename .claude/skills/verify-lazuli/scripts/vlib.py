"""Helpers for the verify-lazuli rows. Standard library only (plus ffmpeg and spectacle on PATH).

Everything here talks to the private virtual KWin session that vd.sh starts: input goes in through
KWin's fake-input Wayland protocol on the session's own socket (never uinput), pictures come from
spectacle, window geometry from KWin scripts, and page state from WebKit's remote inspector
(read-only: it finds elements and reads values, it never clicks or types).
"""
import base64, json, os, re, shutil, signal, socket, struct, subprocess, sys, time, urllib.request

OUT = os.environ.get("OUT", "/tmp/verify-lazuli-out")
VD = os.environ.get("VD", "/tmp/verify-lazuli-vd")
SHOTS = os.path.join(OUT, "shots")
os.makedirs(SHOTS, exist_ok=True)


def sleep(s):
    time.sleep(s)


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


# ---------------------------------------------------------------- results
class Results:
    """One JSON line per row result. status: pass | fail | blocked | na. 'blocked' means it ran but could not be judged."""

    def __init__(self, path=None):
        self.path = path or os.path.join(OUT, "results.jsonl")

    def add(self, row, status, how, detail="", evidence=()):
        rec = dict(row=str(row), status=status, how=how, detail=detail,
                   evidence=[os.path.relpath(e, OUT) if os.path.isabs(e) and e.startswith(OUT) else e for e in evidence])
        with open(self.path, "a") as f:
            f.write(json.dumps(rec) + "\n")
        log(f"ROW {row}: {status.upper()} - {detail[:160]}")
        return status == "pass"


R = Results()


def check(row, cond, how, ok_detail, fail_detail, evidence=()):
    return R.add(row, "pass" if cond else "fail", how, ok_detail if cond else fail_detail, evidence)


# ---------------------------------------------------------------- screenshots and pixels
def shot(name):
    """Full-screen capture of the virtual output. Returns the file path."""
    path = os.path.join(SHOTS, name if name.endswith(".png") else name + ".png")
    if os.path.exists(path):
        os.remove(path)
    subprocess.run(["spectacle", "-b", "-n", "-f", "-o", path], check=True, capture_output=True, timeout=30)
    for _ in range(50):
        if os.path.exists(path) and os.path.getsize(path) > 1000:
            break
        sleep(0.1)
    sleep(0.1)
    return path


def region(path, x, y, w, h):
    """Raw RGBA bytes of a rectangle of a PNG (ffmpeg crop). Returns (w, h, bytes)."""
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-vf", f"crop={w}:{h}:{x}:{y}", "-f", "rawvideo", "-pix_fmt", "rgba", "-"]
    data = subprocess.run(cmd, check=True, capture_output=True, timeout=60).stdout
    return w, h, data


def pixel(path, x, y):
    _, _, d = region(path, x, y, 1, 1)
    return tuple(d[:4])


def size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    return struct.unpack(">II", head[16:24])


def count_colour(path, x, y, w, h, pred):
    """How many pixels in the rectangle satisfy pred(r, g, b)."""
    _, _, d = region(path, x, y, w, h)
    n = 0
    for i in range(0, len(d), 4):
        if pred(d[i], d[i + 1], d[i + 2]):
            n += 1
    return n


def is_red(r, g, b):
    return r > 170 and g < 90 and b < 90


def bbox_of(path, x, y, w, h, pred):
    """Bounding box (x0, y0, x1, y1), in screen coordinates, of pixels matching pred; None if there are none."""
    _, _, d = region(path, x, y, w, h)
    xs, ys = [], []
    for j in range(h):
        row = j * w * 4
        for i in range(w):
            k = row + i * 4
            if pred(d[k], d[k + 1], d[k + 2]):
                xs.append(i)
                ys.append(j)
    if not xs:
        return None
    return (x + min(xs), y + min(ys), x + max(xs), y + max(ys))


# ---------------------------------------------------------------- fake input (KWin, this session only)
KEYS = {}
for i, c in enumerate("qwertyuiop"):
    KEYS[c] = 16 + i
for i, c in enumerate("asdfghjkl"):
    KEYS[c] = 30 + i
for i, c in enumerate("zxcvbnm"):
    KEYS[c] = 44 + i
for i, c in enumerate("1234567890"):
    KEYS[c] = 2 + i
KEYS.update({"space": 57, "enter": 28, "return": 28, "backspace": 14, "tab": 15, "esc": 1, "escape": 1,
             "ctrl": 29, "shift": 42, "alt": 56, "meta": 125, "super": 125,
             "home": 102, "end": 107, "pageup": 104, "pagedown": 109, "up": 103, "down": 108, "left": 105, "right": 106,
             "delete": 111, "insert": 110, "minus": 12, "equal": 13, "lbracket": 26, "rbracket": 27, "semicolon": 39,
             "apostrophe": 40, "grave": 41, "backslash": 43, "comma": 51, "period": 52, "slash": 53,
             "capslock": 58, "zenkaku": 85, "henkan": 92, "muhenkan": 94, "menu": 127})
for n in range(1, 11):
    KEYS[f"f{n}"] = 58 + n
KEYS["f11"] = 87
KEYS["f12"] = 88
PUNCT = {"-": ("minus", 0), "=": ("equal", 0), "[": ("lbracket", 0), "]": ("rbracket", 0), ";": ("semicolon", 0),
         "'": ("apostrophe", 0), "`": ("grave", 0), "\\": ("backslash", 0), ",": ("comma", 0), ".": ("period", 0),
         "/": ("slash", 0), "_": ("minus", 1), "+": ("equal", 1), "{": ("lbracket", 1), "}": ("rbracket", 1),
         ":": ("semicolon", 1), '"': ("apostrophe", 1), "~": ("grave", 1), "|": ("backslash", 1), "<": ("comma", 1),
         ">": ("period", 1), "?": ("slash", 1), "!": ("1", 1), "@": ("2", 1), "#": ("3", 1), "$": ("4", 1),
         "%": ("5", 1), "^": ("6", 1), "&": ("7", 1), "*": ("8", 1), "(": ("9", 1), ")": ("0", 1)}


def _s(x):
    b = x.encode() + b"\0"
    return struct.pack("=I", len(b)) + b + b"\0" * (-len(b) % 4)


class FakeInput:
    """KWin's org_kde_kwin_fake_input on this session's private socket. Refuses any other socket."""

    def __init__(self):
        disp = os.environ["WAYLAND_DISPLAY"]
        if not disp.startswith("wl-verify"):
            raise SystemExit("refusing: WAYLAND_DISPLAY %r is not the verify session socket" % disp)
        self.s = socket.socket(socket.AF_UNIX)
        self.s.connect(os.path.join(os.environ["XDG_RUNTIME_DIR"], disp))
        self.next, self.buf, self.globals = 2, b"", {}
        self.registry = self._new()
        self._send(1, 1, struct.pack("=I", self.registry))
        self._sync()
        name, ver = self.globals["org_kde_kwin_fake_input"]
        self.fi = self._new()
        self._send(self.registry, 0, struct.pack("=I", name) + _s("org_kde_kwin_fake_input") + struct.pack("=II", min(ver, 4), self.fi))
        self._send(self.fi, 0, _s("verify-lazuli") + _s("virtual session input"))
        self._sync()
        self.pos = (0, 0)

    def _new(self):
        self.next += 1
        return self.next - 1

    def _send(self, obj, op, payload=b""):
        self.s.sendall(struct.pack("=II", obj, ((8 + len(payload)) << 16) | op) + payload)

    def _read(self):
        while len(self.buf) < 8 or len(self.buf) < (struct.unpack("=I", self.buf[4:8])[0] >> 16):
            self.buf += self.s.recv(4096)
        obj, so = struct.unpack("=II", self.buf[:8])
        sz, op = so >> 16, so & 0xFFFF
        body, self.buf = self.buf[8:sz], self.buf[sz:]
        return obj, op, body

    def _sync(self):
        cb = self._new()
        self._send(1, 0, struct.pack("=I", cb))
        while True:
            obj, op, body = self._read()
            if obj == cb:
                return
            if obj == 1 and op == 0:
                raise SystemExit("wayland error %r" % body)
            if obj == self.registry and op == 0:
                name, n = struct.unpack("=II", body[:8])
                self.globals[body[8:8 + n - 1].decode()] = (name, struct.unpack("=I", body[-4:])[0])

    @staticmethod
    def _fixed(v):
        return struct.pack("=i", int(v * 256))

    def _key(self, code, state):
        self._send(self.fi, 10, struct.pack("=II", code, state))
        self._sync()
        sleep(0.04)

    def keydown(self, name):
        self._key(KEYS[name], 1)

    def keyup(self, name):
        self._key(KEYS[name], 0)

    def key(self, chord):
        """key('ctrl+shift+f') or key('f11'): press in order, release in reverse."""
        parts = chord.lower().split("+")
        for p in parts:
            self._key(KEYS[p], 1)
        for p in reversed(parts):
            self._key(KEYS[p], 0)
        sleep(0.12)

    def type(self, text, delay=0.03):
        """Type printable ASCII on a US layout."""
        for c in text:
            if c == " ":
                self.key("space")
            elif c == "\n":
                self.key("enter")
            elif c.isalpha() and c.isascii():
                self.key(("shift+" if c.isupper() else "") + c.lower())
            elif c.isdigit():
                self.key(c)
            else:
                name, shift = PUNCT[c]
                self.key(("shift+" if shift else "") + name)
            sleep(delay)

    def move(self, x, y):
        self._send(self.fi, 9, self._fixed(x) + self._fixed(y))
        self._sync()
        self.pos = (x, y)
        sleep(0.05)

    def button(self, which, state):
        self._send(self.fi, 2, struct.pack("=II", {"left": 272, "right": 273, "middle": 274}[which], state))
        self._sync()

    def click(self, x, y, which="left", count=1):
        self.move(x, y)
        sleep(0.15)
        for _ in range(count):
            self.button(which, 1)
            sleep(0.05)
            self.button(which, 0)
            sleep(0.08)
        sleep(0.15)

    def drag(self, x0, y0, x1, y1, steps=20, hold=0.3):
        self.move(x0, y0)
        sleep(0.2)
        self.button("left", 1)
        sleep(hold)
        for i in range(1, steps + 1):
            self.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps)
            sleep(0.03)
        sleep(hold)
        self.button("left", 0)
        sleep(0.3)

    def scroll(self, clicks):
        """Wheel clicks, positive = down. One click is 15 units of vertical axis."""
        for _ in range(abs(clicks)):
            self._send(self.fi, 3, struct.pack("=I", 0) + self._fixed(15 if clicks > 0 else -15))
            self._sync()
            sleep(0.02)


# ---------------------------------------------------------------- KWin scripting (windows)
def _bus(*args):
    return subprocess.run(["busctl", "--user", *args], capture_output=True, text=True, timeout=20)


_script_n = [0]


def kwin_script(js, wait=0.4):
    """Run a KWin script in this private session. Its print() lines come back through kwin.log."""
    _script_n[0] += 1
    name = f"verify{os.getpid()}_{_script_n[0]}"
    path = os.path.join(VD, name + ".js")
    mark = f"@@{name}@@"
    with open(path, "w") as f:
        f.write(js.replace("PRINT(", f'print("{mark}"+'))
    log_path = os.environ.get("KWIN_LOG") or os.path.join(OUT, "kwin.log")
    before = os.path.getsize(log_path) if os.path.exists(log_path) else 0
    r = _bus("call", "org.kde.KWin", "/Scripting", "org.kde.kwin.Scripting", "loadScript", "ss", path, name)
    sid = r.stdout.split()[-1] if r.returncode == 0 else None
    if sid is None:
        raise RuntimeError("loadScript failed: " + r.stderr)
    _bus("call", "org.kde.KWin", f"/Scripting/Script{sid}", "org.kde.kwin.Script", "run")
    sleep(wait)
    _bus("call", "org.kde.KWin", "/Scripting", "org.kde.kwin.Scripting", "unloadScript", "s", name)
    with open(log_path, errors="replace") as f:
        f.seek(before)
        text = f.read()
    return [l.split(mark, 1)[1].strip() for l in text.splitlines() if mark in l]


WINDOWS_JS = """
var out = [];
var list = workspace.windowList();
for (var i = 0; i < list.length; i++) {
  var w = list[i];
  out.push({id: String(w.internalId), caption: w.caption, cls: w.resourceClass, pid: w.pid, x: w.frameGeometry.x, y: w.frameGeometry.y,
            w: w.frameGeometry.width, h: w.frameGeometry.height, cx: w.clientGeometry.x, cy: w.clientGeometry.y, cw: w.clientGeometry.width,
            ch: w.clientGeometry.height, fs: w.fullScreen, min: w.minimized, noborder: w.noBorder, wl: w.waylandClient || false,
            type: w.windowType, active: workspace.activeWindow === w, out: w.output ? w.output.name : '', scale: w.output ? w.output.devicePixelRatio : 1});
}
PRINT(JSON.stringify(out));
"""


def windows():
    lines = kwin_script(WINDOWS_JS)
    return json.loads(lines[-1]) if lines else []


def find_window(match, timeout=20):
    """First window whose caption or class contains `match` (case-insensitive), waiting for it to appear."""
    end = time.time() + timeout
    while time.time() < end:
        for w in windows():
            if match.lower() in (w["caption"] + " " + w["cls"]).lower():
                return w
        sleep(0.5)
    return None


def set_geometry(win_id, x, y, w, h):
    kwin_script(f"""
var list = workspace.windowList();
for (var i = 0; i < list.length; i++) if (String(list[i].internalId) === "{win_id}") {{
  list[i].frameGeometry = {{x: {x}, y: {y}, width: {w}, height: {h}}};
}}
PRINT("done");
""")


def activate(win_id):
    kwin_script(f"""
var list = workspace.windowList();
for (var i = 0; i < list.length; i++) if (String(list[i].internalId) === "{win_id}") workspace.activeWindow = list[i];
PRINT("done");
""", wait=0.3)


# ---------------------------------------------------------------- WebKit remote inspector (read-only use)
class WS:
    def __init__(self, host, port, path):
        self.s = socket.create_connection((host, port), timeout=15)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET {path} HTTP/1.1\r\nHost: {host}:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.s.recv(4096)
        head, self.rest = buf.split(b"\r\n\r\n", 1)
        if b" 101 " not in head.split(b"\r\n")[0]:
            raise RuntimeError("websocket refused: " + head.decode(errors="replace")[:200])

    def _recv_n(self, n):
        while len(self.rest) < n:
            chunk = self.s.recv(65536)
            if not chunk:
                raise EOFError
            self.rest += chunk
        out, self.rest = self.rest[:n], self.rest[n:]
        return out

    def send(self, text):
        data = text.encode()
        mask = os.urandom(4)
        hdr = b"\x81"
        n = len(data)
        hdr += bytes([0x80 | n]) if n < 126 else (b"\xfe" + struct.pack(">H", n) if n < 65536 else b"\xff" + struct.pack(">Q", n))
        self.s.sendall(hdr + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def recv(self):
        msg = b""
        while True:
            b1, b2 = self._recv_n(2)
            ln = b2 & 0x7F
            if ln == 126:
                ln = struct.unpack(">H", self._recv_n(2))[0]
            elif ln == 127:
                ln = struct.unpack(">Q", self._recv_n(8))[0]
            payload = self._recv_n(ln)
            op = b1 & 0x0F
            if op == 8:
                raise EOFError
            if op in (1, 0):
                msg += payload
                if b1 & 0x80:
                    return msg.decode()

    def close(self):
        try:
            self.s.close()
        except OSError:
            pass


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


INSPECTOR_PORT = int(os.environ.get("VERIFY_INSPECTOR_PORT") or free_port())


def inspector_targets():
    try:
        html = urllib.request.urlopen(f"http://127.0.0.1:{INSPECTOR_PORT}/", timeout=3).read().decode()
    except Exception:
        return []
    out = []
    for m in re.finditer(r'<div class="targetname">(.*?)</div><div class="targeturl">(.*?)</div>.*?socket/(\d+)/(\d+)/WebPage', html):
        out.append(dict(name=m.group(1), url=m.group(2), page=int(m.group(3)), conn=int(m.group(4))))
    return out


class Page:
    """One webview. eval(js) returns the JSON-able value of an expression (a Promise is awaited)."""

    def __init__(self, page_id, conn=1):
        self.ws = WS("127.0.0.1", INSPECTOR_PORT, f"/socket/{page_id}/{conn}/WebPage")
        self.n = 0
        self.target = None
        self.events = []
        while self.target is None:
            m = json.loads(self.ws.recv())
            if m.get("method") == "Target.targetCreated":
                self.target = m["params"]["targetInfo"]["targetId"]

    def eval(self, expr):
        self.n += 1
        mine = self.n
        self.ws.send(json.dumps({"id": mine + 10**6, "method": "Target.sendMessageToTarget", "params": {"targetId": self.target,
                       "message": json.dumps({"id": mine, "method": "Runtime.evaluate",
                                              "params": {"expression": expr, "returnByValue": True, "awaitPromise": True}})}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("method") == "Target.dispatchMessageFromTarget":
                inner = json.loads(m["params"]["message"])
                if inner.get("id") == mine:
                    if "error" in inner:
                        raise RuntimeError(json.dumps(inner["error"]))
                    res = inner["result"]
                    if res.get("wasThrown"):
                        raise RuntimeError("page threw: " + json.dumps(res["result"]))
                    return res["result"].get("value")

    def rect(self, selector, index=0):
        """Bounding box of the first element matching a CSS selector, in page CSS pixels."""
        return self.eval(
            f"(()=>{{const e=document.querySelectorAll({json.dumps(selector)})[{index}];if(!e)return null;"
            f"const r=e.getBoundingClientRect();return {{x:r.x,y:r.y,w:r.width,h:r.height}}}})()")

    def close(self):
        self.ws.close()


# ---------------------------------------------------------------- the app
class App:
    """Launches the AppImage (or a raw binary) inside the private session and keeps handles on its windows."""

    def __init__(self, binary, project=None, data=None, env=None, args=None, name="lazuli", prefix=None):
        self.binary, self.project, self.name = binary, project, name
        self.prefix = list(prefix or [])
        self.data = data or os.path.join(VD, "appdata")
        os.makedirs(self.data, exist_ok=True)
        self.env = dict(os.environ)
        self.env.update({"LAZULI_DATA_DIR": self.data, "WEBKIT_INSPECTOR_HTTP_SERVER": f"127.0.0.1:{INSPECTOR_PORT}"})
        self.env.update(env or {})
        self.args = list(args or [])
        self.proc = None
        self.logf = None
        self._pages = {}

    def start(self, wait_page=True, timeout=30):
        wait_for(lambda: not inspector_targets(), 15)
        argv = self.prefix + [self.binary] + self.args + ([self.project] if self.project else [])
        self.logf = open(os.path.join(OUT, f"{self.name}.log"), "ab")
        self.proc = subprocess.Popen(argv, env=self.env, stdout=self.logf, stderr=self.logf, start_new_session=True)
        if wait_page:
            end = time.time() + timeout
            while time.time() < end:
                if inspector_targets():
                    break
                sleep(0.3)
            else:
                raise RuntimeError("no webview target appeared")
            sleep(1.0)
        return self

    def _open(self, t):
        key = (t["page"], t["conn"])
        pg = self._pages.get(key)
        if pg is None:
            pg = self._pages[key] = Page(t["page"], t["conn"])
            pg.title, pg.url = t["name"], t["url"]
        return pg

    def pages(self):
        """Every open webview, oldest first. Connections are cached: the inspector allows one client per page."""
        live = inspector_targets()
        keys = {(t["page"], t["conn"]) for t in live}
        for k in [k for k in self._pages if k not in keys]:
            self._pages.pop(k).close()
        return [self._open(t) for t in sorted(live, key=lambda t: t["page"])]

    def page(self, url_contains=None, index=-1, timeout=20):
        """One webview: the newest by default, or the index-th oldest; url_contains filters on title/url."""
        end = time.time() + timeout
        while time.time() < end:
            ts = [t for t in sorted(inspector_targets(), key=lambda t: t["page"])
                  if url_contains is None or url_contains in t["url"] or url_contains in t["name"]]
            if ts and (index >= 0 and len(ts) > index or index < 0):
                return self._open(ts[index])
            sleep(0.3)
        raise RuntimeError(f"no page matching {url_contains!r}")

    def alive(self):
        return self.proc is not None and self.proc.poll() is None

    def stop(self, grace=6):
        """Stop only the process group this object started."""
        for pg in self._pages.values():
            pg.close()
        self._pages = {}
        if self.proc is None:
            return
        if self.proc.poll() is None:
            try:
                os.killpg(self.proc.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            end = time.time() + grace
            while time.time() < end and self.proc.poll() is None:
                sleep(0.2)
            if self.proc.poll() is None:
                try:
                    os.killpg(self.proc.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
        try:
            os.killpg(self.proc.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass
        self.proc = None
        sleep(0.5)


def wait_for(fn, timeout=10, every=0.25):
    end = time.time() + timeout
    while time.time() < end:
        v = fn()
        if v:
            return v
        sleep(every)
    return None
