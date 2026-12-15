#!/usr/bin/env python3
"""Per-line duration estimates from the narration text, so storyboards can start before the audio exists (D40).

  estimate-durations.py [--work W] [--script FILE] [--segments 1-3] [--wpm 155] [--calibrate TIMELINE.json] [--out FILE]

Reads the segments to storyboard from --script (default <work>/audio/script.json when it exists, else <work>/script/segments/segments.json),
optionally only --segments. A line is a sentence (the aligner's and the beats' unit); its duration is its word count / wpm * 60, and the
lines of a segment tile with no pause between them (the pace is measured over whole segments, pauses included). Segment windows are laid
out the way build-audio.mjs lays them out (lead before the first word, gap between segments, tail after the last).

Writes <work>/audio/estimates.json in the shape of beats-input.json, with "estimated": true: segments[].t0/t1/windowDur/lines[]{line,text,
start,end,wordFrom,wordTo,words[]}. A storyboard author anchors beats to line index and word index as with measured data; at build time the
beats are bound to the measured beats-input.json (the measured values always win, D17), and a line whose real duration breaks the storyboard
is fixed then (widen the range, redesign the beat, pad only as a last resort).

--wpm: the pace; default 155 (151 to 171 measured on two sections, 141 on a third: a slower voice or a dense
section runs longer, so treat the estimate as about +-10 percent). --calibrate TIMELINE.json measures the pace from a built timeline of the
same voice (total script words of its segments / total speech seconds) and uses it instead.
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import add_work_arg, audio_dir, read_json, script_dir, sentences_of_text, segments_of
from make_script_json import parse_segments

LEAD, GAP, TAIL = 0.6, 0.75, 1.6        # build-audio.mjs defaults


def measured_wpm(timeline, segs):
    words = {s["key"]: len(s["text"].split()) for s in segs}
    pairs = [(words[s["key"]], s["duration"]) for s in timeline["segments"] if s["key"] in words]
    if not pairs:
        raise SystemExit("error: --calibrate: no segment of the timeline is in the script")
    return sum(w for w, _ in pairs) * 60.0 / sum(d for _, d in pairs)


def estimate(segs, wpm, lead=LEAD, gap=GAP, tail=TAIL):
    """Pure: segments [{key, text}] -> the estimates document (windows laid out like build-audio.mjs)."""
    out, cursor = [], lead
    spans = []
    for sg in segs:
        dur = len(sg["text"].split()) * 60.0 / wpm
        spans.append((sg, cursor, dur))
        cursor += dur + gap
    total = cursor - gap + tail
    for i, (sg, start, dur) in enumerate(spans):
        t0 = 0.0 if i == 0 else start - lead
        t1 = total if i == len(spans) - 1 else spans[i + 1][1] - lead
        words = sg["text"].split()
        lines, wi = [], 0
        for li, sent in enumerate(sentences_of_text(sg["text"])):
            n = len(sent.split())
            ls = lead + (wi / len(words)) * dur
            le = lead + ((wi + n) / len(words)) * dur
            lines.append({"line": li, "text": sent, "start": round(ls, 3), "end": round(le, 3), "wordFrom": wi, "wordTo": wi + n - 1,
                          "words": [{"n": k, "w": words[wi + k], "start": round(lead + ((wi + k) / len(words)) * dur, 3),
                                     "end": round(lead + ((wi + k + 1) / len(words)) * dur, 3)} for k in range(n)]})
            wi += n
        out.append({"key": sg["key"], "index": i, "t0": round(t0, 3), "t1": round(t1, 3), "windowDur": round(t1 - t0, 3),
                    "speechStart": round(start, 3), "speechEnd": round(start + dur, 3), "speechDur": round(dur, 3), "lead": lead,
                    "scriptWords": len(words), "lines": lines})
    return {"estimated": True, "note": "ESTIMATE from word count, not measured audio. Line times are scene time (relative to the segment window start t0, lead included).",
            "wpm": round(wpm, 2), "lead": lead, "gap": gap, "tail": tail, "total": round(total, 3), "slice": [s["key"] for s in segs], "segments": out}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    add_work_arg(p)
    p.add_argument("--script", help="script.json or segments.json")
    p.add_argument("--segments", help="segment numbers, e.g. 1-3 (default all)")
    p.add_argument("--wpm", type=float, default=155.0)
    p.add_argument("--calibrate", help="a built timeline.json whose measured pace replaces --wpm")
    p.add_argument("--out", help="default <work>/audio/estimates.json")
    a = p.parse_args(argv)
    work = os.path.abspath(a.work)
    src = a.script
    if not src:
        src = os.path.join(audio_dir(work), "script.json")
        if not os.path.exists(src):
            src = os.path.join(script_dir(work), "segments", "segments.json")
    if not os.path.exists(src):
        raise SystemExit(f"error: {src} not found (run script_tools.py split first)")
    segs = segments_of(read_json(src))
    chosen = parse_segments(a.segments, len(segs))
    segs = [segs[i - 1] for i in chosen]
    wpm = measured_wpm(read_json(a.calibrate), segs) if a.calibrate else a.wpm
    doc = estimate(segs, wpm)
    out = a.out or os.path.join(audio_dir(work), "estimates.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(doc, open(out, "w", encoding="utf-8"), indent=1)
    print(f"{len(segs)} segments, {sum(s['scriptWords'] for s in doc['segments'])} words at {doc['wpm']} wpm: {doc['total']} s -> {out}")
    for s in doc["segments"]:
        print(f"  {s['key']}  window {s['t0']} to {s['t1']} s, speech {s['speechDur']} s, {len(s['lines'])} lines")
    return 0


if __name__ == "__main__":
    sys.exit(main())
