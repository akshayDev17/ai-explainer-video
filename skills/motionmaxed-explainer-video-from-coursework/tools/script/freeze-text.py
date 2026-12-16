#!/usr/bin/env python3
"""The freeze rule (D40): narration text is frozen before storyboards and audio start from it; a change after the lock is named.

  freeze-text.py lock  [--work W] [--segments 1-3] [--script FILE]    write/refresh <work>/script/script.lock.json for the chosen segments
  freeze-text.py check [--work W] [--script FILE]                      exit 1 and name every locked segment whose text changed, vanished, or whose number moved

The lock holds the sha256 of each locked segment's text (the exact string the voice would speak) and of the whole locked text. `lock` takes
the segments to freeze (default all); locking the first N segments lets audio and storyboards start on them while later segments are still
being checked (D40). Re-running `lock` on a segment that has changed re-freezes it with its new text and says so: that is the explicit way
to accept a text change, after which that segment's audio, alignment, beats and scene are stale and are redone. `check` ignores unlocked
segments. Default segments source: <work>/script/segments/segments.json.
"""
import argparse
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import add_work_arg, read_json, script_dir, segments_of, write_json
from make_script_json import parse_segments

LOCK = "script.lock.json"


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def load_segments(work, script):
    path = script or os.path.join(script_dir(work), "segments", "segments.json")
    if not os.path.exists(path):
        raise SystemExit(f"error: {path} not found (run script_tools.py split first)")
    return segments_of(read_json(path))


def make_lock(old, segs, chosen):
    """Pure: the lock document after locking segments `chosen` (1-based positions) of segs, on top of the old lock (or None)."""
    entries = dict(old["segments"]) if old else {}
    for i in chosen:
        s = segs[i - 1]
        entries[s["key"]] = {"number": i, "sha256": sha(s["text"]), "words": len(s["text"].split())}
    return {"note": "Narration text frozen (D40). Change a locked segment only by re-locking it; its audio, alignment, beats and scene are then stale.",
            "segments": entries}


def compare(lock, segs):
    """Pure: the problems between a lock and the current segments. Each is (kind, key, detail)."""
    now = {s["key"]: (i, s) for i, s in enumerate(segs, 1)}
    problems = []
    for key, e in lock["segments"].items():
        if key not in now:
            problems.append(("removed", key, "the segment no longer exists"))
            continue
        i, s = now[key]
        if sha(s["text"]) != e["sha256"]:
            problems.append(("changed", key, f"text changed after the lock ({e['words']} words locked, {len(s['text'].split())} now)"))
        elif i != e["number"]:
            problems.append(("moved", key, f"locked as segment {e['number']}, now segment {i}"))
    return problems


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("command", choices=["lock", "check"])
    add_work_arg(p)
    p.add_argument("--segments", help="lock: segment numbers to freeze, e.g. 1-3 (default all)")
    p.add_argument("--script", help="segments.json or script.json to read (default <work>/script/segments/segments.json)")
    a = p.parse_args(argv)
    work = os.path.abspath(a.work)
    lock_path = os.path.join(script_dir(work), LOCK)
    segs = load_segments(work, a.script)
    old = read_json(lock_path) if os.path.exists(lock_path) else None
    if a.command == "lock":
        chosen = parse_segments(a.segments, len(segs))
        if old:
            for kind, key, detail in compare({"segments": {k: v for k, v in old["segments"].items() if k in {segs[i - 1]["key"] for i in chosen}}}, segs):
                print(f"re-locked {key}: {detail}")
        doc = make_lock(old, segs, chosen)
        write_json(lock_path, doc, indent=1)
        print(f"locked {len(chosen)} segments ({segs[chosen[0] - 1]['key']} .. {segs[chosen[-1] - 1]['key']}); {len(doc['segments'])} of {len(segs)} segments frozen -> {lock_path}")
        return 0
    if not old:
        print(f"no lock at {lock_path}: nothing is frozen (run `lock` first)")
        return 1
    problems = compare(old, segs)
    unlocked = [s["key"] for s in segs if s["key"] not in old["segments"]]
    for kind, key, detail in problems:
        print(f"FLAG {key}: {kind}: {detail}")
    print(f"freeze check: {len(old['segments'])} locked, {len(unlocked)} not yet locked, {len(problems)} problems")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
