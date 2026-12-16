#!/usr/bin/env python3
"""Recompute every derived number the narration of THIS section states (CLAUDE.md 'Script generation', step 6).

Fixture copy of the template, filled in for the test section.
arithmetic, one chk() per number the narration derives or works out loud: sums, products, ratios, rounded percentages, a count that
follows from a list, an identity checked over a range. A number the source states (and the narration repeats) needs no row here; a
number the narration CALCULATES does. Keep full precision in the computation and round only in the chk (nd=) the way the narration rounds.

Run:  PYTHONPATH=<skill>/tools/script python3 recompute_numbers.py        (check-all.py sets the path for you)
Writes numbers.log and numbers.json beside this file; exit 1 on any mismatch. Both files are inputs of the trace checks.
"""
import os
import sys
from decimal import Decimal as D
from fractions import Fraction

if os.environ.get("EXPLAINER_SCRIPT_TOOLS"):
    sys.path.insert(0, os.environ["EXPLAINER_SCRIPT_TOOLS"])
from recompute_lib import Recompute

R = Recompute()

# the arithmetic of this fixture section (row A2)
R.chk("A2", "200704 - 110592", 200704 - 110592, 90112, also=(200704, 110592))
R.chk("A2", "110592 / 200704 as a whole percent", 100 * 110592 / 200704, 55, nd=0)
R.chk("A2", "49 * 64 * 64", 49 * 64 * 64, 200704)
R.chk("A2", "3 * 9 * 64 * 64", 3 * 9 * 64 * 64, 110592)
R.check_spelling("y:2015", "twenty fifteen")

if __name__ == "__main__":
    out = os.path.dirname(os.path.abspath(__file__))
    for i, arg in enumerate(sys.argv[1:]):
        if arg == "--work":
            out = os.path.join(os.path.abspath(sys.argv[i + 2]), "script")
    sys.exit(R.finish(out))
