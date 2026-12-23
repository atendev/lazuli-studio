#!/usr/bin/env bash
# Run one task script inside an isolated virtual KWin session.
#   vd.sh <task-script> [task args...]
# Env: VD (session dir, default fresh mktemp), OUT (evidence dir), VD_W/VD_H/VD_SCALE (output size),
#      VD_TIMEOUT (seconds, default 600), VD_KWINRC (file appended to the private kwinrc),
#      VD_IM (input method server command, passed to --inputmethod).
# Safety: private D-Bus, private XDG dirs, unique socket, --no-global-shortcuts. Only the kwin_wayland
# this script started is ever signalled. Never touches the user's compositor, screen, lock or power settings.
set -u
task=$(realpath "$1"); shift
own_vd=""
if [ -z "${VD:-}" ]; then VD=$(mktemp -d /tmp/verify-lazuli-vd.XXXXXX); own_vd=1; fi; export VD
OUT=${OUT:-$VD/out}; export OUT
mkdir -p "$VD"/{config,data,cache,state,home,run} "$OUT"
rm -f "$VD/done"
TAG=${VD_TAG:+-$VD_TAG}
export KWIN_LOG="$OUT/kwin$TAG.log"
{
  printf '[Xwayland]\nXwaylandEisNoPrompt=true\n\n[Compositing]\nAnimationSpeed=0\n'
  [ -n "${VD_KWINRC:-}" ] && cat "$VD_KWINRC"
} > "$VD/config/kwinrc"
if [ -n "${VD_KDEGLOBALS:-}" ]; then cp "$VD_KDEGLOBALS" "$VD/config/kdeglobals"; else printf '[KDE]\nAnimationDurationFactor=0\n' > "$VD/config/kdeglobals"; fi
if [ -n "${VD_IM:-}" ]; then
  mkdir -p "$VD/config/fcitx5"
  printf '[Groups/0]\nName=Default\nDefault Layout=us\nDefaultIM=mozc\n\n[Groups/0/Items/0]\nName=keyboard-us\n\n[Groups/0/Items/1]\nName=mozc\n\n[GroupOrder]\n0=Default\n' > "$VD/config/fcitx5/profile"
  printf '[Behavior]\nActiveByDefault=True\nShareInputState=All\n' > "$VD/config/fcitx5/config"
fi
SOCK="wl-verify-$$-$RANDOM"
export VD_SOCK=$SOCK
launcher=""
# Stop everything this session started, on normal end, error, Ctrl-C or a TERM from an outer timeout:
# the compositor (not dumpable, so matched by this session's unique --socket value), the launcher's process group,
# then every helper (private dbus-daemon, portals, at-spi, fcitx5, the app) whose environment carries this
# session's unique VD_SOCK value. Never anything else, never by program name. Then the temp folder if we made it.
cleanup() {
  trap - EXIT
  trap '' INT TERM HUP
  local pid sig
  for sig in TERM KILL; do
    for pid in $(pgrep -u "$(id -u)" -f -- "--socket $SOCK"); do kill -"$sig" "$pid" 2>/dev/null; done
    [ -n "$launcher" ] && kill -"$sig" -- "-$launcher" 2>/dev/null
    for pid in $(grep -l -z -x "VD_SOCK=$SOCK" /proc/[0-9]*/environ 2>/dev/null | cut -d/ -f3); do
      # recheck the marker right before the kill: the scan's own grep and cut carry it too and may already be gone
      [ "$pid" = "$$" ] || ! grep -q -z -x "VD_SOCK=$SOCK" "/proc/$pid/environ" 2>/dev/null || kill -"$sig" "$pid" 2>/dev/null
    done
    [ "$sig" = TERM ] && sleep 1
  done
  [ -n "$launcher" ] && wait "$launcher" 2>/dev/null
  [ -n "$own_vd" ] && rm -rf "$VD"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP
real_runtime=${XDG_RUNTIME_DIR:-/run/user/$(id -u)}
args=(--virtual --socket "$SOCK" --width "${VD_W:-1600}" --height "${VD_H:-1000}" --scale "${VD_SCALE:-1}" --no-lockscreen --no-global-shortcuts --xwayland)
[ -n "${VD_IM:-}" ] && args+=(--inputmethod "$VD_IM")
quoted=$(printf " %q" "$@")
wrapper="$VD/wrapper.sh"
cat > "$wrapper" <<WEOF
#!/bin/sh
"$task"$quoted > "$OUT/task$TAG.log" 2>&1
echo \$? > "$VD/done"
WEOF
chmod +x "$wrapper"
env -u WAYLAND_DISPLAY -u DISPLAY -u KDE_FULL_SESSION -u DBUS_SESSION_BUS_ADDRESS -u SESSION_MANAGER \
  HOME="$VD/home" XDG_CONFIG_HOME="$VD/config" XDG_DATA_HOME="$VD/data" XDG_CACHE_HOME="$VD/cache" \
  XDG_STATE_HOME="$VD/state" XDG_RUNTIME_DIR="$real_runtime" XDG_CURRENT_DESKTOP=KDE XDG_SESSION_TYPE=wayland ${VD_IM:+XMODIFIERS=@im=fcitx} \
  VD="$VD" OUT="$OUT" KWIN_LOG="$KWIN_LOG" VD_SOCK="$SOCK" KWIN_WAYLAND_NO_PERMISSION_CHECKS=1 QT_LOGGING_RULES="kwin_scripting.debug=true" QT_LOGGING_TO_CONSOLE=1 \
  setsid dbus-run-session -- kwin_wayland "${args[@]}" "$wrapper" > "$KWIN_LOG" 2>&1 \
  &
launcher=$!
deadline=$((SECONDS + ${VD_TIMEOUT:-600}))
while [ ! -f "$VD/done" ] && [ $SECONDS -lt $deadline ] && kill -0 "$launcher" 2>/dev/null; do sleep 1; done
rc=$(cat "$VD/done" 2>/dev/null || echo timeout)
echo "$rc"
[ "$rc" = 0 ]
