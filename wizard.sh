#!/usr/bin/env bash
# Installs what the local smoke suite needs: Xvfb, WebKitWebDriver and tauri-driver.
# Needs sudo for the system packages, so run it yourself.
set -uo pipefail

pause() { read -r -p "$1 [press Enter when done] " _; }

echo "Lazuli smoke-suite setup"
echo

if command -v xvfb-run >/dev/null && command -v WebKitWebDriver >/dev/null; then
  echo "Xvfb and WebKitWebDriver: already installed."
else
  if command -v pacman >/dev/null; then
    echo "Step 1: run this in another terminal:"
    echo "  sudo pacman -S --needed xorg-server-xvfb webkit2gtk-4.1"
  elif command -v apt-get >/dev/null; then
    echo "Step 1: run this in another terminal:"
    echo "  sudo apt-get install -y xvfb webkit2gtk-driver"
  else
    echo "Step 1: install Xvfb (xvfb-run) and WebKitWebDriver with your package manager."
  fi
  pause "Step 1"
  command -v xvfb-run >/dev/null || { echo "xvfb-run still missing"; exit 1; }
  command -v WebKitWebDriver >/dev/null || { echo "WebKitWebDriver still missing (it may live in /usr/lib/webkit2gtk-4.1; add it to PATH)"; exit 1; }
fi

if command -v tauri-driver >/dev/null; then
  echo "tauri-driver: already installed."
else
  echo "Step 2: installing tauri-driver with cargo (no sudo)."
  cargo install tauri-driver --locked || exit 1
fi

if (cd apps/desktop && bunx playwright install webkit >/dev/null 2>&1) && (cd apps/desktop && LAZULI_BROWSER=webkit bunx vitest run >/dev/null 2>&1); then
  echo "Playwright WebKit: works."
else
  echo "Step 3: Playwright WebKit cannot run here (it needs Ubuntu libraries such as libicu74)."
  echo "  On Ubuntu or Debian: sudo bunx playwright install-deps webkit"
  echo "  On Arch: Playwright has no WebKit build for it. Run the browser gates with"
  echo "  LAZULI_BROWSER=chromium bun run ci, and rely on CI for the WebKit run."
fi

echo
echo "Done. Run: bun run ci"
