#!/bin/bash
S=/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-b093a873-f41f40fc81ea8a1c/e58bd85c-c0c2-478c-9510-1abfeda5b78c/scratchpad; VD=$S/vd; FI=$S/fi/fi; O=$OUT
exec 2>>$O/task.err
geo(){ n=g$RANDOM; id=$(busctl --user call org.kde.KWin /Scripting org.kde.kwin.Scripting loadScript ss $VD/geo.js $n | awk '{print $2}'); busctl --user call org.kde.KWin /Scripting/Script$id org.kde.kwin.Script run >/dev/null; sleep .3; echo "## $1" >> $O/log; echo "## $1" >> $O/geo; grep -a GEO $O/kwin.log | tail -1 >> $O/geo; }
act(){ busctl --user call org.kde.kglobalaccel /component/kwin org.kde.kglobalaccel.Component invokeShortcut s "$1" >/dev/null; sleep .8; }
shot(){ spectacle -b -n -f -o $O/$1.png; sleep .3; }
$S/probe/target/debug/chrome-probe >> $O/log 2>&1 &
for i in $(seq 60); do grep -q ready $O/log && break; sleep .5; done; sleep 1
geo start; shot 1-start
$FI drag 700 268 560 168; sleep .3; geo after-drag
$FI m 600 168 dc; sleep 1; geo dblclick-max; shot 3-max
$FI m 600 15 dc; sleep 1; geo dblclick-restore
$FI m 1200 900; $FI drag 600 168 1 400; sleep 1; geo left-snap; shot 4-snap
$FI drag 300 15 700 300; sleep .6; geo drag-off-snap
echo "-- keys" >> $O/log; $FI m 700 450 c kd 56 ku 56 s 200 kd 56 kd 33 ku 33 ku 56 s 200 kd 68 ku 68; sleep .3
act "Window Maximize"; geo shortcut-max
act "Window Maximize"; geo shortcut-restore
act "Window Quick Tile Right"; geo quick-tile-right; shot 5-tile
act "Window Fullscreen"; geo fullscreen
echo DONE >> $O/log
