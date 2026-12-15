#!/usr/bin/env python3
# PROTOTYPE - throwaway (spike2 tracer, stage group B). Own copy; skills/ is not edited.
# Builds beats-input.json and beats.js from align.mjs output (lines.json + narration/*.words.json),
# repairing line times: a line's span covers EVERY transcript word assigned to it
# (aligned words by their script-word line; transcript words the LCS could not match
# inherit the line of the previous aligned word), clamped to [0, wav duration], forced monotonic.
# Usage: python3 make_beats_input.py /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio
import json, re, os
import sys
D = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.getcwd()
script = json.load(open(f'{D}/script.json'))
tl = json.load(open(f'{D}/timeline.json'))
L = json.load(open(f'{D}/lines.json'))['segments']
segs_meta = {s['key']: s for s in tl['segments']}
LEAD = round(min(s['start'] - tl['windows'][s['key']]['start'] for s in tl['segments']), 3)
GAP = 0.75; TAIL = 1.6   # build-audio defaults used in the run (recorded in build-run1.log; the tool does not store them in timeline.json)
out = []; cmp_rows = []
for idx, seg in enumerate(script['segments']):
    k = seg['key']; m = segs_meta[k]; win = tl['windows'][k]; lines = L[k]['lines']
    words = json.load(open(f'{D}/narration/{k}.words.json'))['words']
    line_of_script_word = {}
    for ln in lines:
        for w in range(ln['wordFrom'], ln['wordTo'] + 1): line_of_script_word[w] = ln['line']
    assigned = []; prev = None
    for w in words:
        li = line_of_script_word.get(w['si']) if w['si'] >= 0 else None
        if li is None: li = prev            # unmatched transcript word -> previous aligned word's line
        else: prev = li
        assigned.append(li)
    first = next((a for a in assigned if a is not None), 0)
    assigned = [first if a is None else a for a in assigned]
    dur = m['duration']
    rep = []
    for ln in lines:
        ws = [w for w, a in zip(words, assigned) if a == ln['line']]
        s = max(0.0, min(w['s'] for w in ws)); e = min(dur, max(w['e'] for w in ws))
        rep.append({'line': ln['line'], 'text': ln['text'], 'wavStart': round(s, 3), 'wavEnd': round(e, 3),
                    'wordFrom': ln['wordFrom'], 'wordTo': ln['wordTo'],
                    'nScriptWords': ln['wordTo'] - ln['wordFrom'] + 1,
                    'nMatched': sum(1 for w, a in zip(words, assigned) if a == ln['line'] and w['si'] >= 0),
                    'toolStart': ln['start'], 'toolEnd': ln['end']})
    for i in range(1, len(rep)):            # force monotonic, never overlapping
        if rep[i]['wavStart'] < rep[i-1]['wavEnd']: rep[i]['wavStart'] = rep[i-1]['wavEnd']
        if rep[i]['wavEnd'] < rep[i]['wavStart']: rep[i]['wavEnd'] = rep[i]['wavStart']
    # WORD TIMES (added in stage 7b, group D3): per line, one entry per SCRIPT word of the line, n = 0-based index inside the line, start/end in SCENE time
    # (aligned transcript time + lead). A script word the aligner could not match has start/end null: a scene cannot hang a sub-beat on it (Beats.use throws).
    script_words = seg['text'].split()
    by_si = {w['si']: w for w in words if w['si'] >= 0}
    for r in rep:
        r['words'] = [{'n': si - r['wordFrom'], 'w': script_words[si],
                       'start': round(by_si[si]['s'] + LEAD, 3) if si in by_si else None,
                       'end': round(by_si[si]['e'] + LEAD, 3) if si in by_si else None} for si in range(r['wordFrom'], r['wordTo'] + 1)]
    for r in rep:
        r['start'] = round(r['wavStart'] + LEAD, 3); r['end'] = round(r['wavEnd'] + LEAD, 3)   # scene time (relative to the window start t0)
        cmp_rows.append((k, r['line'], round(r['wavStart'] - r['toolStart'], 3), round(r['wavEnd'] - r['toolEnd'], 3)))
    out.append({'key': k, 'index': idx, 't0': win['start'], 't1': win['end'], 'windowDur': win['dur'],
                'speechStart': m['start'], 'speechEnd': m['end'], 'speechDur': dur, 'lead': round(m['start'] - win['start'], 3),
                'scriptWords': len(seg['text'].split()), 'alignedWords': L[k]['matched'],
                'coverage': round(L[k]['matched'] / len(seg['text'].split()), 4), 'lines': rep})
doc = {'note': ('PROTOTYPE - throwaway. Times in seconds. t0/t1 = the segment render window on the GLOBAL timeline of this 3-segment slice (windows tile: t1 of one = t0 of the next; last t1 = track total). '
                'A line carries start/end in SCENE time = relative to t0 (what a scene anchors beats to; = wavStart + lead) and wavStart/wavEnd = relative to the segment WAV start (the speech). '
                'lead = silence before the speech inside the window; gap = silence between segments; tail = silence after the last. line index = sentence index in the segment text (script punctuation decides sentence ends).'),
       'video': '08', 'slice': [s['key'] for s in script['segments']], 'voice': tl['voice'], 'ttsModel': tl['model'],
       'lead': LEAD, 'gap': GAP, 'tail': TAIL, 'total': tl['total'], 'segments': out}
json.dump(doc, open(f'{D}/beats-input.json', 'w'), indent=1)
open(f'{D}/beats.js', 'w').write('// PROTOTYPE - throwaway. Generated by make-beats-input.py from beats-input.json; do not edit.\nwindow.BEATS_INPUT = ' + json.dumps(doc, indent=1) + ';\n')
print('lead', LEAD, 'gap', GAP, 'tail', TAIL)
print('repaired minus tool (start, end), seconds:')
for r in cmp_rows: print(' ', *r)
for s in out: print(s['key'], 't0', s['t0'], 't1', s['t1'], 'lines', len(s['lines']), 'coverage', s['alignedWords'], '/', s['scriptWords'], s['coverage'])
