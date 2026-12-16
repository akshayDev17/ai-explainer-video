#!/usr/bin/env python3
"""Seeded faults for the small-number check (D43): each case edits a COPY of the segments, runs trace_build.py --list-ignored and says what changed.

  trace_build_faults_small.py [--work W] [--out DIR]

Cases are made from the script itself:
  c1..c3  incidental sentences appended ("One of the layers helps here." and two more): must be IGNORED, never WEAK or UNTRACED
  d1      an attached small number whose noun is written nowhere in the section ("This layer uses <n> widgets."): must be caught (WEAK when the
          value occurs elsewhere in the section, UNTRACED when it does not)
  e*      up to three attached small numbers of the real script (cardinals, traced) are each changed to a value written nowhere in the
          section: each must be caught (WEAK or UNTRACED); skipped when every value 0 to 10 is written somewhere in the section
  Exit 1 when a case does not behave as listed. Default --out <work>/script/trace-build/faults-small.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fault_lib as fl
from common import add_work_arg, load_section, require, script_dir
from numwords import spell


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    add_work_arg(ap)
    ap.add_argument("--out")
    a = ap.parse_args(argv)
    work = os.path.abspath(a.work)
    cfg = load_section(work)
    require(cfg, "source", "lines")
    out = a.out or os.path.join(script_dir(work), "trace-build", "faults-small")
    segs = fl.load_segments(work)
    text_known = fl.section_numbers_text(work, cfg)
    rc0, _, base = fl.run_trace_build(work, segs, os.path.join(out, "baseline"), ["--list-ignored"])
    old = {m["id"]: m["status"] for m in base["mentions"]}
    print(f"### baseline: exit code {rc0}\n")
    failures = []
    last = len(segs)

    def appended(sentence, tag):
        k = fl.copy_of(segs)
        k[last - 1]["text"] += " " + sentence
        rc, lines, B = fl.run_trace_build(work, k, os.path.join(out, tag), ["--list-ignored"])
        new = [m for m in B["mentions"] if m["id"] not in old and m["seg"] == segs[last - 1]["key"]]
        return rc, new

    for tag, sentence in (("c1", "One of the layers helps here."), ("c2", "Here one can see the effect twice as clearly."),
                          ("c3", "Two things stay the same, and the first thing is the width.")):
        rc, new = appended(sentence, tag)
        ok = rc == 0 and new and all(m["status"] == "IGNORED" for m in new)
        print(f"### {tag} inserted '{sentence}'\nexit code {rc}; new mentions: {[(m['surface'], m['status']) for m in new]}\nignored, not flagged: {bool(ok)}\n")
        if not ok:
            failures.append(tag)

    noun = next((w for w in ("widgets", "gizmos", "flanges") if w not in text_known.lower()), None)
    if noun:
        v = 3
        rc, new = appended(f"This layer uses {spell(str(v))[0]} {noun}.", "d1")
        ok = any(m["status"] in ("WEAK", "UNTRACED") for m in new)
        print(f"### d1 inserted 'This layer uses {spell(str(v))[0]} {noun}.' ('{noun}' is written nowhere in the section)\nexit code {rc}; new mentions: {[(m['surface'], m['status']) for m in new]}\ncaught: {ok}\n")
        if not ok:
            failures.append("d1")
    absent = [v for v in range(0, 11) if not fl.value_is_known(text_known, v)]
    if not absent:
        print("e* skipped: every value 0 to 10 is written somewhere in the section\n")
    else:
        v = absent[0]
        att = [m for m in base["mentions"] if m.get("small") and m["small"]["cls"] == "attached" and m["status"] == "TRACED" and m["form"] == "cardinal" and isinstance(m["value"], int)]
        seg_pos = {s["key"]: i for i, s in enumerate(segs)}
        step = max(1, len(att) // 3)
        for j, m in enumerate(att[::step][:3], 1):
            si = seg_pos[m["seg"]]
            sent_idx = int(m["sid"].split(".")[1]) - 1
            sent = fl.sentences_of(segs[si]["text"])[sent_idx]
            a0, a1 = fl.locate_mention(sent, m["id"])
            k = fl.copy_of(segs)
            new_word = spell(str(v))[0]
            k[si]["text"] = fl.replace_mention(k[si]["text"], sent_idx, a0, a1, new_word)
            rc, lines, B = fl.run_trace_build(work, k, os.path.join(out, f"e{j}"), ["--list-ignored"])
            mm = next((x for x in B["mentions"] if x["sid"] == m["sid"] and x["surface"] == new_word), None)
            ok = bool(mm) and mm["status"] in ("WEAK", "UNTRACED")
            print(f"### e{j} {m['id']} '{m['small']['frag']}': '{m['surface']}' -> '{new_word}'\nnow {mm['status'] if mm else '?'}; caught: {ok}\n")
            if not ok:
                failures.append(f"e{j}")
    print("RESULT", "PASS" if not failures else "FAIL " + ",".join(failures))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
