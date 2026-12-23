#!/usr/bin/env python3
"""Runs inside the virtual KWin session (started by run.sh through vd.sh): session.py [group ...]"""
import importlib, os, sys, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vlib import R, log

ALL = ["setup", "text", "ime", "menus", "window", "binder", "edge", "dnd", "obsidian", "dialect"]
groups = sys.argv[1:] or ALL
for g in groups:
    mod = importlib.import_module("rows_" + g)
    log("=== group", g)
    try:
        mod.run()
    except Exception:
        tb = traceback.format_exc()
        log(tb)
        done = {__import__("json").loads(l)["row"] for l in open(R.path)} if os.path.exists(R.path) else set()
        for row in mod.ROWS:
            if row not in done:
                R.add(row, "blocked", "group crashed before this row was judged", tb.strip().splitlines()[-1][:300])
