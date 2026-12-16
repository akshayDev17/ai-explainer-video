#!/usr/bin/env python3
"""Run every script-stage check in order and exit non-zero on any flag.

  check-all.py [--work W] [--require-resolved] [--resolutions FILE] [--small-max N] [--quiet]

Steps, in order (a step whose prerequisite failed is SKIPPED, and counts as a failure):
  1 recompute   <work>/script/recompute_numbers.py recomputes every derived number -> numbers.log, numbers.json
  2 build       narration.tpl.txt -> narration.txt, sentences.json (digits or symbols in spoken text, a tag missing mid-paragraph)
  3 trace       every tagged sentence points to a source row or an ADDED row; every number is in its rows -> trace-table.md
  4 split       narration.txt -> segments/ (sentence ends only, cap from section.json)
  5 splitcheck  concatenated segments equal the narration word for word
  6 audit       every number of the source lines is spoken, omitted on purpose, or flagged -> number-audit.tsv
  7 ledgers     added-claims.md and coverage-ledger.md; every T row in the ledger, every non-blank source line in a ledger row
  8 trace-build the script-built trace table of every number mention (D34, D43, D44): exit 1 on an UNTRACED number -> trace-build/
  9 freeze      script.lock.json (if the text was locked): no locked segment changed
Open items for the agent (sentences with no number, WEAK mentions) are reported; they fail the run only with --require-resolved, which is the
last gate before the text is frozen: write each decision in <work>/script/resolutions.txt (`05.2 L248-249`, `01.5 C`, `03.4 ADDED A06`).
"""
import argparse
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from common import add_work_arg, script_dir


def run(cmd, env=None):
    p = subprocess.run(cmd, capture_output=True, text=True, env=env)
    return p.returncode, (p.stdout + p.stderr).strip().splitlines()


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    add_work_arg(ap)
    ap.add_argument("--require-resolved", action="store_true", help="fail while any sentence or WEAK mention is open for the agent")
    ap.add_argument("--resolutions", help="default <work>/script/resolutions.txt when it exists")
    ap.add_argument("--small-max", type=int, default=10)
    ap.add_argument("--quiet", action="store_true", help="print only the summary")
    a = ap.parse_args(argv)
    work = os.path.abspath(a.work)
    sd = script_dir(work)
    py = sys.executable
    env = dict(os.environ, EXPLAINER_SCRIPT_TOOLS=HERE)
    w = ["--work", work]
    res = a.resolutions or (os.path.join(sd, "resolutions.txt") if os.path.exists(os.path.join(sd, "resolutions.txt")) else None)
    tb = [py, os.path.join(HERE, "trace_build.py"), *w, "--small-max", str(a.small_max)] + (["--resolutions", res] if res else []) + (["--require-resolved"] if a.require_resolved else [])
    steps = [
        ("recompute", [], [py, os.path.join(sd, "recompute_numbers.py"), *w] if os.path.exists(os.path.join(sd, "recompute_numbers.py")) else None),
        ("build", [], [py, os.path.join(HERE, "script_tools.py"), "build", *w]),
        ("trace", ["recompute", "build"], [py, os.path.join(HERE, "script_tools.py"), "trace", *w]),
        ("split", ["build"], [py, os.path.join(HERE, "script_tools.py"), "split", *w]),
        ("splitcheck", ["split"], [py, os.path.join(HERE, "script_tools.py"), "splitcheck", *w]),
        ("audit", ["build"], [py, os.path.join(HERE, "coverage_audit.py"), *w]),
        ("ledgers", ["build", "split"], [py, os.path.join(HERE, "make_ledgers.py"), *w]),
        ("trace-build", ["recompute", "split", "ledgers"], tb),
        ("freeze", ["split"], [py, os.path.join(HERE, "freeze-text.py"), "check", *w] if os.path.exists(os.path.join(sd, "script.lock.json")) else None),
    ]
    status, rows = {}, []
    for name, deps, cmd in steps:
        if cmd is None:
            status[name] = "n/a"
            rows.append((name, "n/a", "no " + ("recompute_numbers.py" if name == "recompute" else "lock") + " in the work folder"))
            continue
        bad = [d for d in deps if status.get(d) not in ("ok", "n/a")]
        if bad:
            status[name] = "SKIPPED"
            rows.append((name, "SKIPPED", "after a failed " + ", ".join(bad)))
            continue
        rc, out = run(cmd, env)
        status[name] = "ok" if rc == 0 else "FAIL"
        if not a.quiet:
            print(f"== {name}")
            for line in out[:40]:
                print("   " + line)
        rows.append((name, status[name], (out[0] if out else "")[:110]))
    print("\ncheck-all summary")
    for name, st, first in rows:
        print(f"  {name:12} {st:8} {first}")
    failed = [n for n, st, _ in rows if st in ("FAIL", "SKIPPED")]
    print("RESULT", "PASS" if not failed else "FAIL (" + ", ".join(failed) + ")")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
