"""Collect <out>/<desktop>-<theme>/results.json into one Markdown table. usage: table.py <out>"""
import json, sys

cols = [f"{d}-{t}" for d in ("gnome-wayland", "gnome-x11", "xfwm4", "openbox") for t in ("light", "dark")]
runs = {c: {r["row"]: r["status"] for r in json.load(open(f"{sys.argv[1]}/{c}/results.json"))} for c in cols}
names = list(dict.fromkeys(n for c in cols for n in runs[c] if n != "initial window"))
print("| Check |", " | ".join(cols), "|")
print("|---" * (len(cols) + 1) + "|")
for n in names:
    print("|", n, "|", " | ".join(runs[c].get(n, "-") for c in cols), "|")
