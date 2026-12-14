import os, socket, struct, sys, time

class Wl:
    def __init__(self):
        path = os.path.join(os.environ["XDG_RUNTIME_DIR"], os.environ["WAYLAND_DISPLAY"])
        if not os.environ["WAYLAND_DISPLAY"].startswith("wl-0"):
            raise SystemExit("refusing: not the virtual session socket")
        self.s = socket.socket(socket.AF_UNIX)
        self.s.connect(path)
        self.next = 2
        self.buf = b""
        self.globals = {}
    def new(self):
        self.next += 1
        return self.next - 1 + 0
    def send(self, obj, op, payload=b""):
        self.s.sendall(struct.pack("=II", obj, ((8 + len(payload)) << 16) | op) + payload)
    def read(self):
        while len(self.buf) < 8 or len(self.buf) < (struct.unpack("=I", self.buf[4:8])[0] >> 16):
            self.buf += self.s.recv(4096)
        obj, so = struct.unpack("=II", self.buf[:8])
        size, op = so >> 16, so & 0xFFFF
        body, self.buf = self.buf[8:size], self.buf[size:]
        return obj, op, body
    def sync(self):
        cb = self.new()
        self.send(1, 0, struct.pack("=I", cb))
        while True:
            obj, op, body = self.read()
            if obj == cb:
                return
            if obj == 1 and op == 0:
                raise SystemExit("wayland error %r" % body)
            if obj == self.registry and op == 0:
                name, n = struct.unpack("=II", body[:8])
                iface = body[8:8 + n - 1].decode()
                ver = struct.unpack("=I", body[-4:])[0]
                self.globals[iface] = (name, ver)

def s(x):
    b = x.encode() + b"\0"
    return struct.pack("=I", len(b)) + b + b"\0" * (-len(b) % 4)

wl = Wl()
wl.registry = wl.new()
wl.send(1, 1, struct.pack("=I", wl.registry))
wl.sync()
name, ver = wl.globals["org_kde_kwin_fake_input"]
ver = min(ver, 4)
fi = wl.new()
wl.send(wl.registry, 0, struct.pack("=I", name) + s("org_kde_kwin_fake_input") + struct.pack("=II", ver, fi))
wl.send(fi, 0, s("lazuli-test") + s("virtual session keys"))
wl.sync()

KEYS = dict(zip("qwertyuiop", range(16, 26)))
KEYS.update(zip("asdfghjkl", range(30, 39)))
KEYS.update(zip("zxcvbnm", range(44, 51)))
KEYS.update({"space": 57, "enter": 28, "backspace": 14, "ctrl": 29, "shift": 42, "esc": 1, "tab": 15, "end": 107, "home": 102, "f2": 60, "left": 105, "right": 106, "up": 103, "down": 108})

def key(code, state):
    wl.send(fi, 10, struct.pack("=II", code, state))
    wl.sync()
    time.sleep(0.05)

def fixed(v):
    return struct.pack("=i", int(v * 256))

for step in sys.argv[1:]:
    if step.startswith("type:"):
        for c in step[5:]:
            key(KEYS["space" if c == " " else c], 1); key(KEYS["space" if c == " " else c], 0)
    elif step.startswith("sleep:"):
        time.sleep(float(step[6:]))
    elif step.startswith("dclick:"):
        x, y = map(float, step[7:].split(","))
        wl.send(fi, 9, fixed(x) + fixed(y)); wl.sync(); time.sleep(0.2)
        for state in (1, 0, 1, 0):
            wl.send(fi, 2, struct.pack("=II", 272, state)); wl.sync(); time.sleep(0.05)
    elif step.startswith("click:"):
        x, y = map(float, step[6:].split(","))
        wl.send(fi, 9, fixed(x) + fixed(y)); wl.sync(); time.sleep(0.2)
        wl.send(fi, 2, struct.pack("=II", 272, 1)); wl.sync(); time.sleep(0.05)
        wl.send(fi, 2, struct.pack("=II", 272, 0)); wl.sync(); time.sleep(0.2)
    else:
        parts = step.split("+")
        for p in parts:
            key(KEYS[p], 1)
        for p in reversed(parts):
            key(KEYS[p], 0)
    time.sleep(0.15)
