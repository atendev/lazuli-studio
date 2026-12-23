#!/bin/sh
# Xwayland on the host's own virtual KWin (the container draws black corners there, the host does not).
# usage: .claude/skills/verify-lazuli/scripts/vd.sh <this file> <repo> <lazuli-desktop binary>   env: VD_KWINRC, OUT
# pictures: $OUT/{wayland-0,x11-0,x11-1}.png (the number is WEBKIT_DISABLE_DMABUF_RENDERER)
R=$1; BIN=$2
GDK_BACKEND=wayland python3 "$R/.claude/skills/verify-lazuli/scripts/backdrop.py" & BD=$!
sleep 2
mkdir -p "$VD/proj/.lazuli" "$VD/proj/Manuscript" "$VD/proj/Research"
echo '{"format":1,"labels":[],"statuses":[]}' > "$VD/proj/.lazuli/project.json"
echo '{"manuscript":[],"research":[],"trash":[],"missing":[]}' > "$VD/proj/.lazuli/binder.json"
for v in wayland:0 x11:0 x11:1; do
  b=${v%:*}; off=${v#*:}
  mkdir -p "$VD/data-$b-$off"
  GDK_BACKEND=$b WEBKIT_DISABLE_DMABUF_RENDERER=$off LAZULI_DATA_DIR="$VD/data-$b-$off" "$BIN" "$VD/proj" & APP=$!
  sleep 7
  spectacle -b -n -f -o "$OUT/$b-$off.png"
  kill $APP; wait $APP 2>/dev/null
done
kill $BD
