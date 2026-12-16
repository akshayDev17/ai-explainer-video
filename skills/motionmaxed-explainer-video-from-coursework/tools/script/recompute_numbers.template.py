#!/usr/bin/env python3
"""Recompute every derived number the narration of THIS section states (CLAUDE.md 'Script generation', step 6).

Copy this file to <work>/script/recompute_numbers.py (script_tools.py init does it) and replace the EXAMPLE block with the section's own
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

# ---- EXAMPLE (delete): row "EXAMPLE" of trace_rows.A, an arithmetic row whose narration says "ten minus eight is two percentage points"
R.chk("EXAMPLE", "10 - 8 percentage points", 10 - 8, 2, also=(10, 8))
R.chk("EXAMPLE", "exact decimal difference 10.07 - 6.67", D("10.07") - D("6.67"), D("3.40"), also=(10.07, 6.67))
R.chk("EXAMPLE", "3/20 is exactly 0.15", Fraction(3, 20), Fraction("0.15"))
R.check_spelling("y:2009", "twenty oh nine")      # keep one line per unusual placeholder form the narration uses
# ---- END EXAMPLE

if __name__ == "__main__":
    out = os.path.dirname(os.path.abspath(__file__))
    for i, arg in enumerate(sys.argv[1:]):
        if arg == "--work":
            out = os.path.join(os.path.abspath(sys.argv[i + 2]), "script")
    sys.exit(R.finish(out))
