#!/bin/bash
S=/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-e0b8d569-26305c38be5db214/addd209f-1285-47cd-8a2f-bcfb71ec6df4/scratchpad; VD=$S/vd; FI=$S/fi/fi; O=$OUT
exec 2>>$O/task.err
geo(){ n=g$RANDOM; id=$(busctl --user call org.kde.KWin /Scripting org.kde.kwin.Scripting loadScript ss $VD/geo.js $n | awk '{print $2}'); busctl --user call org.kde.KWin /Scripting/Script$id org.kde.kwin.Script run >/dev/null; sleep .3; echo "## $1" >> $O/log; echo "## $1" >> $O/geo; grep -a GEO $O/kwin.log | tail -1 >> $O/geo; }
act(){ busctl --user call org.kde.kglobalaccel /component/kwin org.kde.kglobalaccel.Component invokeShortcut s "$1" >/dev/null; sleep .8; }
shot(){ spectacle -b -n -f -o $O/$1.png; sleep .3; }
if [ -n "$BACKDROP" ]; then
  $S/chrome-probe > $O/back.log 2>&1 & sleep 3; $FI m 1131 269 c; sleep 1.5
  $S/chrome-probe > $O/log 2>&1 & sleep 3; shot look; sleep 1; echo DONE >> $O/log; exit
fi
$S/chrome-probe >> $O/log 2>&1 &
for i in $(seq 60); do grep -q ready $O/log && break; sleep .5; done; sleep 1
geo start
$FI drag 1199 749 1099 649; sleep .6; geo corner-resize
$FI drag 700 251 700 201; sleep .6; geo top-resize
$FI drag 401 400 351 400; sleep .6; geo left-resize
$FI m 600 219 rc; sleep .6; geo right-click-bar; shot rightclick
$FI kd 1 ku 1; sleep .3
X=$(grep -a GEO $O/kwin.log | tail -1 | sed 's/.*frame=\([0-9,]*\).*/\1/'); IFS=, read x y w h <<< "$X"
$FI m $((x+w-69)) $((y+19)) c; sleep 1; geo max-button
$FI m 1531 19 c; sleep 1; geo max-button-again
$FI m $((x+w-115)) $((y+19)) c; sleep 1; geo min-button
act "Walk Through Windows"; geo alt-tab
X=$(grep -a GEO $O/kwin.log | tail -1 | sed 's/.*frame=\([0-9,]*\).*/\1/'); IFS=, read x y w h <<< "$X"
$FI m $((x+w-23)) $((y+19)) c; sleep 1; geo close-button; pgrep -f "$S/chrome-probe" >/dev/null && echo "still running" >> $O/log || echo "process gone" >> $O/log
echo DONE >> $O/log
