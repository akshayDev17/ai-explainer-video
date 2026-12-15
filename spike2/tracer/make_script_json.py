#!/usr/bin/env python3
# PROTOTYPE - throwaway. segments.json + tags -> script.json in the coursework skill's script format (for script-check and stage B audio).
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
import trace_rows
sd, plan = sys.argv[1:3]
M = json.load(open(f"{sd}/segments/segments.json")); S = json.load(open(f"{sd}/sentences.json"))
sec = json.load(open(plan))["videos"][1]["sections"][0]
T = {r[0]: r for r in trace_rows.T}
segs = []
for m in M:
    lo, hi = 999, 0
    for s in S:
        if s["p"] == m["paragraph"] and s["text"] in m["text"]:
            for t in s["tags"]:
                if t in T: lo = min(lo, T[t][1]); hi = max(hi, T[t][2])
    segs.append({"key": m["key"], "text": m["text"], "style": "A calm, methodical teacher; steady and warm; slow down on formulas and numbers",
                 "visual": f"source lines {lo}-{hi} of the module 08 README" if hi else "no source lines (connective)", "covers": [sec]})
json.dump({"videoIndex": 2, "title": "M8 section 3: ZFNet and VGG, smaller kernels, more depth (PROTOTYPE - throwaway spike2 tracer)", "form": "concept", "planTargetMinutes": 14.8, "segments": segs}, open(f"{sd}/script.json", "w"), indent=1, ensure_ascii=False)
print(len(segs), "segments ->", f"{sd}/script.json")
