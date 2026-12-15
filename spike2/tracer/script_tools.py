#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike/tracer-1). Script-stage checks for the held-out section.
#   build   <tpl> <outdir>          template -> narration.txt + sentences.json (fails on stray digits/symbols)
#   trace   <tpl> <source.md> <numbers.json> <outdir>   trace check + trace-table.md (exit 1 on any flag)
#   split   <narration.txt> <outdir> [cap]               paragraphs -> segments (split only at sentence ends if > cap)
#   splitcheck <narration.txt> <segdir>                  word-for-word equality of concatenated segments (exit 1 on any difference)
import sys, re, json, os, difflib, math
sys.path.insert(0, os.path.dirname(__file__))
from numwords import spell
import trace_rows

PH = re.compile(r"\[\[([^\]]+)\]\]")
TAGS = re.compile(r"\{([^}]*)\}\s*$")
WORDS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split())}

def paragraphs(tpl):
    return [p.strip() for p in re.split(r"\n\s*\n", open(tpl).read()) if p.strip()]

def sentences(par):
    out = []
    for s in re.split(r"(?<=\})\s+", par.strip()):
        m = TAGS.search(s)
        out.append({"raw": s, "text": TAGS.sub("", s).strip() if m else s.strip(), "tags": [t.strip() for t in m.group(1).split(",")] if m else []})
    return out

def render(text):
    vals = []
    def f(m):
        w, v = spell(m.group(1)); vals.extend(v); return w
    return PH.sub(f, text), vals

def words(s): return s.split()

def cmd_build(tpl, outdir):
    os.makedirs(outdir, exist_ok=True)
    pars, struct, problems = [], [], []
    for pi, par in enumerate(paragraphs(tpl), 1):
        sents = []
        for si, s in enumerate(sentences(par), 1):
            txt, vals = render(s["text"])
            if re.search(r"[0-9\[\]{}$×=*_`#<>^\\|]", txt): problems.append(f"p{pi}s{si}: non-speakable characters in: {txt}")
            sents.append(txt)
            struct.append({"p": pi, "s": si, "text": txt, "tags": s["tags"], "values": vals, "template": s["text"]})
        pars.append(" ".join(sents))
    open(os.path.join(outdir, "narration.txt"), "w").write("\n\n".join(pars) + "\n")
    json.dump(struct, open(os.path.join(outdir, "sentences.json"), "w"), indent=1, ensure_ascii=False)
    print(f"build: {len(pars)} paragraphs, {len(struct)} sentences, {sum(len(words(p)) for p in pars)} words")
    for p in problems: print("PROBLEM", p)
    return 1 if problems else 0

def norm_ws(s): return re.sub(r"\s+", " ", s).strip()

def src_numbers(text):
    t = text.replace("{,}", ",")
    t = re.sub(r"(?<=\d),(?=\d{3})", "", t)
    nums = {float(x) for x in re.findall(r"\d+(?:\.\d+)?", t)}
    for w in re.findall(r"[A-Za-z]+", t):
        if w.lower() in WORDS: nums.add(float(WORDS[w.lower()]))
    return nums

def cmd_trace(tpl, source, numbers_json, outdir):
    src = open(source).read().split("\n")
    def lines(a, b): return norm_ws(" ".join(src[a - 1:b]))
    section_nums = src_numbers(" ".join(src[236:372]))
    nj = json.load(open(numbers_json))
    T = {r[0]: r for r in trace_rows.T}
    A = {r[0]: r for r in trace_rows.A}
    errs, used = [], {}
    # 1. every trace row's quote must be literally in its cited source lines
    for tid, a, b, q, kind in trace_rows.T:
        if norm_ws(q) not in lines(a, b): errs.append(f"{tid}: quote not found in source lines {a}-{b}: {q[:70]!r}")
    # 2. every A row of type arithmetic needs numbers.log values; every A num is logged or in the section
    for aid, typ, txt, basis, nums in trace_rows.A:
        for v in nums:
            if v not in nj.get(aid, []) and float(v) not in section_nums:
                errs.append(f"{aid}: number {v} neither in numbers.log[{aid}] nor in the source section")
        if typ == "arithmetic" and aid not in nj: errs.append(f"{aid}: arithmetic row with no numbers.log entry")
    # 3. every sentence
    S = json.load(open(os.path.join(outdir, "sentences.json")))
    for s in S:
        at = f"p{s['p']}s{s['s']}"
        if not s["tags"]: errs.append(f"{at}: UNTAGGED sentence (no source trace, not marked ADDED): {s['text'][:80]!r}"); continue
        ok_tags = True
        for t in s["tags"]:
            if t != "C" and t not in T and t not in A: errs.append(f"{at}: unknown tag {t}"); ok_tags = False
            used.setdefault(t, []).append(at)
        if not ok_tags: continue
        if s["tags"] == ["C"] and s["values"]: errs.append(f"{at}: connective-only sentence carries a number")
        if all(t == "C" for t in s["tags"]): continue
        allowed = set()
        for t in s["tags"]:
            if t in T: allowed |= src_numbers(lines(T[t][1], T[t][2]))
            if t in A: allowed |= {float(v) for v in A[t][4]}
        for v in s["values"]:
            if float(v) not in allowed:
                errs.append(f"{at}: number {v} not traceable via tags {s['tags']}: {s['text'][:80]!r}")
    # 4. table
    out = ["# Trace table: narration claims to source lines (README lines 237-372)", "",
           f"Checked mechanically by `script_tools.py trace`: {len(S)} sentences, {len(T)} source rows, {len(A)} ADDED rows. Flags: {len(errs)}.", "",
           "## Source rows (T): every number and definition in the narration points at one of these", "",
           "| id | source lines | kind | numbers in the cited lines | quote (literal, whitespace-collapsed) | spoken in (paragraph/sentence) |", "|---|---|---|---|---|---|"]
    for tid, a, b, q, kind in trace_rows.T:
        ns = sorted(src_numbers(lines(a, b)))
        nstr = ", ".join(("%g" % n) for n in ns[:14]) + (" ..." if len(ns) > 14 else "")
        out.append(f"| {tid} | {a}-{b} | {kind} | {nstr} | `{q.replace('|', '/')[:150]}` | {', '.join(used.get(tid, [])[:6]) or 'UNUSED'} |")
    out += ["", "## ADDED rows (A): not in the source section; see added-claims.md", "", "| id | type | basis | spoken in |", "|---|---|---|---|"]
    for aid, typ, txt, basis, nums in trace_rows.A:
        out.append(f"| {aid} | {typ} | {basis} | {', '.join(used.get(aid, [])[:6]) or 'UNUSED'} |")
    out += ["", "## Sentence to rows", "", "| sentence | tags | numbers spoken |", "|---|---|---|"]
    for s in S: out.append(f"| p{s['p']}s{s['s']} | {','.join(s['tags'])} | {', '.join('%g' % v for v in s['values'])} |")
    open(os.path.join(outdir, "trace-table.md"), "w").write("\n".join(out) + "\n")
    unused = [r for r in list(T) + list(A) if r not in used]
    print(f"trace: {len(S)} sentences, flags={len(errs)}, unused rows={unused}")
    for e in errs: print("FLAG", e)
    return 1 if errs else 0

def cmd_split(narr, outdir, cap=130):
    cap = int(cap); os.makedirs(outdir, exist_ok=True)
    for f in os.listdir(outdir):
        if f.startswith("seg-"): os.remove(os.path.join(outdir, f))
    segs = []
    for pi, par in enumerate([p.strip() for p in re.split(r"\n\s*\n", open(narr).read()) if p.strip()], 1):
        sents = re.split(r"(?<=[.?!])\s+", par)
        n = len(words(par)); k = math.ceil(n / cap)
        if k == 1: segs.append((pi, par)); continue
        target = n / k; cur, cw, parts = [], 0, []
        for s in sents:
            sw = len(words(s))
            if cur and cw + sw > cap or (cur and cw >= target and len(parts) < k - 1):
                parts.append(" ".join(cur)); cur, cw = [], 0
            cur.append(s); cw += sw
        if cur: parts.append(" ".join(cur))
        segs += [(pi, p) for p in parts]
    meta = []
    for i, (pi, t) in enumerate(segs, 1):
        key = f"m08s3-{i:02d}"
        open(os.path.join(outdir, f"seg-{i:02d}.txt"), "w").write(t + "\n")
        meta.append({"key": key, "paragraph": pi, "words": len(words(t)), "text": t})
    json.dump(meta, open(os.path.join(outdir, "segments.json"), "w"), indent=1, ensure_ascii=False)
    over = [m["key"] for m in meta if m["words"] > cap]
    print(f"split: {len(meta)} segments, max {max(m['words'] for m in meta)} words, over cap: {over}")
    return 1 if over else 0

def cmd_splitcheck(narr, segdir):
    a = words(open(narr).read())
    files = sorted(f for f in os.listdir(segdir) if f.startswith("seg-") and f.endswith(".txt"))
    b = [w for f in files for w in words(open(os.path.join(segdir, f)).read())]
    d = list(difflib.unified_diff(a, b, "narration", "segments", lineterm="", n=2))
    open(os.path.join(os.path.dirname(os.path.abspath(segdir)), "split-diff.txt"), "w").write("\n".join(d) + "\n")
    print(f"splitcheck: narration {len(a)} words, concatenated segments {len(b)} words, differences: {sum(1 for x in d if x[:1] in '+-' and x[:3] not in ('+++','---'))}")
    for x in d[:12]: print(x)
    return 0 if a == b else 1

if __name__ == "__main__":
    c, *a = sys.argv[1:]
    sys.exit({"build": cmd_build, "trace": cmd_trace, "split": cmd_split, "splitcheck": cmd_splitcheck}[c](*a))
