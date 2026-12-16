#!/bin/bash
# usage: run.sh OUTDIR TASKSCRIPT   env: SCALE (default 1) BACKEND (wayland|x11) T (timeout)
S=/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-ca07fcdc-38a01d49f739a5c3/dbd93c47-0a87-4c92-bd7c-ab606c9f3409/scratchpad
VD=$S/vd; O=$1; TASK=$2; mkdir -p $O; rm -rf $O/data $O/cfg; mkdir -p $O/cfg; mkdir -p $O/data
env -u WAYLAND_DISPLAY -u DISPLAY -u KDE_FULL_SESSION KWIN_WAYLAND_NO_PERMISSION_CHECKS=1 QT_FORCE_STDERR_LOGGING=1 \
 QT_LOGGING_RULES="*.debug=false;kwin_scripting.debug=true;js.debug=true" \
 XDG_CONFIG_HOME=$O/cfg XDG_DATA_HOME=$VD/data XDG_CACHE_HOME=$VD/cache XDG_STATE_HOME=$VD/state OUT=$O S=$S \
 BACKEND=${BACKEND:-wayland} SCALE=${SCALE:-1} LAZULI_DATA_DIR=$O/data \
 timeout ${T:-90} dbus-run-session -- kwin_wayland --virtual --socket wl-chrome065 --scale 1 --width ${W:-1600} --height ${H:-1000} --no-lockscreen --xwayland $TASK > $O/kwin.log 2>&1
