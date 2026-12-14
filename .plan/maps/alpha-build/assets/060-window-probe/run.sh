#!/bin/bash
# run.sh <outdir> [ENV=..]
S=/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-b093a873-f41f40fc81ea8a1c/e58bd85c-c0c2-478c-9510-1abfeda5b78c/scratchpad; VD=$S/vd; O=$1; shift; rm -rf $O; mkdir -p $O
env -u WAYLAND_DISPLAY -u DISPLAY -u KDE_FULL_SESSION KWIN_WAYLAND_NO_PERMISSION_CHECKS=1 QT_FORCE_STDERR_LOGGING=1 QT_LOGGING_RULES="*.debug=false;kwin_scripting.debug=true;js.debug=true" \
 XDG_CONFIG_HOME=$VD/config XDG_DATA_HOME=$VD/data XDG_CACHE_HOME=$VD/cache XDG_STATE_HOME=$VD/state OUT=$O "$@" \
 timeout ${T:-45} dbus-run-session -- kwin_wayland --virtual --socket wl-chrome060 --width 1600 --height 1000 --no-lockscreen --xwayland $VD/task.sh > $O/kwin.log 2>&1

for p in $(pgrep -x kwin_wayland); do tr '\0' ' ' </proc/$p/cmdline | grep -q 'wl-chrome''060' && kill $p; done
