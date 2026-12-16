#!/usr/bin/env python3
"""Line-by-line number audit: every numeric token of the section's source lines is either spoken (by a sentence whose T-tag range includes
that line) or listed UNSPOKEN with an automatic reason class (module or section pointer, equation label, code span, spoken elsewhere).

  coverage_audit.py [--work W] [--out number-audit.tsv]

Inputs: <work>/script/sentences.json, trace_rows.py, section.json. Output: <work>/script/number-audit.tsv (line, token, class, context).
A token on a line that a ledger_rows.py omission row names (with its reason) is classed "omitted on purpose". Exit 1 when a token is UNSPOKEN:
a number of the source the narration neither says nor omits on purpose (the agent resolves each one: speak it, or add an omission row with a reason).
"""
import argparse, os, re, sys
from collections import Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import add_work_arg, load_rows, load_section, parse_lines, read_json, require, script_dir
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
add_work_arg(ap); ap.add_argument("--out")
args = ap.parse_args()
sd = script_dir(args.work)
cfg = load_section(args.work); require(cfg, "source", "lines")
lo, hi = parse_lines(cfg["lines"])
trace_rows = load_rows(os.path.join(sd, "trace_rows.py"), "trace_rows")
src = open(cfg["source"], encoding="utf-8").read().split("\n"); S = read_json(os.path.join(sd, "sentences.json"))
T = {r[0]: r for r in trace_rows.T}
spoken = {}  # line -> set of values
for s in S:
    for t in s["tags"]:
        if t in T:
            for ln in range(T[t][1], T[t][2] + 1): spoken.setdefault(ln, set()).update(float(v) for v in s["values"])
anyspoken = {float(v) for s in S for v in s["values"]}
ledger_path = os.path.join(sd, "ledger_rows.py")
omitted_lines = set()
if os.path.exists(ledger_path):
    from make_ledgers import lines_in_rows
    omitted_lines = lines_in_rows([r for r in load_rows(ledger_path, "ledger_rows").ROWS if r[4]])
rows, unclassified = [], []
for ln in range(lo, hi + 1):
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
            elif ln in omitted_lines: cls = "omitted on purpose (ledger row with a reason)"
            else: cls = "UNSPOKEN"
        rows.append((ln, tok, cls, ctx))
        if cls == "UNSPOKEN": unclassified.append((ln, tok, ctx))
print(Counter(c for _, _, c, _ in rows))
open(args.out or os.path.join(sd, "number-audit.tsv"), "w", encoding="utf-8").write("\n".join(f"{ln}\t{tok}\t{cls}\t{ctx}" for ln, tok, cls, ctx in rows) + "\n")
for u in unclassified: print("UNSPOKEN", u)
sys.exit(1 if unclassified else 0)
