#!/bin/bash
# Container entrypoint (root): system bus, a private Xorg on the dummy driver for X11 targets, then drive.py.
# usage: session.sh <gnome-wayland|gnome-x11|openbox|xfwm4|kwin> <drive.py args...>
set -u
TARGET=$1
mkdir -p /run/dbus /run/user/1234 /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix
id lz >/dev/null 2>&1 || useradd -m -u 1234 lz
chown 1234:1234 /run/user/1234 && chmod 700 /run/user/1234
rm -rf /run/systemd  # no logind in the container, so GNOME Shell must use its dummy login manager
dbus-daemon --system --fork
if [ "$TARGET" = kwin ]; then
  shift
  chmod 666 /dev/dri/renderD128  # the container's own device node
  cp -r /user /tmp/user && chown -R lz /tmp/user  # the mounts are unreadable to uid 1234
  chmod 777 /out
  exec runuser -u lz -- env XDG_RUNTIME_DIR=/run/user/1234 HOME=/home/lz bash /src/.plan/maps/alpha-build/assets/070-chrome-check/kwin.sh "$@"
fi
if [ "$TARGET" != gnome-wayland ]; then
  cat > /tmp/xorg.conf <<'X'
Section "Device"
  Identifier "d"
  Driver "dummy"
  VideoRam 256000
EndSection
Section "Monitor"
  Identifier "m"
  HorizSync 5-200
  VertRefresh 5-200
  Modeline "1920x1080" 148.50 1920 2008 2052 2200 1080 1084 1089 1125
EndSection
Section "Screen"
  Identifier "s"
  Device "d"
  Monitor "m"
  DefaultDepth 24
  SubSection "Display"
    Depth 24
    Modes "1920x1080"
    Virtual 1920 1080
  EndSubSection
EndSection
X
  Xorg :7 -config /tmp/xorg.conf -ac -nolisten tcp -noreset -logfile /tmp/xorg.log >/dev/null 2>&1 &
  for i in $(seq 50); do DISPLAY=:7 xdpyinfo >/dev/null 2>&1 && break; sleep .2; done
fi
chmod 777 /out
exec runuser -u lz -- env XDG_RUNTIME_DIR=/run/user/1234 HOME=/home/lz dbus-run-session -- python3 -I /src/.plan/maps/alpha-build/assets/070-chrome-check/drive.py "$@"
