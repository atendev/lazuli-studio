#!/bin/sh
# usage: VD=<empty scratch dir> [SOCKET=wl-<ticket>] ./run.sh <task.sh> [seconds]
# Runs task.sh in a virtual KWin with fcitx5 and Mozc. fakekey.py types into that session only.
# Task: python3 fakekey.py click:600,400 type:nihongo space enter ctrl+backspace sleep:1.5
: "${VD:?set VD to a scratch directory}"
mkdir -p "$VD/config/fcitx5" "$VD/data" "$VD/cache" "$VD/state" "$VD/home"
printf '[Groups/0]\nName=Default\nDefault Layout=us\nDefaultIM=mozc\n\n[Groups/0/Items/0]\nName=keyboard-us\n\n[Groups/0/Items/1]\nName=mozc\n\n[GroupOrder]\n0=Default\n' > "$VD/config/fcitx5/profile"
printf '[Behavior]\nActiveByDefault=True\nShareInputState=All\n' > "$VD/config/fcitx5/config"
env -u WAYLAND_DISPLAY -u DISPLAY -u KDE_FULL_SESSION -u GTK_IM_MODULE -u QT_IM_MODULE \
  HOME="$VD/home" XMODIFIERS=@im=fcitx KWIN_WAYLAND_NO_PERMISSION_CHECKS=1 \
  XDG_CONFIG_HOME="$VD/config" XDG_DATA_HOME="$VD/data" XDG_CACHE_HOME="$VD/cache" XDG_STATE_HOME="$VD/state" \
  dbus-run-session -- timeout -k 5 "${2:-40}" kwin_wayland --virtual --socket "${SOCKET:-wl-059-try}" \
  --width 1600 --height 1000 --no-lockscreen --inputmethod /usr/bin/fcitx5 "$1"
