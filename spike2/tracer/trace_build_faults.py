#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike/tracer-1). Seeded faults for trace_build.py: each case edits a COPY of script.json (the original is never touched),
# runs trace_build.py, and reports what the tool said. Usage: trace_build_faults.py <work dir> <out dir> <wt tracer dir>
import json, sys, os, subprocess, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trace_build as tb
def B_src(B): return {int(k): v for k, v in B["src"].items()}
work, out, tr = sys.argv[1:4]
J = json.load(open(f"{work}/script/script.json"))
def seg(n): return next(s for s in J["segments"] if s["key"] == f"m08s3-{n:02d}")
def mod(n, old, new, count=1):
    k = json.loads(json.dumps(J)); s = next(x for x in k["segments"] if x["key"] == f"m08s3-{n:02d}")
    assert old in s["text"], (n, old)
    s["text"] = s["text"].replace(old, new, count); return k
CASES = {
 "a1-untraceable-claim": (mod(13, "with ninety thousand", "with ninety thousand") if False else None),
}
cases = []
# (a) untraceable claims appended to a copy of segment 13 (a number in no source line, no log, no ADDED row)
k = json.loads(json.dumps(J)); s = next(x for x in k["segments"] if x["key"] == "m08s3-13")
s["text"] += " This saving also cuts the memory needed during training by forty-two percent, across seventeen thousand images."
cases.append(("a1 added untraceable claim (42 percent, 17,000) in segment 13", k))
k = json.loads(json.dumps(J)); s = next(x for x in k["segments"] if x["key"] == "m08s3-13")
s["text"] += " The same layout was also tried with kernels of size thirteen by thirteen."
cases.append(("a2 added claim with a size not in the source (13 by 13), segment 13", k))
# (a3) the ADDED rows: a number that only an ADDED row carries (A35, external fact, lists 112) is listed as ADDED in its own segment, UNTRACED elsewhere
for tag_, segno in (("a3 an ADDED-row number (112, row A35) said in segment 36, where A35 applies", 36), ("a4 the same sentence in segment 13, where no ADDED row carries it", 13)):
    k = json.loads(json.dumps(J)); s = next(x for x in k["segments"] if x["key"] == f"m08s3-{segno:02d}")
    s["text"] += " The second stage works on maps of one hundred twelve by one hundred twelve."
    cases.append((tag_, k))
# (b) one digit changed in a stated number (spoken form), original text otherwise unchanged
cases.append(("b1 36,864 -> 36,684 (first occurrence, segment 12)", mod(12, "thirty-six thousand, eight hundred sixty-four", "thirty-six thousand, six hundred eighty-four")))
cases.append(("b2 14.8 -> 14.9 (segment 5)", mod(5, "fourteen point eight", "fourteen point nine")))
cases.append(("b3 11x11 -> 11x17 (segment 1)", mod(1, "eleven by eleven", "eleven by seventeen")))
cases.append(("b4 55 percent -> 56 percent (segment 13)", mod(13, "fifty-five percent", "fifty-six percent")))
cases.append(("b5 144 million -> 143 million (segment 7)", mod(7, "one hundred forty-four million", "one hundred forty-three million")))
cases.append(("b6 7.3 -> 7.8 (segment 35)", mod(35, "seven point three", "seven point eight")))
# (b7, b8) substitutions by another number that is written on the same source line or elsewhere in the section: the known limit
cases.append(("b7 'eleven to nineteen weight layers' -> 'eleven to sixteen' (16 is on the same source line, as VGG-16) (segment 7)", mod(7, "nineteen weight layers", "sixteen weight layers")))
cases.append(("b8 'stride four' -> 'stride five' in segment 4 (5 is elsewhere in the section)", mod(4, "stride four", "stride five")))
# (c) correct spoken forms: a new sentence in a copy of segment 1 saying known source numbers in words
k = json.loads(json.dumps(J)); s = next(x for x in k["segments"] if x["key"] == "m08s3-01")
s["text"] += " AlexNet used kernels eleven by eleven in size, and ZFNet cut them to seven by seven."
cases.append(("c1 correctly spoken 'eleven by eleven', 'seven by seven' (extra sentence, segment 1)", k))
os.makedirs(out, exist_ok=True)
W = work
base = [sys.executable, f"{tr}/trace_build.py", "--source", f"{W}/scratch/notes/08-classic-architectures.md", "--lines", "237-372",
        "--numbers-log", f"{W}/numbers.log", "--numbers-json", f"{W}/numbers.json", "--added", f"{W}/added-claims.md"]
res = []
for name, doc in cases:
    tag = name.split()[0]; d = f"{out}/{tag}"; os.makedirs(d, exist_ok=True)
    json.dump(doc, open(f"{d}/script.json", "w"), indent=1, ensure_ascii=False)
    p = subprocess.run(base + ["--script", f"{d}/script.json", "--out", d], capture_output=True, text=True)
    B = json.load(open(f"{d}/trace-build.json"))
    orig = None
    print(f"### {name}\nexit code {p.returncode} (1 = a flag was raised)\n```\n{p.stdout.strip()}\n```")
    def show(m):
        c = m["candidates"][0] if m["candidates"] else None
        print(f"  mention {m['sid']} spoken={m['surface']!r} value={'x'.join(map(str, m['parts'])) if m.get('parts') else m['value']} -> {m['status']} / {m['kind']}"
              + (f"; best source line {c['line']}: ...{tb.quote({'src': B_src(B)}, c)}..." if c else "; no candidate source line") + (f"; note: {m['note']}" if m.get('note') else ""))
    for m in B["mentions"]:
        if (tag == "a3" and m["status"] == "ADDED" and m["surface"].startswith("one hundred twelve")) or (tag == "c1" and m["sid"] == "01.7") or (tag not in ("c1", "b7", "b8") and m["status"] == "UNTRACED"): show(m)
    if tag in ("b7", "b8"):
        target = {"b7": ("07.5", "sixteen"), "b8": ("04.", "five")}[tag]
        for m in B["mentions"]:
            if m["sid"].startswith(target[0]) and m["surface"] == target[1]: show(m)
        print("  (exit code 0, nothing UNTRACED: the edited number exists in the section, so a substitution by another number from the section is invisible to a value check; only the WEAK count can move, see the header line)")
    print()
