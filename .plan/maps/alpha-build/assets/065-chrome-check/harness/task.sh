#!/bin/bash
# runs inside the private KWin session. env: OUT S BACKEND SCALE
O=$OUT; FI=$S/fi/fi; exec 2>>$O/task.err; LOG=$O/log
APP=/home/aten/.t3/worktrees/lazuli-studio/t3-ca07fcdc-38a01d49f739a5c3/target/debug/lazuli-desktop
if [ "$BACKEND" = x11 ]; then export GDK_BACKEND=x11; fi
echo "backend=$BACKEND scale=$SCALE" > $LOG
{ kscreen-doctor output.Virtual-0.scale.$SCALE >/dev/null 2>&1; sleep 2; echo "output: $(kscreen-doctor -o | sed "s/\x1b\[[0-9;]*m//g" | grep -E "Geometry|Scale" | tr "\n\t" "  ")" >> $LOG; }
geo(){ n=g$RANDOM; id=$(busctl --user call org.kde.KWin /Scripting org.kde.kwin.Scripting loadScript ss $S/vd/geo.js $n | awk '{print $2}'); busctl --user call org.kde.KWin /Scripting/Script$id org.kde.kwin.Script run >/dev/null; sleep .4; echo "## $1: $(grep -a 'GEO Lazuli' $O/kwin.log | tail -1 | sed 's/^js: GEO Lazuli //')" >> $LOG; }
c(){ awk -v k=${K:-1} -v v=$1 'BEGIN{printf "%d", v*k}'; }
fr(){ X=$(grep -a 'GEO Lazuli' $O/kwin.log | tail -1 | sed 's/.*frame=\([0-9,-]*\) .*/\1/'); IFS=, read x y w h <<< "$X"; }
shot(){ spectacle -b -n -f -o $O/$1.png; sleep .3; }
$APP > $O/app.log 2>&1 & APID=$!
for i in $(seq 40); do sleep .5; n=g$RANDOM; id=$(busctl --user call org.kde.KWin /Scripting org.kde.kwin.Scripting loadScript ss $S/vd/geo.js $n | awk '{print $2}'); busctl --user call org.kde.KWin /Scripting/Script$id org.kde.kwin.Script run >/dev/null; sleep .3; grep -aq 'GEO Lazuli' $O/kwin.log && break; done
sleep 3
geo start; fr; shot start; echo "x11-windows: $(xdotool search --name Lazuli 2>&1 | head -3 | tr "\n" " ") DISPLAY=$DISPLAY" >> $LOG
BY=$((y+$(c 19)))
# menus first, from a fresh window
$FI kd 56 ku 56; sleep .6; shot m1-alt-alone
$FI kd 1 ku 1; sleep .4; shot m2-escape-after-alt
$FI m $((x+$(c 22))) $BY c; sleep .8; shot m3-file-click
$FI m $((x+$(c 64))) $BY; sleep .6; shot m4-hover-edit
$FI kd 1 ku 1; sleep .5; shot m5-escape
$FI kd 68 ku 68; sleep .6; shot m6-f10
$FI kd 108 ku 108; sleep .6; shot m7-f10-down
$FI kd 1 ku 1; sleep .4; $FI kd 1 ku 1; sleep .4
$FI kd 56 kd 33 ku 33 ku 56; sleep .6; shot m8-alt-f
$FI kd 1 ku 1; sleep .4
# NOTE: the next line lacks the $FI prefix, so the click never ran in the recorded runs
 m $((x+w/2)) $((y+400)) c; sleep .4
echo "frame0=$x,$y,$w,$h" >> $LOG
# 1 drag
$FI drag $((x+$(c 300))) $BY $((x+400)) $((BY+100)); sleep .8; geo drag-by-100,100; shot dragged
fr; BY=$((y+$(c 19)))
# 2 snap left edge
$FI drag $((x+$(c 300))) $BY 0 500; sleep 1; geo snap-left-edge; shot snapleft
fr; echo "snapped frame $x $y $w $h" >> $LOG
# drag off to restore
$FI drag $((x+$(c 300))) $(c 19) ${DOX:-700} ${DOY:-300}; sleep 1; geo drag-off-snap; shot dragoff
fr; BY=$((y+$(c 19)))
# 3 resize edges
$FI drag $((x+w-3)) $((y+h-3)) $((x+w+97)) $((y+h+97)); sleep .8; geo resize-bottom-right-+100; 
fr; $FI drag $((x+w/2)) $((y+2)) $((x+w/2)) $((y-48)); sleep .8; geo resize-top-edge-up50
fr; $FI drag $((x+2)) $((y+h/2)) $((x-48)) $((y+h/2)); sleep .8; geo resize-left-edge-left50
fr; $FI drag $((x+2)) $((y+2)) $((x+52)) $((y+52)); sleep .8; geo resize-top-left-corner-in50
fr; $FI drag $((x+w-2)) $((y+h/2)) $((x+w-52)) $((y+h/2)); sleep .8; geo resize-right-edge-in50
fr; $FI drag $((x+w/2)) $((y+h-2)) $((x+w/2)) $((y+h-52)); sleep .8; geo resize-bottom-edge-in50
shot resized
fr; BY=$((y+$(c 19)))
# 5 buttons
fr; $FI m $((x+w-$(c 64))) $BY c; sleep 1; geo max-button; shot maximised
fr; BY=$((y+$(c 19))); $FI m $((x+w-$(c 64))) $BY c; sleep 1; geo max-button-again-restore; shot restored
fr; BY=$((y+$(c 19))); $FI dc 2>/dev/null; $FI m $((x+$(c 300))) $BY dc; sleep 1; geo dblclick-bar-max; shot dblmax
fr; BY=$((y+$(c 19))); $FI m $((x+$(c 300))) $BY dc; sleep 1; geo dblclick-bar-restore
fr; BY=$((y+$(c 19))); $FI m $((x+w-$(c 106))) $BY c; sleep 1; geo min-button
echo "## before-close process: $(pgrep -f $APP | head -1)" >> $LOG
cat > $O/unmin.js <<'JS'
for (const w of workspace.windowList()) if (w.normalWindow) { w.minimized = false; workspace.activeWindow = w; }
JS
n=g$RANDOM; id=$(busctl --user call org.kde.KWin /Scripting org.kde.kwin.Scripting loadScript ss $O/unmin.js $n | awk '{print $2}'); busctl --user call org.kde.KWin /Scripting/Script$id org.kde.kwin.Script run >/dev/null; sleep 1; geo unminimised
fr; $FI m $((x+w-$(c 22))) $((y+$(c 19))) c; sleep 2
kill -0 $APID 2>/dev/null && echo "## close-button: still running" >> $LOG || echo "## close-button: process exited" >> $LOG
echo DONE >> $LOG
