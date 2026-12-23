#!/bin/sh
# Run one config in a throwaway container. usage: run.sh <binary dir> <out dir> <target> <theme> [drive.py flags]
BIN=$1; OUT=$2; T=$3; TH=$4; shift 4
REPO=$(cd "$(dirname "$0")/../../../../.." && pwd)
mkdir -p "$OUT"
IMAGE=lz070-gnome
KWIN=
if [ "$T" = kwin ]; then
  # docker build -t lz107-kwin -f Dockerfile.kwin .
  IMAGE=lz107-kwin
  KWIN="--device /dev/dri/renderD128"
  # the user's own KWin look, read only
  for f in .config/kwinrc .config/kdeglobals .config/kdedefaults .local/share/kwin .local/share/aurorae; do
    [ -e "$HOME/$f" ] && KWIN="$KWIN -v $HOME/$f:/user/$f:ro"
  done
fi
exec timeout 600 docker run --rm --name "lz070-$(basename "$OUT")" --shm-size=1g \
  -v "$REPO":/src:ro -v "$BIN":/bin-lz:ro -v "$OUT":/out $KWIN $IMAGE \
  bash /src/.plan/maps/alpha-build/assets/070-chrome-check/session.sh "$T" "$TH" "$@"
