#!/usr/bin/env python3
"""Print the parts of the user's kwinrc that decide how a window looks: effect plugins (never scripts such as tiling),
the decoration theme, compositing and blur settings. Read only. Output is appended to the private session's kwinrc."""
import configparser, os, sys

SKIP_PLUGINS = ("krohnkite", "polonium", "pip-on-top", "klear")
path = os.path.expanduser("~/.config/kwinrc")
if not os.path.exists(path):
    sys.exit(1)
cp = configparser.RawConfigParser(strict=False)
cp.optionxform = str
cp.read(path)
for sec in cp.sections():
    keep = sec in ("Plugins", "Compositing", "org.kde.kdecoration2") or sec.startswith("Effect-") and "geometry_change" not in sec
    if not keep:
        continue
    items = [(k, v) for k, v in cp.items(sec) if not (sec == "Plugins" and any(s in k.lower() for s in SKIP_PLUGINS))]
    if items:
        print(f"[{sec}]")
        for k, v in items:
            print(f"{k}={v}")
        print()
