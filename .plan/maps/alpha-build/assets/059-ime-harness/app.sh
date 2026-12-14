#!/bin/sh
# usage: VD=<scratch dir> ./run.sh "$PWD/app.sh" 45   (APP=<binary or AppImage>, one fakekey line per row of $VD/steps)
# Screenshots land in $VD/shot<n>.png, the Wayland log in $VD/app.err.
H=$(dirname "$(readlink -f "$0")"); R=$(git -C "$H" rev-parse --show-toplevel)
rm -rf "$VD/data/lazuli" "$VD/novel"; mkdir -p "$VD/data/lazuli"; cp -r "$R/fixtures/links/novel" "$VD/novel"
[ -f "$VD/chapter.md" ] && cp "$VD/chapter.md" "$VD/novel/Manuscript/Chapter 1.md"
LAZULI_DATA_DIR="$VD/data/lazuli" WAYLAND_DEBUG=client "${APP:?set APP}" "$VD/novel" > "$VD/app.out" 2> "$VD/app.err" &
P=$!
sleep 6; spectacle -b -n -f -o "$VD/shot0.png"
i=1
while IFS= read -r line; do
  python3 "$H/fakekey.py" $line >> "$VD/fake.log" 2>&1
  sleep 1; spectacle -b -n -f -o "$VD/shot$i.png"; i=$((i+1))
done < "$VD/steps"
kill $P
