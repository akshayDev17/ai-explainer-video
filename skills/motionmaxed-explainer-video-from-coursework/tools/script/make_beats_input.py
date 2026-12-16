#!/usr/bin/env python3
"""Aligner output -> beats-input.json, beats.js and line-word-table.md, then validate them.

  make_beats_input.py [--work W | --audio DIR] [--video-id ID] [--lead S --gap S --tail S] [--min-coverage 0.5] [--align-log FILE] [--validate-only]

Inputs (in <work>/audio/, or --audio): script.json (the segments voiced), timeline.json (build-audio.mjs: windows, durations),
lines.json (align.mjs: per-line spans), narration/<key>.words.json (align.mjs: per-word times).
Outputs (same folder): beats-input.json, beats.js (window.BEATS_INPUT), line-word-table.md.

Spoken numbers. The transcriber writes a spoken decimal or percentage as digits ("twenty-seven point eight eight" -> "27.88", "25.03%,"), which never match the
script words, so the aligner leaves them unmatched (si -1) and coverage collapses on a numbers-heavy segment (0.455 on a worked-subtraction segment). A run of
unmatched transcript tokens that holds a digit, sitting between two matched words, and whose gap of script words is made ONLY of spoken-number words
(one..ninety, hundred, thousand, point, percent, minus, plus, 'and' between numbers, hyphenated compounds), is a spoken number the transcriber wrote as digits: those
script words count as COVERED (`numberWords`; coverage = (aligned + numberWords) / script words), the run's time span is shared among them, and the transcript tokens
take the line of the words they cover (a sentence that starts with a number is no longer cut short). Gaps with any other word stay unmatched: `--min-coverage`
(default 0.5) still fails them, and the unmatched words are listed so you can see whether they are numbers.

Untimed words. A script word the aligner could not time keeps start/end null (a scene cannot hang a sub-beat on it by `Beats.f`) but gets an ESTIMATED time:
`startEst` / `endEst` (scene time) with `est: "digits"` (inside the span of the digits the transcriber wrote for it) or `est: "gap"` (interpolated between the nearest
timed or estimated neighbours of its line). A scene uses it only through the explicit `B.fEst(id)` / `B.tEst(id)` calls, and beat-check reports how many estimated sub-beats it has.

What it does beyond copying the aligner's lines: it REPAIRS line times. A line's span covers every transcript word assigned to it (an
aligned word by its script word's line; a transcript word the aligner could not match inherits the line of the previous aligned word),
clamped to [0, wav duration] and forced monotonic. The aligner leaves the last words of a line unmatched when they are spoken numbers
or acronyms the transcriber writes differently, which makes its own line ends too early (measured 1.8 to 2.2 s too early on a six-segment slice). Per line it also
writes one entry per SCRIPT word with its start and end in SCENE time (aligned time + lead); a word the aligner could not match has
start and end null, and a scene cannot hang a sub-beat on it (use a neighbouring word or the line). Scene time is relative to the
segment's window start t0; lead (silence before the first word, default taken from the timeline) is already included.

Validation (exit 1 on any failure): windows tile and the last ends at the track total; line count equals the sentence count of the segment
text; lines are monotone and inside the window; every script word has an entry; words are monotone and within 0.1 s of their line; the
aligned count agrees with the null count; coverage (aligned/script words) per segment is printed, a warning below 0.8 and a failure
below --min-coverage. With --align-log the aligner's count of clamped (out-of-order) offsets is reported.
"""
import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import add_work_arg, audio_dir, read_json, sentences_of_text

WORD_TOLERANCE = 0.1       # seconds a word may stick out of its line
COVERAGE_WARN = 0.8
NUMBER_WORDS = set("""zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen
 twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion point percent minus plus negative""".split())


def is_number_word(w):
    """A script word that is part of a spoken number: 'twenty-seven', 'point', 'percent', 'five,' (punctuation ignored)."""
    parts = [p for p in re.sub(r"[^A-Za-z-]", "", w).lower().split("-") if p]
    return bool(parts) and all(p in NUMBER_WORDS for p in parts)


def is_number_gap(script_words, gap):
    """All the script words of the gap form spoken numbers ('and' allowed between two number words)."""
    for pos, k in enumerate(gap):
        w = script_words[k]
        if is_number_word(w):
            continue
        bare = re.sub(r"[^A-Za-z]", "", w).lower()
        if bare == "and" and 0 < pos < len(gap) - 1 and is_number_word(script_words[gap[pos - 1]]) and is_number_word(script_words[gap[pos + 1]]):
            continue
        return False
    return True


def digit_fills(script_words, words):
    """{script word index: (wav start, wav end)} for the script words covered by a run of unmatched transcript tokens that holds a digit (see the module doc),
    and {first transcript index of the run: (last index + 1, [covered script word indices])} to place the run's tokens on the lines of the words they cover."""
    fills, runs = {}, {}
    i, n = 0, len(words)
    while i < n:
        if words[i]["si"] >= 0:
            i += 1
            continue
        j = i
        while j < n and words[j]["si"] < 0:
            j += 1
        run = words[i:j]
        if any(re.search(r"\d", t["w"]) for t in run):
            a = words[i - 1]["si"] + 1 if i > 0 else 0
            b = words[j]["si"] - 1 if j < n else len(script_words) - 1
            gap = list(range(a, b + 1))
            if gap and is_number_gap(script_words, gap):
                s0, e0 = run[0]["s"], run[-1]["e"]
                wt = [max(1, len(re.sub(r"[^A-Za-z]", "", script_words[k]))) for k in gap]
                tot, acc = float(sum(wt)), 0
                for k, w_ in zip(gap, wt):
                    fills[k] = (s0 + (e0 - s0) * acc / tot, s0 + (e0 - s0) * (acc + w_) / tot)
                    acc += w_
                runs[i] = (j, gap)
        i = j
    return fills, runs


def estimate_untimed(ws, line_start, line_end):
    """Give every word of a line without a time a startEst/endEst (scene time): the digit-span estimates already on it stay; the rest share the space between the
    nearest timed or estimated neighbours equally (a lone word starts where the word before it ends). Estimates are clamped into the line and kept in word order."""
    def t_start(w):
        return w["start"] if w["start"] is not None else w.get("startEst")

    def t_end(w):
        return w["end"] if w["end"] is not None else w.get("endEst")
    i = 0
    while i < len(ws):
        if t_start(ws[i]) is not None:
            i += 1
            continue
        j = i
        while j < len(ws) and t_start(ws[j]) is None:
            j += 1
        left = line_start if i == 0 else t_end(ws[i - 1])
        right = line_end if j >= len(ws) else t_start(ws[j])
        right = max(left, right)
        m = j - i
        for k in range(m):
            ws[i + k]["startEst"] = round(left + (right - left) * k / m, 3)
            ws[i + k]["endEst"] = round(left + (right - left) * (k + 1) / m, 3)
            ws[i + k]["est"] = "gap"
        i = j
    prev = line_start
    for w in ws:                                    # clamp into the line and keep word order (only estimates move)
        if w["start"] is None:
            w["startEst"] = round(min(max(w["startEst"], prev, line_start), line_end), 3)
            w["endEst"] = round(min(max(w["endEst"], w["startEst"]), max(line_end, w["startEst"])), 3)
            prev = w["startEst"]
        else:
            prev = max(prev, w["start"])


def derive_timing(timeline, lead=None, gap=None, tail=None):
    """lead, gap, tail of the built track, read back from the timeline (build-audio does not store them): lead = speech start minus its window start,
    gap = next speech start minus this speech end, tail = track total minus the last speech end."""
    segs = timeline["segments"]
    if lead is None:
        lead = round(min(s["start"] - timeline["windows"][s["key"]]["start"] for s in segs), 3)
    if gap is None:
        gap = round(segs[1]["start"] - segs[0]["end"] - (segs[0].get("pad") or 0), 3) if len(segs) > 1 else 0.75
    if tail is None:
        tail = round(timeline["total"] - segs[-1]["end"] - (segs[-1].get("pad") or 0), 3)
    return lead, gap, tail


def repair_segment(seg, meta, win, lines_entry, words, lead):
    """One segment's lines with repaired times and per-word scene times. Returns (lines, comparison rows, empty line numbers, number of script words covered by digits)."""
    lines = lines_entry["lines"]
    script_words = seg["text"].split()
    line_of_script_word = {}
    for ln in lines:
        for w in range(ln["wordFrom"], ln["wordTo"] + 1):
            line_of_script_word[w] = ln["line"]
    fills, runs = digit_fills(script_words, words)
    assigned = [line_of_script_word.get(w["si"]) if w["si"] >= 0 else None for w in words]
    for i0, (j0, gap) in runs.items():                         # the digits a speaker said as a number belong to the line of the words they stand for
        for t in range(i0, j0):
            mid = (words[t]["s"] + words[t]["e"]) / 2
            k = min(gap, key=lambda g: 0 if fills[g][0] <= mid <= fills[g][1] else min(abs(mid - fills[g][0]), abs(mid - fills[g][1])))
            assigned[t] = line_of_script_word.get(k)
    prev = None
    for t, li in enumerate(assigned):                          # any other unmatched transcript word takes the previous aligned word's line
        if li is None:
            assigned[t] = prev
        else:
            prev = li
    first = next((a for a in assigned if a is not None), 0)
    assigned = [first if a is None else a for a in assigned]
    dur = meta["duration"]
    rep, empty = [], []
    for ln in lines:
        ws = [w for w, a in zip(words, assigned) if a == ln["line"]]
        if ws:
            s = max(0.0, min(w["s"] for w in ws))
            e = min(dur, max(w["e"] for w in ws))
        else:                    # no transcript word at all: keep the aligner's own span
            s, e = ln["start"], ln["end"]
            empty.append(ln["line"])
        rep.append({"line": ln["line"], "text": ln["text"], "wavStart": round(s, 3), "wavEnd": round(e, 3),
                    "wordFrom": ln["wordFrom"], "wordTo": ln["wordTo"], "nScriptWords": ln["wordTo"] - ln["wordFrom"] + 1,
                    "nMatched": sum(1 for w, a in zip(words, assigned) if a == ln["line"] and w["si"] >= 0),
                    "toolStart": ln["start"], "toolEnd": ln["end"]})
    for i in range(1, len(rep)):            # force monotone, never overlapping
        if rep[i]["wavStart"] < rep[i - 1]["wavEnd"]:
            rep[i]["wavStart"] = rep[i - 1]["wavEnd"]
        if rep[i]["wavEnd"] < rep[i]["wavStart"]:
            rep[i]["wavEnd"] = rep[i]["wavStart"]
    by_si = {w["si"]: w for w in words if w["si"] >= 0}
    for r in rep:
        r["start"] = round(r["wavStart"] + lead, 3)
        r["end"] = round(r["wavEnd"] + lead, 3)
        ws_ = []
        for si in range(r["wordFrom"], r["wordTo"] + 1):
            e_ = {"n": si - r["wordFrom"], "w": script_words[si],
                  "start": round(by_si[si]["s"] + lead, 3) if si in by_si else None,
                  "end": round(by_si[si]["e"] + lead, 3) if si in by_si else None}
            if si in fills:                                    # a spoken number the transcriber wrote as digits: an estimate inside the span of those digits
                e_.update(startEst=round(fills[si][0] + lead, 3), endEst=round(fills[si][1] + lead, 3), est="digits")
            ws_.append(e_)
        estimate_untimed(ws_, r["start"], r["end"])
        r["words"] = ws_
    cmp_rows = [(seg["key"], r["line"], round(r["wavStart"] - r["toolStart"], 3), round(r["wavEnd"] - r["toolEnd"], 3)) for r in rep]
    return rep, cmp_rows, empty, len(fills)


def build_doc(script, timeline, lines_doc, words_by_key, lead, gap, tail, video_id):
    """Pure transformation of the stage outputs into the beats-input document. Returns (doc, comparison rows, warnings)."""
    L = lines_doc["segments"]
    metas = {s["key"]: s for s in timeline["segments"]}
    out, cmp_rows, warnings = [], [], []
    for idx, seg in enumerate(script["segments"]):
        k = seg["key"]
        rep, rows, empty, n_digits = repair_segment(seg, metas[k], timeline["windows"][k], L[k], words_by_key[k], lead)
        cmp_rows += rows
        if empty:
            warnings.append(f"{k}: lines {empty} have no transcript word; the aligner's own span was kept")
        win, m = timeline["windows"][k], metas[k]
        n_words = len(seg["text"].split())
        out.append({"key": k, "index": idx, "t0": win["start"], "t1": win["end"], "windowDur": win["dur"],
                    "speechStart": m["start"], "speechEnd": m["end"], "speechDur": m["duration"], "lead": round(m["start"] - win["start"], 3),
                    "scriptWords": n_words, "alignedWords": L[k]["matched"], "numberWords": n_digits,
                    "coverage": round((L[k]["matched"] + n_digits) / n_words, 4), "lines": rep})
    doc = {"note": ("Times in seconds. t0/t1 = the segment render window on the GLOBAL timeline (windows tile: t1 of one = t0 of the next; last t1 = track total). "
                    "A line carries start/end in SCENE time = relative to t0 (what a scene anchors beats to; = wavStart + lead) and wavStart/wavEnd = relative to the segment WAV start (the speech). "
                    "lead = silence before the speech inside the window; gap = silence between segments; tail = silence after the last. "
                    "line index = sentence index in the segment text (script punctuation decides sentence ends)."),
           "video": video_id, "slice": [s["key"] for s in script["segments"]], "voice": timeline.get("voice"), "ttsModel": timeline.get("model"),
           "lead": lead, "gap": gap, "tail": tail, "total": timeline["total"], "segments": out}
    return doc, cmp_rows, warnings


def line_word_table(doc, title):
    """The reading table for scene authors: per segment, per line (start, end) and per script word (index n, word, start). '~' marks a word with no aligned
    time: its time is the ESTIMATE (`startEst`) written into beats-input.json, usable only through B.fEst / B.tEst."""
    L = [f"# Line and word table ({title})", "",
         "Generated from `beats-input.json` by make_beats_input.py; do not edit by hand.", "",
         f"All times are SCENE time in seconds, relative to the segment window start t0 (the {doc['lead']} s silent lead is already included). Author scenes as \"word N of line i\" "
         "(`{ id, line, word }` sub-beats); never type seconds. `~` marks a word the aligner could not match (a spoken number, a spelled-out acronym, a hyphenated compound): "
         "its time is an ESTIMATE, interpolated between its timed neighbours or taken from the span of the digits the transcriber wrote for it, accurate to a few tenths of a second. "
         "Hang a sub-beat on it with `est: true` in SCENE_BEATS and read it with `B.fEst(id)` / `B.tEst(id)` (plain `B.f` refuses it); beat-check counts such sub-beats. "
         "Word index n is 0-based inside the line; `n word@start`.", ""]
    for s in doc["segments"]:
        nlines = len(s["lines"])
        L.append(f"## {s['key']}  window {s['t0']} to {s['t1']} s (dur {s['windowDur']} s), speech {s['speechDur']} s, {nlines} lines, {s['scriptWords']} words, aligned {s['alignedWords']}"
                 + (f", digits-covered {s['numberWords']}" if s.get("numberWords") else ""))
        L.append("")
        for ln in s["lines"]:
            cells = []
            for w in ln["words"]:
                if w["start"] is not None:
                    cells.append(f"{w['n']} {w['w']}@{w['start']:.2f}")
                elif w.get("startEst") is not None:
                    cells.append(f"{w['n']} {w['w']}@~{w['startEst']:.2f}")
                else:
                    cells.append(f"{w['n']} {w['w']}@?")
            L.append(f"- line {ln['line']}  start {ln['start']:.2f}  end {ln['end']:.2f}: " + "  ".join(cells))
        L.append("")
    return "\n".join(L).rstrip("\n") + "\n"


def validate(doc, script, min_coverage=0.0, align_log=None):
    """-> (failures, report lines). Pure: reads the document and the script text only."""
    bad, rep = [], []

    def chk(c, m):
        if not c:
            bad.append(m)
    segs = doc["segments"]
    chk(abs(segs[0]["t0"]) < 1e-6, "first t0 is not 0")
    for i, s in enumerate(segs):
        if i:
            chk(abs(s["t0"] - segs[i - 1]["t1"]) < 1e-6, f"windows do not tile at {s['key']}")
    chk(abs(segs[-1]["t1"] - doc["total"]) < 0.02, f"last t1 {segs[-1]['t1']} is not the track total {doc['total']}")
    maxover = 0.0
    for s, sc in zip(segs, script["segments"]):
        nsent = len(sentences_of_text(sc["text"]))
        chk(len(s["lines"]) == nsent, f"{s['key']}: {len(s['lines'])} lines for {nsent} sentences")
        prev_end = prev_start = -1
        for ln in s["lines"]:
            chk(ln["start"] >= prev_start and ln["start"] >= prev_end - 1e-9, f"{s['key']} line {ln['line']}: starts at {ln['start']} before the previous line ends at {prev_end}")
            chk(ln["end"] >= ln["start"], f"{s['key']} line {ln['line']}: ends before it starts")
            chk(0 <= ln["start"] and ln["end"] <= s["windowDur"] + 1e-6, f"{s['key']} line {ln['line']}: outside its window")
            pw = -1
            for w in ln["words"]:
                if w["start"] is None:
                    if w.get("startEst") is not None:                      # an estimate must lie in its line and keep word order
                        chk(ln["start"] - 1e-6 <= w["startEst"] <= ln["end"] + 1e-6, f"{s['key']} line {ln['line']} word {w['n']}: estimate {w['startEst']} is outside its line")
                        chk(w["startEst"] >= pw - 1e-9, f"{s['key']} line {ln['line']} word {w['n']}: estimate {w['startEst']} is not in word order")
                        pw = max(pw, w["startEst"])
                    continue
                chk(w["start"] >= pw - 1e-9, f"{s['key']} line {ln['line']} word {w['n']}: not monotone")
                pw = w["start"]
                over = max(ln["start"] - w["start"], w["end"] - ln["end"])
                maxover = max(maxover, over)
                chk(over <= WORD_TOLERANCE, f"{s['key']} line {ln['line']} word {w['n']}: outside its line by {over:.3f} s")
            prev_end, prev_start = ln["end"], ln["start"]
        wf = sum(len(ln["words"]) for ln in s["lines"])
        chk(wf == s["scriptWords"], f"{s['key']}: {wf} word entries for {s['scriptWords']} script words")
        nn = sum(1 for ln in s["lines"] for w in ln["words"] if w["start"] is None)
        chk(s["scriptWords"] - nn == s["alignedWords"], f"{s['key']}: aligned count {s['scriptWords'] - nn} by the entries, {s['alignedWords']} by the aligner")
        chk(s["coverage"] >= min_coverage, f"{s['key']}: coverage {s['coverage']:.3f} is below {min_coverage} (aligned {s['alignedWords']} + digit-covered {s.get('numberWords', 0)} of {s['scriptWords']} words); "
            "look at the unmatched words below: if they are spoken numbers or acronyms, re-run with --min-coverage <lower> and record the value and the reason in HANDOFF-notes.md; otherwise check the audio and the transcript")
        warn = "  WARNING coverage below %.0f%%: check the audio and the transcript" % (100 * COVERAGE_WARN) if s["coverage"] < COVERAGE_WARN else ""
        rep.append(f"{s['key']} t0 {s['t0']} t1 {s['t1']} lines {len(s['lines'])} sentences {nsent} words {s['scriptWords']} aligned {s['alignedWords']} digit-covered {s.get('numberWords', 0)} coverage {s['coverage']:.3f} unaligned {nn}{warn}")
        if s["coverage"] < COVERAGE_WARN:
            left = [f"{ln['line']}.{w['n']}:{w['w']}" for ln in s["lines"] for w in ln["words"] if w["start"] is None and w.get("est") != "digits"]
            rep.append(f"  unmatched words of {s['key']} not covered by digits (line.index:word): " + " ".join(left[:40]) + (" ..." if len(left) > 40 else ""))
    rep.append(f"largest word overshoot beyond its line span: {maxover:.3f} s (tolerance {WORD_TOLERANCE})")
    if align_log and os.path.exists(align_log):
        log = open(align_log, encoding="utf-8").read()
        tot = sum(int(m) for m in re.findall(r"(\d+) word offset\(s\) came back out of order", log))
        per_segment = re.findall(r"([\w.-]+-\d+): (\d+) word offset", log)
        rep.append(f"clamped offsets per align log: {tot} {per_segment}")
    return bad, rep


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    add_work_arg(p)
    p.add_argument("--audio", help="the audio folder (default <work>/audio)")
    p.add_argument("--video-id", help="'video' field of beats-input.json (default: the key prefix of the first segment)")
    p.add_argument("--lead", type=float); p.add_argument("--gap", type=float); p.add_argument("--tail", type=float)
    p.add_argument("--min-coverage", type=float, default=0.5, help="fail when a segment's aligned/script words is below this (default 0.5)")
    p.add_argument("--align-log", help="the aligner's log, for the clamped-offset report")
    p.add_argument("--validate-only", action="store_true", help="validate an existing beats-input.json without rebuilding it")
    a = p.parse_args(argv)
    D = os.path.abspath(a.audio) if a.audio else audio_dir(a.work)
    need = ["script.json", "timeline.json"] + ([] if a.validate_only else ["lines.json"])
    for n in need:
        if not os.path.exists(os.path.join(D, n)):
            raise SystemExit(f"error: {os.path.join(D, n)} not found (run build-audio.mjs and align.mjs --whole-track first)")
    script = read_json(f"{D}/script.json")
    if a.validate_only:
        doc = read_json(f"{D}/beats-input.json")
    else:
        tl = read_json(f"{D}/timeline.json")
        lines_doc = read_json(f"{D}/lines.json")
        words_by_key = {}
        for seg in script["segments"]:
            wp = f"{D}/narration/{seg['key']}.words.json"
            if not os.path.exists(wp):
                raise SystemExit(f"error: {wp} not found")
            words_by_key[seg["key"]] = read_json(wp)["words"]
        lead, gap, tail = derive_timing(tl, a.lead, a.gap, a.tail)
        first_key = script["segments"][0]["key"]
        video_id = a.video_id or first_key.rsplit("-", 1)[0]
        doc, cmp_rows, warnings = build_doc(script, tl, lines_doc, words_by_key, lead, gap, tail, video_id)
        with open(f"{D}/beats-input.json", "w", encoding="utf-8") as f:
            json.dump(doc, f, indent=1)
        with open(f"{D}/beats.js", "w", encoding="utf-8") as f:
            f.write("// Generated by make_beats_input.py from beats-input.json; do not edit.\nwindow.BEATS_INPUT = " + json.dumps(doc, indent=1) + ";\n")
        title = f"{doc['slice'][0]} to {doc['slice'][-1]}" if len(doc["slice"]) > 1 else doc["slice"][0]
        with open(f"{D}/line-word-table.md", "w", encoding="utf-8") as f:
            f.write(line_word_table(doc, title))
        print("lead", lead, "gap", gap, "tail", tail)
        print("repaired minus tool (start, end), seconds:")
        for r in cmp_rows:
            print(" ", *r)
        for w in warnings:
            print("WARNING", w)
    bad, rep = validate(doc, script, a.min_coverage, a.align_log)
    for r in rep:
        print(r)
    for b in bad:
        print("FAIL", b)
    print("VALIDATION", "PASS" if not bad else f"FAIL ({len(bad)})")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
