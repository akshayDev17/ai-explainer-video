#!/usr/bin/env python3
"""Compare trace_build.py's output with the hand-written trace table (the agent's tags and trace rows).

  eval_trace_build.py [--work W] [--build trace-build.json] [--out eval.json]

Hand data = <work>/script/sentences.json (the agent's tags per sentence) + trace_rows.py (T rows: source lines; A rows: ADDED / arithmetic).
Unit of comparison: (sentence, number value). Hand mapping for it: the T rows tagged on the sentence whose cited lines contain the value
(-> those lines), else an A row carrying the value (-> derived). Script mapping: its ranked candidate lines for each mention of that value.
Defaults: --build <work>/script/trace-build/trace-build.json, --out <work>/script/trace-build/eval.json.
"""
import argparse, sys, json, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import add_work_arg, load_rows, load_section, require, script_dir
from script_tools import src_numbers, norm_ws
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
add_work_arg(ap); ap.add_argument("--build"); ap.add_argument("--out")
args = ap.parse_args()
wd = script_dir(args.work)
bj = args.build or os.path.join(wd, "trace-build", "trace-build.json")
out = args.out or os.path.join(wd, "trace-build", "eval.json")
trace_rows = load_rows(os.path.join(wd, "trace_rows.py"), "trace_rows")
cfg = load_section(args.work); require(cfg, "source")
S = json.load(open(f"{wd}/sentences.json")); B = json.load(open(bj))
src = open(cfg["source"], encoding="utf-8").read().split("\n")
T = {r[0]: r for r in trace_rows.T}; A = {r[0]: r for r in trace_rows.A}
def lines_nums(a, b): return src_numbers(" ".join(src[a - 1:b]))
close = lambda x, y: abs(x - y) <= 1e-9 * max(1, abs(x), abs(y))
# script side per sentence text
bysent = {}
for s in B["sentences"]: bysent[s["text"].strip()] = s["sid"]
mm = {}
for m in B["mentions"]: mm.setdefault(m["sid"], []).append(m)
def vals_of(m):
    if m["form"] in ("size", "ratio"): return list(m["parts"])
    if m["form"] == "power": return []
    v = m["value"]; return [v, v / 1e6, v / 1e9] if v >= 10**6 else [v]
rows = []; 
for s in S:
    sid = bysent[s["text"].strip()]
    hv = {}
    for v in s["values"]:
        fv = float(v)
        lines, der = set(), []
        for t in s["tags"]:
            if t in T and fv in lines_nums(T[t][1], T[t][2]): lines |= set(range(T[t][1], T[t][2] + 1))
            if t in A and v in A[t][4]: der.append(t)
        hv[v] = (sorted(lines), der, [t for t in s["tags"] if t in T])
    for v, (lines, der, ttags) in hv.items():
        ms = [m for m in mm.get(sid, []) if any(close(x, float(v)) for x in vals_of(m))]
        r = dict(sid=sid, p=s["p"], s=s["s"], value=v, hand_lines=lines, hand_derived=der, hand_T=ttags, script_n=len(ms))
        if not ms: r["outcome"] = "MISSED"
        else:
            tops = []; top4 = []
            for m in ms:
                c = m["candidates"]
                if c: tops.append(c[0]["line"]); top4 += [x["line"] for x in c]
            r["script_top"] = tops; r["script_kind"] = [m["kind"] for m in ms]; r["script_status"] = [m["status"] for m in ms]
            r["script_log"] = [h["id"] for m in ms for h in m["log"]][:2]
            r["script_best_candidates"] = [[x["line"] for x in m["candidates"]] for m in ms]
            if lines:
                cl = [[x["line"] for x in m["candidates"]] for m in ms]
                near = lambda t: any(abs(t - x) <= 1 for x in (lines[0], lines[-1])) or t in lines
                if tops and all(t in lines for t in tops) and len(tops) == len(ms): r["outcome"] = "SAME_LINE"
                elif tops and all(near(t) for t in tops) and len(tops) == len(ms): r["outcome"] = "ADJACENT_LINE(hard wrap)"
                elif all(any(c in lines for c in l[:4]) for l in cl): r["outcome"] = "IN_TOP4_NOT_TOP1"
                elif all(not l for l in cl): r["outcome"] = "SCRIPT_NO_SOURCE_LINE"
                else: r["outcome"] = "DIFFERENT_LINE"
            else:  # hand says derived only (no cited T line contains the value)
                r["outcome"] = "SAME_DERIVED" if (any(k == "derived" for k in r["script_kind"]) or any(st == "ADDED" for st in r["script_status"]) or r["script_log"]) else "HAND_DERIVED_SCRIPT_SOURCE"
        rows.append(r)
# new: script mentions with no hand (sentence,value)
hand_keys = {(r["sid"], float(r["value"])) for r in rows}
new = []
for sid, ms in mm.items():
    for m in ms:
        vs = vals_of(m)
        if m["form"] == "power": new.append(m); continue
        if not any((sid, float(x)) in hand_keys or any(close(float(x), h[1]) for h in hand_keys if h[0] == sid) for x in vs): new.append(m)
json.dump(dict(rows=rows, new=new), open(out, "w"), indent=1, ensure_ascii=False)
from collections import Counter
print(Counter(r["outcome"] for r in rows), "hand pairs", len(rows), "new mentions", len(new))

# ---- summary figures
cnt = Counter(r["outcome"] for r in rows)
n = len(rows)
src_pairs = [r for r in rows if r["hand_lines"]]; der_pairs = [r for r in rows if not r["hand_lines"]]
print(f"hand pairs (sentence, number value): {n}; with a cited source line {len(src_pairs)}; derived/ADDED only {len(der_pairs)}")
for k, v in cnt.most_common(): print(f"  {k}: {v}")
# T-row level: a hand T row (with at least one number in its cited lines that the narration speaks under it) is reproduced if every such pair is SAME_LINE or ADJACENT
byT = {}
for r in src_pairs:
    for t in r["hand_T"]:
        a, b = T[t][1], T[t][2]
        if float(r["value"]) in lines_nums(a, b): byT.setdefault(t, []).append(r["outcome"])
ok = lambda o: o in ("SAME_LINE", "ADJACENT_LINE(hard wrap)")
strict = lambda o: o == "SAME_LINE"
print(f"hand T rows that carry a spoken number: {len(byT)}; all their pairs reproduced on the same line: {sum(all(strict(o) for o in v) for v in byT.values())}; same or adjacent line: {sum(all(ok(o) for o in v) for v in byT.values())}")
bad = {t: v for t, v in byT.items() if not all(ok(o) for o in v)}
print("  T rows with at least one pair not reproduced:", sorted(bad))
# pairs whose value is 20 or more (a 'specific' number) versus small numbers
big = [r for r in rows if isinstance(r["value"], (int, float)) and r["value"] >= 20 or isinstance(r["value"], float)]
print(f"specific numbers (>=20 or decimal): {len(big)}; same/adjacent/derived-agree: {sum(r['outcome'] in ('SAME_LINE','ADJACENT_LINE(hard wrap)','SAME_DERIVED') for r in big)}")
small = [r for r in rows if r not in big]
print(f"small numbers (<20): {len(small)}; same/adjacent/derived-agree: {sum(r['outcome'] in ('SAME_LINE','ADJACENT_LINE(hard wrap)','SAME_DERIVED') for r in small)}")
json.dump(dict(counts=dict(cnt), pairs=n, byT={t: v for t, v in byT.items()}), open(out.replace(".json", "-summary.json"), "w"), indent=1)
