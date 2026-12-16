"""Shared by the script-tool tests: a fresh work folder from the fixture, a tool runner, a deterministic fake of the audio and alignment outputs."""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.normpath(os.path.join(HERE, "..", "..", "tools", "script"))
FIXTURE = os.path.join(HERE, "fixture")
SHARED_TOOLS = os.path.normpath(os.path.join(HERE, "..", "..", "..", "explainer-video-from-coursework", "tools"))
sys.path.insert(0, TOOLS)


def new_work():
    """A temporary work folder holding a copy of the fixture (source.md and script/); the caller removes it."""
    d = tempfile.mkdtemp(prefix="script-test-")
    shutil.copytree(FIXTURE, d, dirs_exist_ok=True)
    return d


def tool(name, *args, work=None):
    """Run a tool of tools/script; returns (exit code, combined output)."""
    cmd = ([sys.executable] if name.endswith(".py") else ["node"]) + [os.path.join(TOOLS, name), *args]
    if work:
        cmd += ["--work", work]
    env = dict(os.environ, EXPLAINER_SCRIPT_TOOLS=TOOLS)
    p = subprocess.run(cmd, capture_output=True, text=True, env=env)
    return p.returncode, p.stdout + p.stderr


def recompute(work):
    """Run the work folder's own recompute_numbers.py (built from the template)."""
    env = dict(os.environ, EXPLAINER_SCRIPT_TOOLS=TOOLS)
    p = subprocess.run([sys.executable, os.path.join(work, "script", "recompute_numbers.py"), "--work", work], capture_output=True, text=True, env=env)
    return p.returncode, p.stdout + p.stderr


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def edit(path, old, new):
    text = read(path)
    assert old in text, f"{old!r} not in {path}"
    write(path, text.replace(old, new, 1))


def make_fake_audio(work, drop_last_words_of_first_line=2, pace=0.35):
    """Write timeline.json, lines.json and narration/<key>.words.json the way build-audio.mjs and align.mjs would for <work>/audio/script.json.

    Deterministic: every script word takes `pace` seconds, a sentence end adds 0.2 s. In the first segment's first line the last
    `drop_last_words_of_first_line` script words are heard as ONE transcript word the aligner cannot match (si = -1), as happens with spoken
    numbers; the aligner's own line then ends too early, which make_beats_input.py repairs.
    """
    import re
    A = os.path.join(work, "audio")
    script = json.load(open(os.path.join(A, "script.json")))
    os.makedirs(os.path.join(A, "narration"), exist_ok=True)
    LEAD, GAP, TAIL = 0.6, 0.75, 1.6
    segs, lines_doc, cursor = [], {"segments": {}}, LEAD
    for si, seg in enumerate(script["segments"]):
        words = seg["text"].split()
        sents = [s for s in re.split(r"(?<=[.!?])\s+", seg["text"].strip()) if s]
        t, wi, transcript, line_spans, matched = 0.0, 0, [], [], 0
        for li, sent in enumerate(sents):
            n = len(sent.split())
            first_t = t
            drop = drop_last_words_of_first_line if (si == 0 and li == 0) else 0
            keep = n - drop
            for k in range(keep):
                transcript.append({"w": words[wi + k], "s": round(t, 3), "e": round(t + pace, 3), "si": wi + k})
                t += pace
                matched += 1
            last_matched_end = t
            if drop:
                transcript.append({"w": "5%", "s": round(t, 3), "e": round(t + pace * drop, 3), "si": -1})
                t += pace * drop
            line_spans.append({"line": li, "text": sent, "start": round(first_t, 3), "end": round(last_matched_end, 3), "wordFrom": wi, "wordTo": wi + n - 1})
            wi += n
            t += 0.2
        dur = round(t, 3)
        json.dump({"key": seg["key"], "words": transcript}, open(os.path.join(A, "narration", f"{seg['key']}.words.json"), "w"))
        lines_doc["segments"][seg["key"]] = {"total": dur, "lead": LEAD, "words": len(words), "matched": matched, "lines": line_spans}
        segs.append({"key": seg["key"], "start": round(cursor, 3), "end": round(cursor + dur, 3), "duration": dur, "pad": 0, "words": len(words), "cached": False})
        cursor += dur + GAP
    total = round(cursor - GAP + TAIL, 3)
    windows = {}
    for i, sg in enumerate(segs):
        w0 = 0 if i == 0 else sg["start"] - LEAD
        w1 = total if i == len(segs) - 1 else segs[i + 1]["start"] - LEAD
        windows[sg["key"]] = {"start": round(w0, 3), "end": round(w1, 3), "dur": round(w1 - w0, 3)}
    json.dump({"voice": "Test", "model": "test-tts", "measured": True, "total": total, "segments": segs, "windows": windows}, open(os.path.join(A, "timeline.json"), "w"), indent=1)
    json.dump(lines_doc, open(os.path.join(A, "lines.json"), "w"), indent=1)
    return script
