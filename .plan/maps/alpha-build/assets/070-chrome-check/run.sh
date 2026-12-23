#!/bin/sh
# Run one config in a throwaway container. usage: run.sh <binary dir> <out dir> <target> <theme> [drive.py flags]
BIN=$1; OUT=$2; T=$3; TH=$4; shift 4
REPO=$(cd "$(dirname "$0")/../../../../.." && pwd)
mkdir -p "$OUT"
exec timeout 600 docker run --rm --name "lz070-$(basename "$OUT")" --shm-size=1g \
  -v "$REPO":/src:ro -v "$BIN":/bin-lz:ro -v "$OUT":/out lz070-gnome \
  bash /src/.plan/maps/alpha-build/assets/070-chrome-check/session.sh "$T" "$TH" "$@"
