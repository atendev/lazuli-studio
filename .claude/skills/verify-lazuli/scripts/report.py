#!/usr/bin/env python3
"""report.py <out-dir>: turn results.jsonl into a markdown pass/fail report with the screenshots linked."""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rowinfo import FAILS_WHEN

out = sys.argv[1]
rows = {}
for line in open(os.path.join(out, "results.jsonl")):
    r = json.loads(line)
    prev = rows.get(r["row"])
    if prev is None or r["status"] != "blocked" or prev["status"] == "blocked":
        rows[r["row"]] = r


def key(k):
    digits = "".join(c for c in k if c.isdigit())
    return (0 if k.startswith("S") else 1, int(digits or 0), k)


counts = {}
for r in rows.values():
    counts[r["status"]] = counts.get(r["status"], 0) + 1
print(f"# verify-lazuli report\n\nRun {time.strftime('%Y-%m-%d %H:%M')} - build `{os.environ.get('VERIFY_BINARY', '?')}`\n")
print("Totals: " + ", ".join(f"{k} {v}" for k, v in sorted(counts.items())) + "\n")
print("| Row | Status | How it was proved | Result | Fails when | Evidence |\n|---|---|---|---|---|---|")
for k in sorted(rows, key=key):
    r = rows[k]
    def link(e):
        name = os.path.basename(e)
        return f"[{name}]({'shots/' + name if e.endswith('.png') else name})"
    ev = ", ".join(link(e) for e in r["evidence"])
    print(f"| {k} | {r['status'].upper()} | {r['how'].replace('|', '/')} | {r['detail'].replace('|', '/').replace(chr(10), ' ')} | {FAILS_WHEN.get(k, '')} | {ev} |")
