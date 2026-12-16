#!/bin/bash
O=$OUT; LOG=$O/log; exec 2>>$O/task.err
export GDK_BACKEND=x11
shot(){ spectacle -b -n -f -o $O/$1.png; sleep .4; }
k(){ xdotool key --clearmodifiers "$@"; sleep .7; }
$APP "$P" > $O/app.log 2>&1 &
for i in $(seq 60); do sleep .5; W=$(xdotool search --name '^Book$' 2>/dev/null | head -1); [ -n "$W" ] && break; done
echo "win=$W" > $LOG; sleep 4
eval $(xdotool getwindowgeometry --shell $W); echo "geom $X,$Y ${WIDTH}x${HEIGHT}" >> $LOG
xdotool windowfocus $W 2>/dev/null
# fresh window, pointer parked outside the app
xdotool mousemove 1500 900; sleep .3
shot a0-fresh
# open Chapter 1 and put the caret in the editor
xdotool mousemove $((X+75)) $((Y+95)) click 1; sleep 1
xdotool mousemove $((X+600)) $((Y+250)) click 1; sleep .5
xdotool type --delay 80 "hello"; sleep .6
xdotool mousemove 1500 900; sleep .4
shot a1-editor-focused
k F10; shot a2-f10-once
k Down; shot a3-down
k Escape; shot a4-escape
k F10; shot a5-f10-toggle-off
xdotool type --delay 80 "Z"; sleep .6; shot a6-typed-after-off
k F10; shot a7-f10-enters-again
echo done >> $LOG
