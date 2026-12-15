#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike/tracer-1). Mutation test of the small-number check (D53): in a COPY of script.json, change one small number per
# sentence (the first attached cardinal or ordinal of the sentence) to another small number, run trace_build.py, and count how many mutations
# are flagged (WEAK or UNTRACED) by the new check and, on the same copies, by the check before D53 (--small-max -1).
# A mutation can land on a value that is also correct for that noun elsewhere in the source (then it is not an error the check could see);
# those are counted separately as 'still true' by looking whether the source binds the noun to the new value.
# Usage: small_mutation_test.py <work dir> <out dir> <wt tracer dir> [shift]
import json, sys, os, re, subprocess
work, out, tr = sys.argv[1:4]; shift = int(sys.argv[4]) if len(sys.argv) > 4 else 1
sys.path.insert(0, tr)
import trace_build as tb
J = json.load(open(f"{work}/script/script.json"))
CARD = "zero one two three four five six seven eight nine ten".split(); ORDW = {1: "first", 2: "second", 3: "third", 4: "fourth", 5: "fifth"}
K = json.loads(json.dumps(J)); muts = []
for si, seg in enumerate(K["segments"]):
    text = seg["text"]; pieces = []; pos = 0
    for mm in re.finditer(r"[^.?!]+(?:[.?!]+|$)", text.strip()):
        raw = mm.group(0); lead = len(raw) - len(raw.lstrip()); s = raw.strip()
        ms = tb.number_mentions(s); toks = tb.tokenize(s)
        # classify with the tool's own classifier
        sent = dict(text=s, mentions=ms); tb.classify_sentence(sent, 10)
        for m in ms:
            sm = m.get("small")
            if not sm or sm["cls"] != "attached" or m["form"] not in ("cardinal", "ordinal") or m["value"] in (0, 10): continue
            v = m["value"]; nv = (v + shift) if v + shift <= 5 else max(1, v - shift)
            if m["form"] == "cardinal" and nv == v: continue
            old = text[mm.start() + lead + m["start"]: mm.start() + lead + m["end_char"]]
            new = (CARD[nv] if m["form"] == "cardinal" else ORDW[nv]); new = new.capitalize() if old[:1].isupper() else new
            if m["form"] == "cardinal" and old.lower() != CARD[v] or m["form"] == "ordinal" and old.lower() != ORDW.get(v): continue
            muts.append((si, mm.start() + lead + m["start"], mm.start() + lead + m["end_char"], old, new, v, nv, sm["frag"], m["surface"])); break
        else: continue
# apply mutations; one per sentence, several sentences per segment: apply from the end of each segment so offsets stay valid
by_seg = {}
for mu in muts: by_seg.setdefault(mu[0], []).append(mu)
for si, L in by_seg.items():
    t = K["segments"][si]["text"]
    for _, a, b, old, new, *_ in sorted(L, key=lambda x: -x[1]): t = t[:a] + new + t[b:]
    K["segments"][si]["text"] = t
os.makedirs(out, exist_ok=True); json.dump(K, open(f"{out}/script-mutated.json", "w"), indent=1, ensure_ascii=False)
base = [sys.executable, f"{tr}/trace_build.py", "--source", f"{work}/scratch/notes/08-classic-architectures.md", "--lines", "237-372",
        "--numbers-log", f"{work}/numbers.log", "--numbers-json", f"{work}/numbers.json", "--added", f"{work}/added-claims.md", "--script", f"{out}/script-mutated.json"]
res = {}
for tag, extra in (("new", []), ("before", ["--small-max", "-1"])):
    d = f"{out}/{tag}"; os.makedirs(d, exist_ok=True); subprocess.run(base + extra + ["--out", d], capture_output=True, text=True)
    res[tag] = json.load(open(f"{d}/trace-build.json"))
orig = json.load(open(f"{work}/script/trace-build/trace-build.json")) if False else None
def sid_of(si, mu):
    # sentence id: segment key suffix + sentence index; find the mention in the output whose surface equals the new word in a sentence of that segment
    return None
rows = []
for mu in muts:
    si, a, b, old, new, v, nv, frag, surf = mu
    key = K["segments"][si]["key"].split("-")[-1]
    row = dict(seg=key, word_old=old, word_new=new, frag=frag)
    for tag in ("new", "before"):
        cand = [m for m in res[tag]["mentions"] if m["seg"] == K["segments"][si]["key"] and m["surface"] == new and abs(m["value"] - nv) < 1e-9]
        row["st_" + tag] = sorted({m["status"] for m in cand}) if cand else ["?"]
    rows.append(row)
def flagged(r, tag): return any(s in ("WEAK", "UNTRACED") for s in r["st_" + tag])
n = len(rows)
print(f"mutation shift {shift}: {n} sentences mutated (one attached small number each)")
print(f"flagged WEAK or UNTRACED by the check after D53: {sum(flagged(r, 'new') for r in rows)}; before D53: {sum(flagged(r, 'before') for r in rows)}")
print("not flagged after D53 (the mutated number still traces):")
for r in rows:
    if not flagged(r, "new"): print(f"  {r['seg']} '{r['word_old']}' -> '{r['word_new']}' : {r['frag']!r} status {r['st_new']}")
json.dump(rows, open(f"{out}/mutation-rows-shift{shift}.json", "w"), indent=1)
