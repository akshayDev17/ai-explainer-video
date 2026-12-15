"""Helpers shared by the seeded-fault scripts: edit a COPY of the segments, run trace_build.py on it, read back what it said."""
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trace_build as tb
from common import read_json, script_dir, write_json
from numwords import spell

TOOLS = os.path.dirname(os.path.abspath(__file__))


def load_segments(work):
    return read_json(os.path.join(script_dir(work), "segments", "segments.json"))


def copy_of(segs):
    return json.loads(json.dumps(segs))


def segment(segs, n):
    """The n-th segment (1-based position) of a copy."""
    return segs[n - 1]


def run_trace_build(work, segs, outdir, extra=()):
    """Write segs as <outdir>/segments.json, run trace_build.py there; returns (exit code, stdout lines, parsed trace-build.json)."""
    os.makedirs(outdir, exist_ok=True)
    seg_path = os.path.join(outdir, "segments.json")
    write_json(seg_path, segs, indent=1)
    p = subprocess.run([sys.executable, os.path.join(TOOLS, "trace_build.py"), "--work", work, "--script", seg_path, "--out", outdir, *extra],
                       capture_output=True, text=True)
    return p.returncode, p.stdout.splitlines(), read_json(os.path.join(outdir, "trace-build.json"))


def section_numbers_text(work, cfg):
    """Every digit and number word that appears anywhere a number could be traced to: the section's source lines, numbers.log, numbers.json, added-claims.md."""
    sd = script_dir(work)
    lo, hi = (int(x) for x in str(cfg["lines"]).split("-"))
    lines = open(cfg["source"], encoding="utf-8").read().split("\n")[lo - 1:hi]
    parts = [" ".join(lines)]
    for name in ("numbers.log", "numbers.json", "added-claims.md"):
        p = os.path.join(sd, name)
        if os.path.exists(p):
            parts.append(open(p, encoding="utf-8").read())
    return " ".join(parts).replace("{,}", ",")


def value_is_known(text, v):
    """True if the integer v is written anywhere in text as digits (with or without thousands commas) or as a number word."""
    plain = re.sub(r"(?<=\d),(?=\d{3})", "", text)
    if re.search(rf"(?<![\d.]){v}(?![\d])", plain):
        return True
    if v <= 20:
        return re.search(rf"\b{spell(str(v))[0]}\b", text, re.I) is not None
    return False


def unused_values(text, candidates, k):
    return [v for v in candidates if not value_is_known(text, v)][:k]


def say(v):
    return spell(str(v))[0]


def respell(m, delta=1):
    """The spoken form of a mention with its value changed (sizes: the first part; decimals: the last digit), or None."""
    if m["form"] == "size":
        parts = list(m["parts"])
        parts[0] += delta
        return spell("x".join(str(x) for x in parts))[0] if len(parts) == 2 else None
    if m["form"] in ("cardinal", "digits") and isinstance(m["value"], int):
        return spell(str(m["value"] + delta))[0]
    if m["form"] == "decimal":
        i, d = str(m["value"]).split(".")
        d = d[:-1] + str((int(d[-1]) + delta) % 10)
        return spell(f"{i}.{d}")[0]
    return None


def replace_mention(text, sentence_index, m_start, m_end, new):
    """Replace chars [m_start, m_end) of the sentence_index-th sentence (tb's own sentence split) of text with new."""
    parts = [(mm.start(), mm.group(0)) for mm in re.finditer(r"[^.?!]+(?:[.?!]+|$)", text.strip())]
    off, raw = parts[sentence_index]
    lead = len(raw) - len(raw.lstrip())
    a = off + lead + m_start
    b = off + lead + m_end
    return text[:a] + new + text[b:]


def sentences_of(text):
    return [(mm.group(0).strip()) for mm in re.finditer(r"[^.?!]+(?:[.?!]+|$)", text.strip()) if mm.group(0).strip()]


def locate_mention(sentence, mention_id):
    """(start, end) characters of the mention `mention_id` (…nK = the K-th number mention of its sentence, as trace_build.py numbers them) inside the sentence."""
    k = int(mention_id.rsplit(".n", 1)[1])
    m = tb.number_mentions(sentence)[k - 1]
    return m["start"], m["end_char"]
