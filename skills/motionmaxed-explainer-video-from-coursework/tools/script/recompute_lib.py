"""Recompute library: the helpers a section's recompute_numbers.py uses (CLAUDE.md 'Script generation', step 6).

A section's recompute script (built from recompute_numbers.template.py) recomputes in Python every derived number the narration states and
compares it with the stated value. This library holds what is the same for every section: the comparison, the log lines and the two output
files, so the section's script holds only its own arithmetic.

    from recompute_lib import Recompute
    R = Recompute()
    R.chk("A12", "9*64*64", 9 * 64 * 64, 36864)                       # id of the ADDED row (or T row), label, computed, stated
    R.chk("A12", "ratio as percent", 100 * 110592 / 200704, 55, nd=0)   # nd: round the computed value to nd places before comparing
    R.chk("A13", "rho(2)", Fraction(18, 25), Fraction(18, 25), also=(18, 25))   # also: more numbers the narration says under this row
    R.note("model has 138,357,544 parameters")                              # an INFO line: evidence kept in the log, not compared
    R.check_spelling("y:2009", "twenty oh nine")                        # numwords.spell round trip of a placeholder
    sys.exit(R.finish(out_dir))                                        # writes numbers.log and numbers.json, returns 1 on any mismatch

numbers.json maps each id to the numbers the narration may say under it ({"A12": [36864, 64, 9]}); script_tools.py trace and
trace_build.py read it, so a number the narration says under a row that is neither in the source nor listed here is flagged.
Use Decimal for decimal arithmetic you want exact (Decimal("10.07") - Decimal("6.67") is 3.40, the float is 3.4000000000000004).
"""
import json
import os
from decimal import Decimal
from fractions import Fraction

from numwords import spell


def json_value(x):
    """A value for numbers.json: ints and floats as they are, Decimals as floats, anything else (bool, tuple, Fraction) as None."""
    if isinstance(x, bool):
        return None
    if isinstance(x, (int, float)):
        return x
    if isinstance(x, Decimal):
        return float(x)
    return None


class Recompute:
    def __init__(self):
        self.log = []
        self.nums = {}
        self.bad = []

    def chk(self, aid, label, value, stated, nd=None, also=()):
        v = round(value, nd) if nd is not None else value
        ok = (v == stated)
        self.log.append(f"{'OK  ' if ok else 'FAIL'} {aid:4} {label} = {value!r}" + (f" -> rounded {nd}dp {v!r}" if nd is not None else "") + f" | stated {stated!r}")
        if not ok:
            self.bad.append((aid, label, v, stated))
        self.nums.setdefault(aid, [])
        for x in (stated, *also):
            jx = json_value(x)
            if jx is not None and jx not in self.nums[aid]:
                self.nums[aid].append(jx)
        return ok

    def note(self, text):
        self.log.append(f"INFO  {text}")

    def check_spelling(self, spec, expected_words):
        """numwords.spell(spec) must give expected_words (the log keeps the pair, so a mis-spelled placeholder cannot slip in)."""
        w, _ = spell(spec)
        ok = (w == expected_words)
        self.log.append(f"{'OK  ' if ok else 'FAIL'} SPELL {spec} -> {w!r} | expected {expected_words!r}")
        if not ok:
            self.bad.append(("SPELL", spec, w, expected_words))
        return ok

    def finish(self, out_dir):
        """Write <out_dir>/numbers.log and numbers.json, print the log, return the exit code (1 if any check failed)."""
        os.makedirs(out_dir, exist_ok=True)
        with open(os.path.join(out_dir, "numbers.log"), "w", encoding="utf-8") as f:
            f.write("\n".join(self.log) + "\n")
        with open(os.path.join(out_dir, "numbers.json"), "w", encoding="utf-8") as f:
            json.dump(self.nums, f, indent=1)
        print("\n".join(self.log))
        print(f"recompute: {len(self.log)} lines, {len(self.bad)} failures")
        for b in self.bad:
            print("MISMATCH", b)
        return 1 if self.bad else 0
