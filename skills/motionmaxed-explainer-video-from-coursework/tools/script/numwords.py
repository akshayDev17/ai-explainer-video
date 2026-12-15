# Spoken-number rendering for narration placeholders: [[10.07]], [[5247]], [[11x11]], [[y:2009]].
# Known limit: a year reads as 'twenty oh nine' (y:2009); the trace check parses 'twenty fifteen' and 'twenty oh nine' as years.
import re
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()

def _lt1000(n):
    out = []
    if n >= 100:
        out.append(ONES[n // 100] + " hundred"); n %= 100
    if n >= 20:
        t = TENS[n // 10]; n %= 10
        out.append(t + ("-" + ONES[n] if n else ""))
    elif n > 0 or not out:
        if n or not out: out.append(ONES[n])
    return " ".join(out)

def cardinal(n):
    if n == 0: return "zero"
    parts = []
    for div, name in ((10**9, "billion"), (10**6, "million"), (10**3, "thousand")):
        if n >= div:
            parts.append(_lt1000(n // div) + " " + name); n %= div
    if n: parts.append(_lt1000(n))
    return ", ".join(parts)

def year(n):
    if n == 2000: return "two thousand"          # not 'twenty hundred'
    hi, lo = divmod(n, 100)
    if lo == 0: return cardinal(hi) + " hundred"
    lo_w = ("oh " + ONES[lo]) if lo < 10 else cardinal(lo)
    return cardinal(hi) + " " + lo_w

def spell(spec):
    """spec is the text inside [[...]]; returns (words, [numeric values])."""
    if spec.startswith("y:"):
        n = int(spec[2:]); return year(n), [n]
    if "x" in spec:
        a, b = spec.split("x"); return cardinal(int(a)) + " by " + cardinal(int(b)), [int(a), int(b)]
    if "." in spec:
        i, d = spec.split("."); return cardinal(int(i)) + " point " + " ".join(ONES[int(c)] for c in d), [float(spec)]
    return cardinal(int(spec)), [int(spec)]
