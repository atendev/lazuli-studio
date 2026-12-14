#!/bin/bash
VD=/tmp/claude-1000/-home-aten--t3-worktrees-lazuli-studio-t3-e0b8d569-26305c38be5db214/addd209f-1285-47cd-8a2f-bcfb71ec6df4/scratchpad/vd; O=$1; shift; mkdir -p $O
env -u WAYLAND_DISPLAY -u DISPLAY -u KDE_FULL_SESSION KWIN_WAYLAND_NO_PERMISSION_CHECKS=1 QT_FORCE_STDERR_LOGGING=1 QT_LOGGING_RULES="*.debug=false;kwin_scripting.debug=true;js.debug=true" \
 XDG_CONFIG_HOME=$VD/config XDG_DATA_HOME=$VD/data XDG_CACHE_HOME=$VD/cache XDG_STATE_HOME=$VD/state OUT=$O "$@" \
 timeout ${T:-40} dbus-run-session -- kwin_wayland --virtual --socket wl-chrome060-g2 --width 1600 --height 1000 --no-lockscreen --xwayland $VD/task.sh > $O/kwin.log 2>&1
