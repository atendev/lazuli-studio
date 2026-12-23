#!/usr/bin/env bash
# usage: run.sh <Lazuli.AppImage> [--out DIR] [--release-dir DIR] [group ...]
# Groups: setup text ime menus window binder edge dnd (default: all). Writes DIR/report.md, results.jsonl, shots/.
set -u
export PYTHONDONTWRITEBYTECODE=1
here=$(cd "$(dirname "$0")" && pwd)
bin=$(realpath "$1"); shift
out=""; rel=""; groups=()
while [ $# -gt 0 ]; do
  case "$1" in --out) out=$2; shift 2;; --release-dir) rel=$2; shift 2;; *) groups+=("$1"); shift;; esac
done
out=${out:-/tmp/verify-lazuli-$(date +%Y%m%d-%H%M%S)}; mkdir -p "$out"; out=$(realpath "$out")
vd=$(mktemp -d "${TMPDIR:-/tmp}/verify-lazuli-vd.XXXXXX")
child=""
on_exit() { [ -n "$child" ] && kill -TERM "$child" 2>/dev/null && wait "$child" 2>/dev/null; rm -rf "$vd"; }
trap on_exit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP
: > "$out/results.jsonl"
export VERIFY_BINARY="$bin" VERIFY_RELEASE_DIR="$rel" VERIFY_REPO="$(git -C "$here" rev-parse --show-toplevel)" OUT="$out" VD="$vd"
# the raw binary: usr/bin/lazuli-desktop out of the same AppImage, run through its own AppRun so the bundled libraries load
ex="$vd/extract"; mkdir -p "$ex"
# only an AppImage takes this flag: any other binary would ignore it and open on the real desktop
case "$bin" in *.AppImage) (cd "$ex" && "$bin" --appimage-extract >/dev/null 2>&1) || true ;; esac
[ -x "$ex/squashfs-root/AppRun" ] && export VERIFY_RAW_BINARY="$ex/squashfs-root/AppRun"
# the packaged binary: usr/bin/lazuli-desktop from the .deb, which runs on the host's own WebKitGTK
deb=$(ls "$rel"/*.deb 2>/dev/null | head -1)
if [ -n "$deb" ]; then mkdir -p "$vd/deb" && (cd "$vd/deb" && ar x "$deb" && tar xf data.tar.* 2>/dev/null) && export VERIFY_DEB_BINARY="$vd/deb/usr/bin/lazuli-desktop"; fi
[ ${#groups[@]} -eq 0 ] && groups=(setup text ime menus window binder edge dnd obsidian dialect)
rc=0
for g in "${groups[@]}"; do
  # one fresh compositor per group: fcitx5 must only run for the ime group, a crash stays inside its group
  im=""; [ "$g" = ime ] && im=/usr/bin/fcitx5
  kw=""; kg=""
  if [ "$g" = edge ]; then
    # a read-only copy of the user's own look: effect plugins (not their tiling scripts), decoration theme, colours
    kw="$vd/kwinrc.user"; python3 "$here/usersettings.py" > "$kw" || kw=""; [ -f "$HOME/.config/kdeglobals" ] && kg="$HOME/.config/kdeglobals"
  fi
  VD_TAG=$g VD_IM=$im VD_KWINRC=$kw VD_KDEGLOBALS=$kg "$here/vd.sh" "$here/session.py" "$g" &
  child=$!; wait "$child" || rc=1; child=""
done
python3 "$here/report.py" "$out" > "$out/report.md"
echo "report: $out/report.md (vd exit $rc)"
