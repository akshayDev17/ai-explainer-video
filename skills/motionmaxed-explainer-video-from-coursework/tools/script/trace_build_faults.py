#!/usr/bin/env python3
"""Seeded faults for trace_build.py: each case edits a COPY of the segments (the originals are never touched), runs trace_build.py and says what it reported.

  trace_build_faults.py [--work W] [--out DIR] [--changes 6]

Cases are made from the script itself, so they work on any section:
  a1  a sentence is appended that states two numbers written nowhere in the source, the number log or the ADDED rows       must be caught (exit 1, UNTRACED)
  a2  a sentence is appended that states a size ("X by Y") written nowhere                                                 must be caught
  b*  one specific number (a decimal, a size, an integer of 20 or more, traced exactly) is changed by one in its spoken form, --changes cases
        caught when the mention becomes UNTRACED (the new value is nowhere in the section); not caught when the new value occurs elsewhere
        in the section: that is the check's known limit (a substitution by another number from the section is invisible to a value check)
  c1  control: a sentence appended that says a number the source does state, in words                                      must NOT be flagged
Exit 1 when a1, a2 or c1 do not behave as listed. Default --out <work>/script/trace-build/faults.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fault_lib as fl
from common import add_work_arg, load_section, require, script_dir


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    add_work_arg(ap)
    ap.add_argument("--out")
    ap.add_argument("--changes", type=int, default=6, help="how many single-number changes to seed (default 6)")
    a = ap.parse_args(argv)
    work = os.path.abspath(a.work)
    cfg = load_section(work)
    require(cfg, "source", "lines")
    out = a.out or os.path.join(script_dir(work), "trace-build", "faults")
    segs = fl.load_segments(work)
    text_known = fl.section_numbers_text(work, cfg)
    rc0, _, base = fl.run_trace_build(work, segs, os.path.join(out, "baseline"))
    print(f"### baseline (the real script, no edit): exit code {rc0}, {sum(m['status'] == 'UNTRACED' for m in base['mentions'])} UNTRACED\n")
    failures = []

    # a1, a2: untraceable claims appended to the last segment
    free = fl.unused_values(text_known, [731, 8419, 613, 947, 52003, 90417], 4)
    last = len(segs)
    if len(free) < 4:
        print("a1/a2 skipped: could not find four values absent from the section")
    else:
        k = fl.copy_of(segs)
        k[last - 1]["text"] += f" This also cut the cost by {fl.say(free[0])} dollars, across {fl.say(free[1])} images."
        rc, lines, B = fl.run_trace_build(work, k, os.path.join(out, "a1"))
        un = [m for m in B["mentions"] if m["status"] == "UNTRACED"]
        ok = rc == 1 and len(un) >= 2
        print(f"### a1 appended untraceable claim ({free[0]} and {free[1]}) in the last segment\nexit code {rc} (1 = a flag was raised); UNTRACED: {[m['surface'] for m in un]}\ncaught: {ok}\n")
        if not ok:
            failures.append("a1")
        k = fl.copy_of(segs)
        k[last - 1]["text"] += f" The same layout was also tried with a size of {fl.say(free[2])} by {fl.say(free[3])}."
        rc, lines, B = fl.run_trace_build(work, k, os.path.join(out, "a2"))
        un = [m for m in B["mentions"] if m["status"] == "UNTRACED"]
        ok = rc == 1 and any(m["form"] == "size" for m in un)
        print(f"### a2 appended size not in the source ({free[2]} by {free[3]})\nexit code {rc}; UNTRACED: {[m['surface'] for m in un]}\ncaught: {ok}\n")
        if not ok:
            failures.append("a2")

    # b: change one specific, exactly traced number by one
    spec = [m for m in base["mentions"] if m["status"] == "TRACED" and m["kind"] == "exact" and (m["form"] in ("size", "decimal") or (m["form"] == "cardinal" and isinstance(m["value"], int) and m["value"] >= 20))]
    seg_pos = {s["key"]: i for i, s in enumerate(segs)}
    step = max(1, len(spec) // max(1, a.changes))
    chosen = spec[::step][:a.changes]
    caught = 0
    done = 0
    for j, m in enumerate(chosen, 1):
        new = fl.respell(m, 1)
        if not new:
            continue
        si = seg_pos[m["seg"]]
        sent_idx = int(m["sid"].split(".")[1]) - 1
        sent = fl.sentences_of(segs[si]["text"])[sent_idx]
        # locate the mention inside its sentence by its own surface (first occurrence), then edit the copy
        a0, a1 = fl.locate_mention(sent, m["id"])
        k = fl.copy_of(segs)
        k[si]["text"] = fl.replace_mention(k[si]["text"], sent_idx, a0, a1, new)
        rc, lines, B = fl.run_trace_build(work, k, os.path.join(out, f"b{j}"))
        mm = next((x for x in B["mentions"] if x["id"] == m["id"] or (x["sid"] == m["sid"] and x["surface"] == new)), None)
        was_caught = bool(mm) and mm["status"] in ("UNTRACED", "WEAK")
        done += 1
        caught += was_caught
        print(f"### b{j} {m['id']}: '{m['surface']}' -> '{new}' (segment {m['seg']})\nexit code {rc}; the edited mention is now {mm['status'] if mm else '?'}"
              + ("" if was_caught else "; not flagged: the new value is written elsewhere in the section (the check's known limit)") + "\n")
    print(f"single-number changes caught: {caught} of {done}\n")

    # c1: control, a correctly spoken known number (the first exactly traced specific mention, repeated in its own words)
    if spec:
        m = spec[0]
        k = fl.copy_of(segs)
        k[last - 1]["text"] += f" Remember {m['surface']}."
        rc, lines, B = fl.run_trace_build(work, k, os.path.join(out, "c1"))
        ok = rc == 0
        print(f"### c1 control: '{m['surface']}' said again, correctly\nexit code {rc}\nnot flagged: {ok}\n")
        if not ok:
            failures.append("c1")
    print("RESULT", "PASS" if not failures else "FAIL " + ",".join(failures))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
