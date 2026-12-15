#!/usr/bin/env python3
# PROTOTYPE - throwaway (stage 9f). Checks captions.srt against beats-input.json (word times) and against the narration audio itself.
#   caption-check.py <captions.srt> <beats-input.json> <narration.wav> [--shift S]   (--shift = seeded fault: move every cue by S seconds, the check must fail)
import sys, re, json, subprocess, array, math
srt, bi_path, wav = sys.argv[1:4]
shift = float(sys.argv[sys.argv.index('--shift') + 1]) if '--shift' in sys.argv else 0.0
bi = json.load(open(bi_path))
def ts(x): h, m, r = x.split(':'); s, ms = r.split(','); return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000
cues = []
for blk in open(srt).read().strip().split('\n\n'):
    l = blk.split('\n'); a, b = l[1].split(' --> '); cues.append({'s': ts(a) + shift, 'e': ts(b) + shift, 'text': ' '.join(l[2:])})
fails = []
# 1 text: the cue words, in order, are exactly the script words of the three segments
words = [w['w'] for sg in bi['segments'] for ln in sg['lines'] for w in ln['words']]
got = ' '.join(c['text'] for c in cues).split()
if got != words: fails.append(f'text differs from the script words ({len(got)} vs {len(words)} words)')
# 2 ordering, overlap, length
for i, c in enumerate(cues):
    if c['e'] <= c['s']: fails.append(f'cue {i+1} has no duration')
    if i and c['s'] < cues[i-1]['e'] - 1e-6: fails.append(f'cue {i+1} overlaps the one before')
    if c['e'] - c['s'] > 7.0: fails.append(f'cue {i+1} is {c["e"]-c["s"]:.1f} s long')
# 3 against beats-input: every cue inside its line's window, starting within one frame of its first word
lines = [(sg['t0'], ln) for sg in bi['segments'] for ln in sg['lines']]
k = 0; maxd = 0.0; checked = 0
for (t0, ln) in lines:
    n = len(ln['words'])
    take = []
    while k < len(cues) and len(' '.join(c['text'] for c in take).split()) < n: take.append(cues[k]); k += 1
    lo, hi = t0 + ln['start'] - 1/30, t0 + ln['end'] + 1/30
    for c in take:
        checked += 1
        if c['s'] < lo or c['e'] > hi: fails.append(f'cue "{c["text"][:30]}" ({c["s"]:.2f}-{c["e"]:.2f}) is outside its line window {lo:.2f}-{hi:.2f}')
    first = ln['words'][0]
    if first['start'] is not None:
        d = abs(take[0]['s'] - (t0 + first['start'])); maxd = max(maxd, d)
        if d > 1/30 + 1e-6: fails.append(f'line {ln["line"]} first cue starts {d*1000:.0f} ms from its first word')
# 4 against the audio: after every pause of >= 0.3 s between cues the narration is quiet before the cue and speech starts within 0.25 s of it
r = subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
a = array.array('h'); a.frombytes(r[:len(r)//2*2]); sr = 16000
def rms(t0, t1):
    i0, i1 = max(0, int(t0 * sr)), min(len(a), int(t1 * sr))
    return math.sqrt(sum(x * x for x in a[i0:i1]) / max(1, i1 - i0)) if i1 > i0 else 0.0
floor = sorted(rms(i * 0.1, i * 0.1 + 0.1) for i in range(int(len(a) / sr / 0.1)))[len(a) // sr // 10 // 5 or 1]   # 20th percentile of 100 ms windows = the quiet level
onset_bad = 0; onset_n = 0
for i, c in enumerate(cues):
    if i == 0 or c['s'] - cues[i-1]['e'] >= 0.3:
        onset_n += 1
        before, after = rms(c['s'] - 0.25, c['s'] - 0.05), rms(c['s'] + 0.05, c['s'] + 0.25)
        if not (after > 4 * floor and before < 0.5 * after):
            onset_bad += 1
            if onset_bad <= 5: fails.append(f'cue {i+1} at {c["s"]:.2f} s: no speech onset there (before {before:.0f}, after {after:.0f}, floor {floor:.0f})')
print(f'cues {len(cues)}, words {len(got)}, cues checked against line windows {checked}, max first-word offset {maxd*1000:.0f} ms, pause-onset cues {onset_n} (bad {onset_bad}), quiet floor {floor:.0f}')
print('CAPTION-CHECK ' + ('PASS' if not fails else 'FAIL'))
for f in fails[:12]: print('  - ' + f)
sys.exit(0 if not fails else 1)
