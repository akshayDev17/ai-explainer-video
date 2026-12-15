#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike/tracer-1). Seeded faults for the small-number check (D53). Each case edits a COPY of script.json
# (the original is never touched), runs trace_build.py with --list-ignored, and prints the exit code and the lines about the edited segment.
# Usage: trace_build_faults_small.py <work dir> <out dir> <wt tracer dir>
import json, sys, os, subprocess, re
work, out, tr = sys.argv[1:4]
J = json.load(open(f"{work}/script/script.json"))
def copy(): return json.loads(json.dumps(J))
def seg(k, n): return next(x for x in k["segments"] if x["key"] == f"m08s3-{n:02d}")
def mod(n, old, new, count=1):
    k = copy(); s = seg(k, n); assert old in s["text"], (n, old); s["text"] = s["text"].replace(old, new, count); return k
def add(n, sentence):
    k = copy(); seg(k, n)["text"] += " " + sentence; return k
CASES = [
 ("a 'stride four' -> 'stride five' (segment 4; 5 is elsewhere in the section: top-5, 5x5)", 4, mod(4, "stride four", "stride five")),
 ("b 'version three' -> 'version four' (segment 31; the source writes Inception-v3; 4 is elsewhere: stride 4)", 31, mod(31, "version three", "version four")),
 ("c1 inserted sentence 'One of the layers helps here.' (segment 9)", 9, add(9, "One of the layers helps here.")),
 ("c2 inserted sentence 'Here one can see the effect twice as clearly.' (segment 9)", 9, add(9, "Here one can see the effect twice as clearly.")),
 ("c3 inserted sentence 'Two things stay the same, and the first thing is the width.' (segment 9)", 9, add(9, "Two things stay the same, and the first thing is the width.")),
 ("d1 inserted sentence 'The first layer also uses seven filters.' (segment 1; 7 occurs in the section, on lines that do not hold 'filter' next to it)", 1, add(1, "The first layer also uses seven filters.")),
 ("d2 inserted sentence 'The first layer also uses eight filters.' (segment 1; 8 occurs nowhere in the section)", 1, add(1, "The first layer also uses eight filters.")),
 ("e1 'three layers' -> 'four layers' (segment 8, 'three layers of size three by three against one layer')", 8, mod(8, "three layers of size", "four layers of size")),
 ("e2 'formula five' -> 'formula four' (segment 16)", 16, mod(16, "formula five", "formula four")),
 ("e3 'step five' -> 'step four' (segment 17)", 17, mod(17, "Step five", "Step four")),
 ("e4 'second layer' -> 'fourth layer' (segment 9)", 9, mod(9, "the second layer", "the fourth layer")),
]
base = [sys.executable, f"{tr}/trace_build.py", "--source", f"{work}/scratch/notes/08-classic-architectures.md", "--lines", "237-372",
        "--numbers-log", f"{work}/numbers.log", "--numbers-json", f"{work}/numbers.json", "--added", f"{work}/added-claims.md", "--list-ignored"]
os.makedirs(out, exist_ok=True)
p0 = subprocess.run(base + ["--script", f"{work}/script/script.json", "--out", f"{out}/baseline"], capture_output=True, text=True)
print("### baseline (the real script, no edit)\nexit code", p0.returncode, "\n```\n" + "\n".join(l for l in p0.stdout.splitlines() if l.startswith(("trace_build", "Small numbers"))) + "\n```\n")
for name, segno, doc in CASES:
    tag = name.split()[0]; d = f"{out}/{tag}"; os.makedirs(d, exist_ok=True)
    json.dump(doc, open(f"{d}/script.json", "w"), indent=1, ensure_ascii=False)
    p = subprocess.run(base + ["--script", f"{d}/script.json", "--out", d], capture_output=True, text=True)
    keep = [l for l in p.stdout.splitlines() if l.startswith(("trace_build", "Small numbers", "UNTRACED")) or re.match(rf"(WEAK attached|IGNORED) {segno:02d}\.", l)]
    print(f"### {name}\nexit code {p.returncode} (1 = a number is UNTRACED)\n```\n" + "\n".join(keep) + "\n```")
    B = json.load(open(f"{d}/trace-build.json")); B0 = json.load(open(f"{out}/baseline/trace-build.json"))
    old = {m["id"]: m["status"] for m in B0["mentions"]}
    for m in B["mentions"]:
        if m["sid"].startswith(f"{segno:02d}.") and old.get(m["id"]) != m["status"]:
            print(f"  changed: {m['sid']} '{m['surface']}' {old.get(m['id'], 'new')} -> {m['status']}" + (f" ({m['small']['cls']}: {m['small']['reason']})" if m.get("small") else "") + (f"; {m['note']}" if m.get("note") else ""))
    print()
