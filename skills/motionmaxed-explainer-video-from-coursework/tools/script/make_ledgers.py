#!/usr/bin/env python3
"""Write added-claims.md and coverage-ledger.md from the agent's rows and the mechanical sentence-to-segment map.

  make_ledgers.py [--work W]

Inputs (under <work>/script/): sentences.json, segments/segments.json, trace_rows.py (T and A rows), ledger_rows.py, section.json.
ledger_rows.py: ROWS = [(source lines, item, kind, [T ids narrated], omission reason or None)]. A row with an omission reason is an
explicit omission (nothing is silently dropped); a row with T ids is narrated, and the paragraph and segment columns are filled from the tags.
Exit 1 when a row says it is narrated but no sentence carries its tags, when a T row of trace_rows.py is in no ledger row, or when a
non-blank source line of the section is in no ledger row (the whole-source read of CLAUDE.md step 1, checked by machine).
"""
import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import add_work_arg, load_rows, load_section, parse_lines, read_json, script_dir


def lines_in_rows(rows):
    """The set of source line numbers named by the first column of the ledger rows: '62-63', '250,263,266', '60'."""
    cov = set()
    for r in rows:
        for part in str(r[0]).split(","):
            m = re.fullmatch(r"\s*(\d+)(?:\s*-\s*(\d+))?\s*", part)
            if m:
                cov |= set(range(int(m.group(1)), int(m.group(2) or m.group(1)) + 1))
    return cov


def uncovered_lines(cfg, rows):
    """Non-blank lines of the section's source that no ledger row names; [] when the source or the line range is not set."""
    if not cfg.get("source") or not cfg.get("lines") or not os.path.exists(cfg["source"]):
        return []
    lo, hi = parse_lines(cfg["lines"])
    src = open(cfg["source"], encoding="utf-8").read().split("\n")
    cov = lines_in_rows(rows)
    return [n for n in range(lo, min(hi, len(src)) + 1) if src[n - 1].strip() and n not in cov]


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    add_work_arg(p)
    a = p.parse_args(argv)
    work = os.path.abspath(a.work)
    sd = script_dir(work)
    cfg = load_section(work)
    rows = load_rows(os.path.join(sd, "trace_rows.py"), "trace_rows")
    ledger = load_rows(os.path.join(sd, "ledger_rows.py"), "ledger_rows")
    S = read_json(os.path.join(sd, "sentences.json"))
    M = read_json(os.path.join(sd, "segments", "segments.json"))
    T = {r[0]: r for r in rows.T}
    where = f"source lines {cfg['lines']}" if cfg.get("lines") else "the source"

    def segs_of(sentence):
        return [i + 1 for i, m in enumerate(M) if m["paragraph"] == sentence["p"] and sentence["text"] in m["text"]]
    used_in, para_of = {}, {}
    for s in S:
        for t in s["tags"]:
            para_of.setdefault(t, set()).add(s["p"])
            for sg in segs_of(s):
                used_in.setdefault(t, set()).add(sg)
    L = [f"# ADDED claims (not in the source section: {cfg['title']}, {where})", "",
         "Every claim the narration makes that is not in the source, with its type. A reworded reason restates a source claim and changes none; an invented reason would be rejected. Arithmetic and example rows are recomputed in numbers.log.", "",
         "| id | type | claim | basis | segments |", "|---|---|---|---|---|"]
    for aid, typ, txt, basis, nums in rows.A:
        L.append(f"| {aid} | {typ} | {txt.replace('|', '/')} | {basis.replace('|', '/')} | {', '.join(str(x) for x in sorted(used_in.get(aid, [])))} |")
    open(os.path.join(sd, "added-claims.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    omitted = [r for r in ledger.ROWS if r[4]]
    mapped = [r for r in ledger.ROWS if not r[4]]
    C = [f"# Coverage ledger: {cfg['title']} ({where})", "",
         f"{len(ledger.ROWS)} source items: {len(mapped)} narrated, {len(omitted)} omitted with a reason. Nothing is silently dropped: every non-blank source line of the section falls in a row below.", "",
         "| source lines | item | kind | narrated in paragraph(s) / segment(s) | omission reason |", "|---|---|---|---|---|"]
    for lines, item, kind, tids, why in ledger.ROWS:
        ps = sorted(set().union(*[para_of.get(t, set()) for t in tids])) if tids else []
        sg = sorted(set().union(*[used_in.get(t, set()) for t in tids])) if tids else []
        place = (f"p{','.join(map(str, ps))} / {', '.join('%s-%02d' % (cfg['key_prefix'], x) for x in sg)}" if ps else ("OMITTED" if why else "NOT NARRATED"))
        if tids and not ps:
            place = "NOT NARRATED"
        if tids:
            C.append(f"| {lines} | {item.replace('|', '/')} | {kind} | {place} ({', '.join(tids)}) | {why or ''} |")
        else:
            C.append(f"| {lines} | {item.replace('|', '/')} | {kind} | {place} | {why or ''} |")
    open(os.path.join(sd, "coverage-ledger.md"), "w", encoding="utf-8").write("\n".join(C) + "\n")
    bad = [r[1][:50] for r in mapped if r[3] and not any(para_of.get(t) for t in r[3])]
    missing = sorted(set(T) - {t for r in ledger.ROWS for t in r[3]})
    gaps = uncovered_lines(cfg, ledger.ROWS)
    print(f"ledgers: {len(rows.A)} ADDED rows, {len(ledger.ROWS)} ledger rows ({len(omitted)} omitted)")
    print("ledger rows claimed narrated but unused in narration:", bad)
    print("T rows missing from the ledger:", missing)
    print("non-blank source lines in no ledger row:", gaps)
    return 1 if bad or missing or gaps else 0


if __name__ == "__main__":
    sys.exit(main())
