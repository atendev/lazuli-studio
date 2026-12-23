#!/bin/bash
# Inside the container: a virtual KWin (verify-lazuli's vd.sh) wearing a copy of the user's effects, decoration and
# colours in /tmp/user, then drive.py in it. usage: kwin.sh <light|dark> [drive.py flags] [--scale=N] [--krohnkite]
set -eu
THEME=$1; shift
scale=1 tiling= flags=()
for f in "$@"; do
  case $f in --scale=*) scale=${f#*=} ;; --krohnkite) tiling=1 ;; *) flags+=("$f") ;; esac
done
export VD=/tmp/vd OUT=/out VD_SCALE=$scale VD_W=1600 VD_H=1000 VD_TIMEOUT=300
mkdir -p $VD/data
cp -r /tmp/user/.local/share/. $VD/data/
HOME=/tmp/user python3 -I /src/.claude/skills/verify-lazuli/scripts/usersettings.py > /tmp/kwinrc.user
[ -z "$tiling" ] || printf '[Plugins]\nkrohnkiteEnabled=true\n' >> /tmp/kwinrc.user
cp /tmp/kwinrc.user /out/kwinrc.used
rc=0
export XDG_CONFIG_DIRS=/tmp/user/.config/kdedefaults:/etc/xdg  # the global theme layer, as in a Plasma session
VD_KWINRC=/tmp/kwinrc.user VD_KDEGLOBALS=/tmp/user/.config/kdeglobals /src/.claude/skills/verify-lazuli/scripts/vd.sh \
  "$(command -v python3)" -I /src/.plan/maps/alpha-build/assets/070-chrome-check/drive.py kwin "$THEME" --look "${flags[@]}" || rc=$?
chmod -R a+rwX /out/* || true  # so the host user can delete the output
exit $rc
