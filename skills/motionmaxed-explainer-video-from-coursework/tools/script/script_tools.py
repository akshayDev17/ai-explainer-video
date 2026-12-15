#!/usr/bin/env python3
"""Script-stage checks, one command each (CLAUDE.md 'Script generation', steps 3 to 5 and the split).

  script_tools.py init       [--work W]   the files a new section needs, as stubs (section.json, trace_rows.py, ledger_rows.py, recompute_numbers.py)
  script_tools.py build      [--work W]   narration.tpl.txt -> narration.txt + sentences.json (exit 1 on a digit or symbol in spoken text, a merged sentence)
  script_tools.py trace      [--work W]   trace check against trace_rows.py + numbers.json -> trace-table.md (exit 1 on any flag)
  script_tools.py split      [--work W]   narration.txt -> segments/ (split only at sentence ends, only when a paragraph is over the cap)
  script_tools.py splitcheck [--work W]   concatenated segments equal the narration word for word (exit 1 on any difference)

Inputs, all under <work>/script/: section.json (source, lines, key_prefix, cap), narration.tpl.txt, trace_rows.py, numbers.json.
Template format: paragraphs separated by a blank line; every sentence ends with its tags in braces: `{T3,A2}`; a number is a
placeholder [[10.07]] [[5247]] [[11x11]] [[y:2009]] that spells itself in words (numwords.py) and records its value.
Tags: T<n> = a source row of trace_rows.T, A<n> = an ADDED row of trace_rows.A, C = connective (carries no number, no claim).
"""
import argparse
import difflib
import math
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (add_work_arg, flag_exit, load_rows, load_section, parse_lines, read_json, require,
                    script_dir, write_json)
from numwords import spell

PH = re.compile(r"\[\[([^\]]+)\]\]")
TAGS = re.compile(r"\{([^}]*)\}\s*$")
WORDS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split())}
SPEAKABLE_BAD = re.compile(r"[0-9\[\]{}$×=*_`#<>^\\|]")
MERGED = re.compile(r"[.?!][\"')]?\s+[A-Z]")      # a sentence end inside one tagged unit: a tag is missing before the next sentence


def paragraphs(tpl_text):
    return [p.strip() for p in re.split(r"\n\s*\n", tpl_text) if p.strip()]


def sentences(par):
    out = []
    for s in re.split(r"(?<=\})\s+", par.strip()):
        m = TAGS.search(s)
        out.append({"raw": s, "text": TAGS.sub("", s).strip() if m else s.strip(), "tags": [t.strip() for t in m.group(1).split(",")] if m else []})
    return out


def render(text):
    vals = []

    def f(m):
        w, v = spell(m.group(1))
        vals.extend(v)
        return w
    return PH.sub(f, text), vals


def words(s):
    return s.split()


def norm_ws(s):
    return re.sub(r"\s+", " ", s).strip()


def src_numbers(text):
    t = text.replace("{,}", ",")
    t = re.sub(r"(?<=\d),(?=\d{3})", "", t)
    nums = {float(x) for x in re.findall(r"\d+(?:\.\d+)?", t)}
    for w in re.findall(r"[A-Za-z]+", t):
        if w.lower() in WORDS:
            nums.add(float(WORDS[w.lower()]))
    return nums


def cmd_build(a):
    work, sd = a.work, script_dir(a.work)
    tpl = a.tpl or os.path.join(sd, "narration.tpl.txt")
    if not os.path.exists(tpl):
        raise SystemExit(f"error: {tpl} not found")
    pars, struct, problems = [], [], []
    for pi, par in enumerate(paragraphs(open(tpl, encoding="utf-8").read()), 1):
        sents = []
        for si, s in enumerate(sentences(par), 1):
            txt, vals = render(s["text"])
            if SPEAKABLE_BAD.search(txt):
                problems.append(f"p{pi}s{si}: non-speakable characters in: {txt}")
            if MERGED.search(txt):
                problems.append(f"p{pi}s{si}: two sentences share one tag group (a tag is missing mid-paragraph): {txt[:90]}")
            sents.append(txt)
            struct.append({"p": pi, "s": si, "text": txt, "tags": s["tags"], "values": vals, "template": s["text"]})
        pars.append(" ".join(sents))
    os.makedirs(sd, exist_ok=True)
    open(os.path.join(sd, "narration.txt"), "w", encoding="utf-8").write("\n\n".join(pars) + "\n")
    write_json(os.path.join(sd, "sentences.json"), struct, indent=1)
    print(f"build: {len(pars)} paragraphs, {len(struct)} sentences, {sum(len(words(p)) for p in pars)} words")
    for p in problems:
        print("PROBLEM", p)
    return 1 if problems else 0


def cmd_trace(a):
    work, sd = a.work, script_dir(a.work)
    cfg = load_section(work, source=a.source, lines=a.lines)
    require(cfg, "source", "lines")
    lo, hi = parse_lines(cfg["lines"])
    rows = load_rows(a.rows or os.path.join(sd, "trace_rows.py"), "trace_rows")
    src = open(cfg["source"], encoding="utf-8").read().split("\n")

    def lines(x, y):
        return norm_ws(" ".join(src[x - 1:y]))
    section_nums = src_numbers(" ".join(src[lo - 1:hi]))
    nj_path = a.numbers_json or os.path.join(sd, "numbers.json")
    if not os.path.exists(nj_path):
        raise SystemExit(f"error: {nj_path} not found (run recompute_numbers.py first)")
    if not os.path.exists(os.path.join(sd, "sentences.json")):
        raise SystemExit(f"error: {os.path.join(sd, 'sentences.json')} not found (run script_tools.py build first)")
    nj = read_json(nj_path)
    T = {r[0]: r for r in rows.T}
    A = {r[0]: r for r in rows.A}
    errs, used = [], {}
    # 1. every trace row's quote must be literally in its cited source lines
    for tid, x, y, q, kind in rows.T:
        if norm_ws(q) not in lines(x, y):
            errs.append(f"{tid}: quote not found in source lines {x}-{y}: {q[:70]!r}")
    # 2. every A row of type arithmetic needs numbers.log values; every A num is logged or in the section
    for aid, typ, txt, basis, nums in rows.A:
        for v in nums:
            if v not in nj.get(aid, []) and float(v) not in section_nums:
                errs.append(f"{aid}: number {v} neither in numbers.log[{aid}] nor in the source section")
        if typ == "arithmetic" and aid not in nj:
            errs.append(f"{aid}: arithmetic row with no numbers.log entry")
    # 3. every sentence
    S = read_json(os.path.join(sd, "sentences.json"))
    for s in S:
        at = f"p{s['p']}s{s['s']}"
        if not s["tags"]:
            errs.append(f"{at}: UNTAGGED sentence (no source trace, not marked ADDED): {s['text'][:80]!r}")
            continue
        ok_tags = True
        for t in s["tags"]:
            if t != "C" and t not in T and t not in A:
                errs.append(f"{at}: unknown tag {t}")
                ok_tags = False
            used.setdefault(t, []).append(at)
        if not ok_tags:
            continue
        if s["tags"] == ["C"] and s["values"]:
            errs.append(f"{at}: connective-only sentence carries a number")
        if all(t == "C" for t in s["tags"]):
            continue
        allowed = set()
        for t in s["tags"]:
            if t in T:
                allowed |= src_numbers(lines(T[t][1], T[t][2]))
            if t in A:
                allowed |= {float(v) for v in A[t][4]}
        for v in s["values"]:
            if float(v) not in allowed:
                errs.append(f"{at}: number {v} not traceable via tags {s['tags']}: {s['text'][:80]!r}")
    # 4. table
    out = [f"# Trace table: narration claims to source lines {lo}-{hi}", "",
           f"Checked mechanically by `script_tools.py trace`: {len(S)} sentences, {len(T)} source rows, {len(A)} ADDED rows. Flags: {len(errs)}.", "",
           "## Source rows (T): every number and definition in the narration points at one of these", "",
           "| id | source lines | kind | numbers in the cited lines | quote (literal, whitespace-collapsed) | spoken in (paragraph/sentence) |", "|---|---|---|---|---|---|"]
    for tid, x, y, q, kind in rows.T:
        ns = sorted(src_numbers(lines(x, y)))
        nstr = ", ".join(("%g" % n) for n in ns[:14]) + (" ..." if len(ns) > 14 else "")
        out.append(f"| {tid} | {x}-{y} | {kind} | {nstr} | `{q.replace('|', '/')[:150]}` | {', '.join(used.get(tid, [])[:6]) or 'UNUSED'} |")
    out += ["", "## ADDED rows (A): not in the source section; see added-claims.md", "", "| id | type | basis | spoken in |", "|---|---|---|---|"]
    for aid, typ, txt, basis, nums in rows.A:
        out.append(f"| {aid} | {typ} | {basis} | {', '.join(used.get(aid, [])[:6]) or 'UNUSED'} |")
    out += ["", "## Sentence to rows", "", "| sentence | tags | numbers spoken |", "|---|---|---|"]
    for s in S:
        out.append(f"| p{s['p']}s{s['s']} | {','.join(s['tags'])} | {', '.join('%g' % v for v in s['values'])} |")
    open(os.path.join(sd, "trace-table.md"), "w", encoding="utf-8").write("\n".join(out) + "\n")
    unused = [r for r in list(T) + list(A) if r not in used]
    print(f"trace: {len(S)} sentences, flags={len(errs)}, unused rows={unused}")
    return flag_exit(errs)


def cmd_split(a):
    work, sd = a.work, script_dir(a.work)
    cfg = load_section(work, key_prefix=a.key_prefix, cap=a.cap)
    cap = int(cfg["cap"])
    narr = os.path.join(sd, "narration.txt")
    outdir = os.path.join(sd, "segments")
    os.makedirs(outdir, exist_ok=True)
    for f in os.listdir(outdir):
        if f.startswith("seg-"):
            os.remove(os.path.join(outdir, f))
    segs = []
    for pi, par in enumerate(paragraphs(open(narr, encoding="utf-8").read()), 1):
        sents = re.split(r"(?<=[.?!])\s+", par)
        n = len(words(par))
        k = math.ceil(n / cap)
        if k == 1:
            segs.append((pi, par))
            continue
        target = n / k
        cur, cw, parts = [], 0, []
        for s in sents:
            sw = len(words(s))
            if cur and cw + sw > cap or (cur and cw >= target and len(parts) < k - 1):
                parts.append(" ".join(cur))
                cur, cw = [], 0
            cur.append(s)
            cw += sw
        if cur:
            parts.append(" ".join(cur))
        segs += [(pi, p) for p in parts]
    meta = []
    for i, (pi, t) in enumerate(segs, 1):
        open(os.path.join(outdir, f"seg-{i:02d}.txt"), "w", encoding="utf-8").write(t + "\n")
        meta.append({"key": f"{cfg['key_prefix']}-{i:02d}", "paragraph": pi, "words": len(words(t)), "text": t})
    write_json(os.path.join(outdir, "segments.json"), meta, indent=1)
    over = [m["key"] for m in meta if m["words"] > cap]
    print(f"split: {len(meta)} segments, max {max(m['words'] for m in meta)} words, over cap: {over}")
    return 1 if over else 0


def cmd_splitcheck(a):
    sd = script_dir(a.work)
    narr, segdir = os.path.join(sd, "narration.txt"), os.path.join(sd, "segments")
    x = words(open(narr, encoding="utf-8").read())
    files = sorted(f for f in os.listdir(segdir) if f.startswith("seg-") and f.endswith(".txt"))
    y = [w for f in files for w in words(open(os.path.join(segdir, f), encoding="utf-8").read())]
    d = list(difflib.unified_diff(x, y, "narration", "segments", lineterm="", n=2))
    open(os.path.join(sd, "split-diff.txt"), "w", encoding="utf-8").write("\n".join(d) + "\n")
    print(f"splitcheck: narration {len(x)} words, concatenated segments {len(y)} words, differences: {sum(1 for z in d if z[:1] in '+-' and z[:3] not in ('+++', '---'))}")
    for z in d[:12]:
        print(z)
    return 0 if x == y else 1


def cmd_init(a):
    sd = script_dir(a.work)
    os.makedirs(sd, exist_ok=True)
    made = []

    def put(name, text):
        p = os.path.join(sd, name)
        if os.path.exists(p):
            print(f"init: kept {p}")
            return
        open(p, "w", encoding="utf-8").write(text)
        made.append(p)
    put("section.json", '{\n "source": "REPLACE: path to the course README, relative to the work folder or absolute",\n "lines": "1-2",\n'
        ' "key_prefix": "s1",\n "cap": 130,\n "title": "REPLACE",\n "source_label": "the source",\n "covers": []\n}\n')
    put("trace_rows.py", "# T = [(id, first_line, last_line, literal quote of the source lines, kind)]   source rows; the quote must be in those lines\n"
        "# A = [(id, type, claim, basis, [numbers])]                                      ADDED rows; arithmetic rows need a numbers.log entry\nT = []\nA = []\n")
    put("ledger_rows.py", "# ROWS = [(source lines, item, kind, [T ids narrated], omission reason or None)]\nROWS = []\n")
    tpl = os.path.join(os.path.dirname(os.path.abspath(__file__)), "recompute_numbers.template.py")
    if not os.path.exists(os.path.join(sd, "recompute_numbers.py")):
        shutil.copy(tpl, os.path.join(sd, "recompute_numbers.py"))
        made.append(os.path.join(sd, "recompute_numbers.py"))
    print("init: wrote " + (", ".join(made) or "nothing (all files exist)"))
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("command", choices=["init", "build", "trace", "split", "splitcheck"])
    add_work_arg(p)
    p.add_argument("--tpl", help="build: the template (default <work>/script/narration.tpl.txt)")
    p.add_argument("--source", help="trace: the course README (default: section.json)")
    p.add_argument("--lines", help="trace: the section's source lines, LO-HI (default: section.json)")
    p.add_argument("--rows", help="trace: trace_rows.py (default <work>/script/trace_rows.py)")
    p.add_argument("--numbers-json", help="trace: numbers.json (default <work>/script/numbers.json)")
    p.add_argument("--key-prefix", help="split: segment keys are <prefix>-NN (default: section.json)")
    p.add_argument("--cap", type=int, help="split: words per segment (default: section.json, else 130)")
    a = p.parse_args(argv)
    a.work = os.path.abspath(a.work)
    return {"init": cmd_init, "build": cmd_build, "trace": cmd_trace, "split": cmd_split, "splitcheck": cmd_splitcheck}[a.command](a)


if __name__ == "__main__":
    sys.exit(main())
