#!/usr/bin/env python3
"""segments/ + tags -> <work>/audio/script.json, the file the shared build-audio.mjs voices.

  make_script_json.py [--work W] [--segments 1-6] [--out FILE]

--segments picks the slice to voice by segment number (the NN of <key_prefix>-NN): `1-6`, `3`, `1,4,7-9`; default all.
Keys keep their numbering, so a slice's segments are the same files as in the full film. The first N segments are a first-class
option: the audio, alignment and scene stages can start on segments 1-3 while the rest of the script is still being checked.
Inputs: <work>/script/segments/segments.json, sentences.json, trace_rows.py (optional), section.json.
Each segment: key, text, style, visual (the source lines its tags cite), covers. planTargetMinutes is words of the WHOLE section / wpm.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import add_work_arg, audio_dir, load_rows, load_section, read_json, script_dir, write_json


def parse_segments(spec, n):
    """'1-6' / '3' / '1,4,7-9' -> sorted list of 1-based segment numbers, each within 1..n."""
    if spec in (None, "", "all"):
        return list(range(1, n + 1))
    out = set()
    for part in str(spec).split(","):
        part = part.strip()
        lo, _, hi = part.partition("-")
        if not lo.isdigit() or (hi and not hi.isdigit()):
            raise SystemExit(f"error: --segments {spec!r}: expected numbers like 1-6 or 1,4,7-9")
        a, b = int(lo), int(hi or lo)
        if a < 1 or b > n or a > b:
            raise SystemExit(f"error: --segments {spec!r}: the script has {n} segments (1-{n})")
        out.update(range(a, b + 1))
    return sorted(out)


def build_script_json(cfg, meta, sentences, rows, chosen):
    """Pure transformation: section settings + segments + sentence tags + trace rows -> the script.json document."""
    T = {r[0]: r for r in rows.T} if rows else {}
    exclude = set(cfg["visual_exclude_rows"])
    words = sum(len(m["text"].split()) for m in meta)
    segs = []
    for i in chosen:
        m = meta[i - 1]
        lo, hi = 999999, 0
        for s in sentences:
            if s["p"] == m["paragraph"] and s["text"] in m["text"]:
                for t in s["tags"]:
                    if t in T and t not in exclude:
                        lo, hi = min(lo, T[t][1]), max(hi, T[t][2])
        segs.append({"key": m["key"], "text": m["text"], "style": cfg["style"],
                     "visual": f"source lines {lo}-{hi} of {cfg['source_label']}" if hi else "no source lines (connective)",
                     "covers": cfg["covers"]})
    return {"videoIndex": cfg["video_index"], "title": cfg["title"], "form": cfg["form"],
            "planTargetMinutes": round(words / cfg["wpm"], 1), "segments": segs}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    add_work_arg(p)
    p.add_argument("--segments", help="segment numbers to voice, e.g. 1-6 (default: all)")
    p.add_argument("--out", help="default <work>/audio/script.json")
    a = p.parse_args(argv)
    work = os.path.abspath(a.work)
    sd = script_dir(work)
    cfg = load_section(work)
    meta = read_json(os.path.join(sd, "segments", "segments.json"))
    sentences = read_json(os.path.join(sd, "sentences.json"))
    rows_path = os.path.join(sd, "trace_rows.py")
    rows = load_rows(rows_path, "trace_rows") if os.path.exists(rows_path) else None
    chosen = parse_segments(a.segments, len(meta))
    doc = build_script_json(cfg, meta, sentences, rows, chosen)
    out = a.out or os.path.join(audio_dir(work), "script.json")
    write_json(out, doc, indent=1)
    print(f"{len(doc['segments'])} segments ({doc['segments'][0]['key']} .. {doc['segments'][-1]['key']}) -> {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
