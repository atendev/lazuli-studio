# GNOME 46 (Wayland headless and X11 on the Xorg dummy driver) plus openbox and xfwm4.
FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
  build-essential pkg-config curl ca-certificates file \
  libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev libssl-dev \
  gnome-shell gnome-settings-daemon gsettings-desktop-schemas dbus dbus-x11 \
  xserver-xorg-core xserver-xorg-video-dummy xwayland xdotool x11-utils x11-xserver-utils \
  openbox xfwm4 xfconf imagemagick python3 python3-gi \
  adwaita-icon-theme fonts-dejavu-core fonts-inter libgl1-mesa-dri mesa-utils
RUN curl -sSf https://sh.rustup.rs | RUSTUP_HOME=/opt/rustup CARGO_HOME=/opt/cargo sh -s -- -y --no-modify-path --profile minimal --default-toolchain 1.98.0 \
  && chmod -R a+rwX /opt/rustup /opt/cargo
ENV RUSTUP_HOME=/opt/rustup CARGO_HOME=/opt/cargo PATH=/opt/cargo/bin:/usr/sbin:/usr/bin:/sbin:/bin
