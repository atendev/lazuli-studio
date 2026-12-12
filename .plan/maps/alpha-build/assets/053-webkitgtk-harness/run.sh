#!/bin/sh
# Runs one scenario against a built front end in real WebKitGTK, on a virtual KWin with its own D-Bus and config.
# usage: run.sh <scenario.py> [dist folder] [seconds]     GB=x11 for the X11 backend
# Needs kwin_wayland, python-gobject and webkit2gtk-4.1. It never touches the real desktop.
set -eu
S=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$S/../../../../.." && pwd); export S
export OUT=${OUT:-$(mktemp -d)} MOCK DIST CHAP
MOCK=$OUT/mock-ipc.js; CHAP=$OUT/chapter.md; DIST=${2:-$ROOT/apps/desktop/dist}; LOG=$OUT/out.log
(cd "$ROOT/apps/desktop" && bun build tests/e2e/mock-entry.ts --format=iife --outfile="$MOCK" >/dev/null)
(cd "$ROOT" && bun run scripts/make-chapter.ts "$CHAP" >/dev/null)
mkdir -p "$OUT/config" "$OUT/data" "$OUT/cache" "$OUT/state"
cat > "$OUT/task.sh" <<T
#!/bin/sh
GDK_BACKEND=${GB:-wayland} python3 "$S/harness.py" "$S/$1" > "$LOG" 2>&1
echo done >> "$LOG"
T
chmod +x "$OUT/task.sh"
env -u WAYLAND_DISPLAY -u DISPLAY -u KDE_FULL_SESSION XDG_CONFIG_HOME="$OUT/config" XDG_DATA_HOME="$OUT/data" \
  XDG_CACHE_HOME="$OUT/cache" XDG_STATE_HOME="$OUT/state" \
  timeout "${3:-150}" dbus-run-session -- kwin_wayland --virtual --socket wl-agent --width 1600 --height 1100 \
  --no-lockscreen --xwayland "$OUT/task.sh" > "$OUT/kwin.log" 2>&1 &
K=$!
while kill -0 $K 2>/dev/null; do grep -q '^done$' "$LOG" 2>/dev/null && break; sleep 0.5; done
kill $K 2>/dev/null || true
cat "$LOG"; echo "output in $OUT"
