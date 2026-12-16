// tools/publish.mjs: the --captions-words cues and the checks around them. A cue made only of words the aligner left
// untimed must never come out with zero length (the "R e L U," defect), untimed words use the beats input's estimates
// first, a failed check writes nothing, and the default one-cue-per-segment output stays byte-identical to older runs.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, scratch, cleanup } from './helpers.mjs';

const TOOL = join(ROOT, 'skills', 'explainer-video-from-coursework', 'tools', 'publish.mjs');
const FIX = join(ROOT, 'test', 'fixtures', 'publish', 'legacy');
const TMP = scratch();
after(() => cleanup(TMP));
let n = 0;
const run = (work, ...flags) => spawnSync(process.execPath, [TOOL, '--work', work, ...flags], { encoding: 'utf8' });

/* word helper: [text, start, end] with null times for an untimed word; an optional 4th item is [startEst, endEst] */
const word = (i, [w, s, e, est]) => ({ n: i, w, start: s, end: e, ...(est ? { startEst: est[0], endEst: est[1] } : {}) });
const line = (k, start, end, words) => ({ line: k, start, end, words: words.map((w, i) => word(i, w)) });

/* three 12 s segments (windows tile 0-12-24-36); the middle segment's second line starts with the untimed "R e L U," */
function makeWork({ rLine, publish } = {}) {
  const work = join(TMP, `w${n++}`);
  mkdirSync(join(work, 'narration'), { recursive: true });
  const segs = [
    { key: 'a1', t0: 0, t1: 12, lines: [line(0, 0.6, 6, [['One', 0.6, 0.9], ['plain', 0.9, 1.4], ['network', 1.4, 2.0], ['stacks', 2.0, 2.5], ['layers,', 2.5, 3.2], ['and', 3.4, 3.6], ['that', 3.6, 3.9], ['is', 3.9, 4.0], ['all.', 4.0, 4.6]])] },
    { key: 'a2', t0: 12, t1: 24, lines: [
      line(0, 0.6, 3, [['Convolution', 0.6, 1.4], ['comes', 1.4, 1.8], ['first,', 1.8, 2.4]]),
      rLine || line(1, 5.0, 10, [['R', null, null], ['e', null, null], ['L', null, null], ['U,', null, null], ['the', 5.0, 5.2], ['rectified', 5.2, 5.9], ['linear', 5.9, 6.3], ['unit.', 6.3, 7.0]])] },
    { key: 'a3', t0: 24, t1: 36, lines: [line(0, 0.6, 9, [['So', 0.6, 0.8], ['the', 0.8, 1.0], ['deeper', 1.0, 1.5], ['one', 1.5, 1.8], ['copies', 1.8, 2.4], ['it,', 2.4, 2.9], ['and', 3.1, 3.3], ['cannot', 3.3, 3.9], ['be', 3.9, 4.0], ['worse.', 4.0, 4.9]])] },
  ];
  const windows = Object.fromEntries(segs.map(s => [s.key, { start: s.t0, end: s.t1, dur: s.t1 - s.t0 }]));
  writeFileSync(join(work, 'timeline.json'), JSON.stringify({ total: 36, segments: segs.map(s => ({ key: s.key, start: s.t0 + 0.6, end: s.t1 - 1, duration: 10.4 })), windows }));
  writeFileSync(join(work, 'beats-input.json'), JSON.stringify({ video: 'v', total: 36, segments: segs }));
  writeFileSync(join(work, 'publish.json'), JSON.stringify(publish || { youtubeTitle: 'A plain network and its layers', blurb: 'Two short sentences.', chapters: [
    { title: 'Layers', segments: ['a1'] }, { title: 'Convolution first', segments: ['a2'] }, { title: 'Going deeper', segments: ['a3'] }] }));
  for (const s of segs) writeFileSync(join(work, 'narration', `${s.key}.src`), s.lines.map(l => l.words.map(w => w.w).join(' ')).join('\n') + '\n');
  return work;
}
const withWords = work => run(work, '--captions-words', join(work, 'beats-input.json'));
const srtCues = work => readFileSync(join(work, 'captions.srt'), 'utf8').trim().split('\n\n').map(b => {
  const l = b.split('\n'); const [a, e] = l[1].split(' --> ').map(t => { const [h, m, r] = t.split(':'); const [s, ms] = r.split(','); return +h * 3600 + +m * 60 + +s + +ms / 1000; });
  return { start: a, end: e, text: l.slice(2).join(' ') };
});
const cueOf = (cues, text) => cues.find(c => c.text === text);

test('a cue made only of untimed words at a line start gets a positive length, ending where the next timed word starts', () => {
  const work = makeWork();
  const r = withWords(work);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const cues = srtCues(work);
  for (const c of cues) assert.ok(c.end - c.start >= 0.3 - 1e-9, `cue "${c.text}" is ${(c.end - c.start).toFixed(3)} s`);
  for (let i = 1; i < cues.length; i++) assert.ok(cues[i].start >= cues[i - 1].end - 1e-9, `cue ${i + 1} overlaps cue ${i}`);
  const rel = cueOf(cues, 'R e L U,');
  assert.ok(rel, 'the cue exists');
  assert.equal(rel.end, 12 + 5.0, 'it ends where "the" starts (the aligned line start)');
  assert.equal(rel.start, 12 + 4.7, 'it borrowed 0.3 s from the silence before it');
  assert.match(r.stdout, /1 caption cue\(s\) were shorter than 0\.3 s/);
});

test('untimed words spread over the gap between the line start and the next timed word, with no widening needed', () => {
  const rLine = line(1, 4.0, 10, [['R', null, null], ['e', null, null], ['L', null, null], ['U,', null, null], ['the', 5.0, 5.2], ['rectified', 5.2, 5.9], ['linear', 5.9, 6.3], ['unit.', 6.3, 7.0]]);
  const work = makeWork({ rLine });
  const r = withWords(work);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const rel = cueOf(srtCues(work), 'R e L U,');
  assert.deepEqual([rel.start, rel.end], [16.0, 17.0]);
  assert.doesNotMatch(r.stdout, /widened/);
  const cuesJson = JSON.parse(readFileSync(join(work, 'captions.cues.json'), 'utf8'));
  assert.deepEqual(cuesJson.find(c => c.text === 'R e L U,').words, [0, 1, 2, 3]);
});

test('estimates written by make_beats_input.py (startEst/endEst) are used before any gap interpolation', () => {
  const rLine = line(1, 4.2, 10, [['R', null, null, [4.2, 4.4]], ['e', null, null, [4.4, 4.6]], ['L', null, null, [4.6, 4.8]], ['U,', null, null, [4.8, 5.0]], ['the', 5.0, 5.2], ['rectified', 5.2, 5.9], ['linear', 5.9, 6.3], ['unit.', 6.3, 7.0]]);
  const work = makeWork({ rLine });
  const r = withWords(work);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const rel = cueOf(srtCues(work), 'R e L U,');
  assert.deepEqual([rel.start, rel.end], [16.2, 17.0]);
});

test('a cue squeezed between two cues with no silence takes the rest from a neighbour that stays at 0.3 s or more', () => {
  /* "R e L U," has line start = "the" start = 5.0 and the previous cue ends at 5.0 too: no gap at all */
  const prev = line(0, 0.6, 3, [['Convolution', 0.6, 1.4], ['comes', 1.4, 2.0], ['first', 2.0, 3.4], ['now,', 3.4, 5.0]]);
  const rLine = line(1, 5.0, 10, [['R', null, null], ['e', null, null], ['L', null, null], ['U,', null, null], ['the', 5.0, 5.2], ['rectified', 5.2, 5.9], ['linear', 5.9, 6.3], ['unit.', 6.3, 7.0]]);
  const work = makeWork({ rLine });
  const bi = JSON.parse(readFileSync(join(work, 'beats-input.json'), 'utf8'));
  bi.segments[1].lines[0] = prev;
  writeFileSync(join(work, 'beats-input.json'), JSON.stringify(bi));
  const r = withWords(work);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const cues = srtCues(work);
  for (const c of cues) assert.ok(c.end - c.start >= 0.3 - 1e-9, `cue "${c.text}" is ${(c.end - c.start).toFixed(3)} s`);
  for (let i = 1; i < cues.length; i++) assert.ok(cues[i].start >= cues[i - 1].end - 1e-9, `cue ${i + 1} overlaps cue ${i}`);
});

test('an invalid publish.json exits 2 and writes nothing: no cues file, no title, no captions', () => {
  const work = makeWork({ publish: { youtubeTitle: 'Two chapters only', chapters: [{ title: 'One', segments: ['a1'] }, { title: 'Two', segments: ['a2', 'a3'] }] } });
  const r = withWords(work);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stdout, /need at least 3 chapters/);
  for (const f of ['captions.cues.json', 'captions.srt', 'title.txt', 'description.md']) assert.equal(existsSync(join(work, f)), false, `${f} must not exist after a failed run`);
});

test('without --captions-words the output is byte-identical to the one-cue-per-segment tool of earlier skills', () => {
  const work = join(TMP, 'legacy');
  cpSync(join(FIX, 'work'), work, { recursive: true });
  const r = run(work, '--script', join(work, 'script.json'));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const f of readdirSync(join(FIX, 'expected'))) assert.equal(readFileSync(join(work, f), 'utf8'), readFileSync(join(FIX, 'expected', f), 'utf8'), f);
  assert.equal(existsSync(join(work, 'captions.cues.json')), false, 'the cues file belongs to --captions-words only');
});

test('the tool header documents --captions-words and --script and the cue rule of both modes', () => {
  const head = readFileSync(TOOL, 'utf8').split('import {')[0];
  assert.match(head, /--captions-words <beats-input\.json>/);
  assert.match(head, /\[--script <script\.json>\]/);
  assert.match(head, /one cue per segment/);
  assert.match(head, /4 words, at 9 words, or past 3\.5 s/);
});
