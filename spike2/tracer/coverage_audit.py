#!/usr/bin/env python3
# PROTOTYPE - throwaway. Line-by-line audit: every numeric token in README lines 237-372 is either spoken
# (by a sentence whose T-tag range includes that line) or listed UNSPOKEN with an automatic reason class.
import sys, re, json
sys.path.insert(0, __import__('os').path.dirname(__file__))
import trace_rows
src = open(sys.argv[1]).read().split("\n"); S = json.load(open(sys.argv[2]))
T = {r[0]: r for r in trace_rows.T}
spoken = {}  # line -> set of values
for s in S:
    for t in s["tags"]:
        if t in T:
            for ln in range(T[t][1], T[t][2] + 1): spoken.setdefault(ln, set()).update(float(v) for v in s["values"])
anyspoken = {float(v) for s in S for v in s["values"]}
rows, unclassified = [], []
for ln in range(237, 373):
    raw = src[ln - 1]
    t = re.sub(r"\[[a-z]+\d{4}[a-z]*(?:; ?[a-z]+\d{4}[a-z]*)*\]", " ", raw)           # citation keys
    t2 = re.sub(r"`[^`]*`", lambda m: " <CODE> ", t)                                  # code spans
    t2 = t2.replace("{,}", ",")
    t2 = re.sub(r"(?<=\d),(?=\d{3})", "", t2)
    for m in re.finditer(r"(?<![A-Za-z_])(M\d+|section \d+|\(\d\)|\d+(?:\.\d+)?)", t2):
        tok = m.group(1)
        ctx = t2[max(0, m.start() - 22): m.end() + 14].replace("\n", " ")
        if re.fullmatch(r"M\d+", tok): cls = "module cross-reference (pointer, no content)"
        elif tok.startswith("section"): cls = "section cross-reference (pointer, no content)"
        elif re.fullmatch(r"\(\d\)", tok): cls = "equation label (5)/(3)/(6): spoken as 'formula five' or reworded"
        else:
            v = float(tok)
            if v in spoken.get(ln, set()): cls = "SPOKEN"
            elif v in anyspoken: cls = "spoken elsewhere (same value) but not by a row citing this line"
            elif "<CODE>" in ctx: cls = "inside a code span (file name)"
            else: cls = "UNSPOKEN"
        rows.append((ln, tok, cls, ctx))
        if cls == "UNSPOKEN": unclassified.append((ln, tok, ctx))
from collections import Counter
print(Counter(c for _, _, c, _ in rows))
open(sys.argv[3], "w").write("\n".join(f"{ln}\t{tok}\t{cls}\t{ctx}" for ln, tok, cls, ctx in rows) + "\n")
for u in unclassified: print("UNSPOKEN", u)
