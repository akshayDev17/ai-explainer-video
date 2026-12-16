// review-sheets: sheets from the FINISHED video by frame index. A tiny two-segment video whose brightness encodes its frame number proves each tile is the frame asked for,
// including the two frames either side of the join (the place where `-ss` seeks returned wrong frames).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, copyFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { TOOLS, ffmpegSkip } from './helpers.mjs';
import { frameWindows, sceneTiles, declaredBeats, extractFrames, FRAMES_PER_PASS } from '../../tools/scene/review-sheets.mjs';

const line = (i, start, words = []) => ({ line: i, text: 'x', start, end: start + 0.2, words: words.map(([n, s]) => ({ n, w: 'w', start: s, end: s + 0.05 })) });
const SEGS = [
  { key: 't-01', t0: 0, t1: 0.5, windowDur: 0.5, lines: [line(0, 0.08), line(1, 0.28)] },
  { key: 't-02', t0: 0.5, t1: 1.0, windowDur: 0.5, lines: [line(0, 0.12, [[0, 0.12], [1, 0.21]]), line(1, 0.31)] },
];
const SCENE_2 = `<script>\n// a comment with a } brace\nwindow.SCENE_BEATS = {\n  segment: 't-02',\n  beats: [ { id: 'a', line: 0 }, { id: 'b', line: 0, word: 1 }, /* } */ { id: 'c', line: 1 } ],\n  allow: [ { text: "}", why: 'x' } ],\n};\nconst B = 1;\n</script>`;

let D, pixel;
const frameOf = (png) => {                       // the video encodes lum = 16 + 7 * frame: read a tile's pixel back as the frame number
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', png, '-vf', 'scale=1:1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { encoding: 'buffer' });
  return Math.round((r.stdout[0] * 219 / 255) / 7);
};
before(() => {
  if (ffmpegSkip) return;
  D = mkdtempSync(join(tmpdir(), 'review-sheets-test-'));
  mkdirSync(join(D, 'audio')); mkdirSync(join(D, 'final')); mkdirSync(join(D, 'scenes/t-02'), { recursive: true });
  writeFileSync(join(D, 'audio/beats-input.json'), JSON.stringify({ video: 'vid', total: 1, segments: SEGS }));
  writeFileSync(join(D, 'RUN.json'), JSON.stringify({ name: 'vid' }));
  writeFileSync(join(D, 'scenes/t-02/index.html'), SCENE_2);
  const mk = (out, frames) => spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black:s=320x180:r=30:d=${frames / 30},format=yuv420p,geq=lum='16+7*N':cb=128:cr=128`, '-c:v', 'libx264', '-crf', '8', '-pix_fmt', 'yuv420p', '-r', '30', out]).status;
  assert.equal(mk(join(D, 'final/vid.mp4'), 30), 0);
  assert.equal(mk(join(D, 'short.mp4'), 20), 0);
  copyFileSync(join(D, 'short.mp4'), join(D, 'final/t-01.mp4'));        // a segment part beside the film must not be taken as the film
});
after(() => { if (D) rmSync(D, { recursive: true, force: true }); });
const sheets = (args) => { const r = spawnSync('node', [join(TOOLS, 'review-sheets.mjs'), '--work', D, ...args], { encoding: 'utf8' }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };

test('windows are cumulative-rounded frame ranges; tiles are line starts + 0.15 s, the declared word beat, and the last frame, merged by frame', () => {
  assert.deepEqual(frameWindows([{ key: 'a', t1: 1.016 }, { key: 'b', t1: 2.049 }, { key: 'c', t1: 3.1 }], 30), [{ key: 'a', start: 0, end: 30 }, { key: 'b', start: 30, end: 61 }, { key: 'c', start: 61, end: 93 }]);
  const w = frameWindows(SEGS, 30);
  assert.deepEqual(sceneTiles(SEGS[0], w[0], 30).map((t) => t.frame), [7, 13, 14]);
  const t2 = sceneTiles(SEGS[1], w[1], 30, { declared: declaredBeats(SCENE_2) });
  assert.deepEqual(t2.map((t) => t.frame), [23, 26, 29]);                                  // line 0 (8), word 1 of line 0 (11), line 1 start and the last frame are one tile (14)
  assert.match(t2[1].what, /line 0 word 1 start \(beat b\)/); assert.match(t2[2].what, /line 1 start \+ last frame/);
  assert.deepEqual(sceneTiles(SEGS[1], w[1], 30, { allWords: true }).map((t) => t.frame), [23, 26, 29]);
  assert.equal(declaredBeats('<script>nothing here</script>'), null);
});

test('sheets from a two-segment video: every tile is the frame asked for, the seam is the exact pair of frames either side of the join, one times file per sheet', { skip: ffmpegSkip }, () => {
  const r = sheets([]);
  assert.equal(r.code, 0, r.out);
  for (const f of ['contact-t-01.png', 'contact-t-02.png', 'seam-sheet.png', 'contact-t-01.times.txt', 'contact-t-02.times.txt', 'seam-sheet.times.txt']) assert.ok(existsSync(join(D, 'final/review', f)), f);
  const still = (n) => join(D, 'final/review/stills', `f${String(n).padStart(6, '0')}.png`);
  for (const n of [7, 13, 14, 15, 23, 26, 29]) assert.equal(frameOf(still(n)), n, `still f${n} is not frame ${n}`);
  const times = (f) => readFileSync(join(D, 'final/review', f), 'utf8');
  assert.match(times('contact-t-02.times.txt'), /1 {2}frame 23 {2}0\.767 s {2}line 0 start/);
  assert.match(times('contact-t-02.times.txt'), /2 {2}frame 26 .*word 1/);
  assert.match(times('seam-sheet.times.txt'), /1 {2}frame 14 {2}0\.467 s {2}seam 01: last frame of t-01/);
  assert.match(times('seam-sheet.times.txt'), /2 {2}frame 15 {2}0\.500 s {2}seam 01: first frame of t-02/);
});

test('a video shorter than the windows is an error that says so; a bad --fps is refused', { skip: ffmpegSkip }, () => {
  const r = sheets(['--video', join(D, 'short.mp4'), '--out', join(D, 'out2')]);
  assert.equal(r.code, 1); assert.match(r.out, /shorter than the windows/);
  const f = sheets(['--fps', '25', '--out', join(D, 'out3')]);
  assert.equal(f.code, 1); assert.match(f.out, /fps/);
});

test('extractFrames selects far more than one pass of frames (135 of 200) in chunks: every still is the frame asked for, across the chunk boundaries', { skip: ffmpegSkip }, () => {
  const long = join(D, 'long.mp4');
  // luma = 16 + 7 * (N mod 30): a tile's brightness gives the frame number modulo 30, so an off-by-one at a chunk boundary shows
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', "color=c=black:s=160x90:r=30:d=7,format=yuv420p,geq=lum='16+7*mod(N,30)':cb=128:cr=128", '-c:v', 'libx264', '-crf', '8', '-pix_fmt', 'yuv420p', '-r', '30', long]);
  assert.equal(r.status, 0);
  const frames = []; for (let n = 38; n < 38 + 135; n++) frames.push(n);                    // 135 frames: 4 passes of 40, and the boundaries 78, 118, 158 inside the span
  assert.ok(frames.length > 3 * FRAMES_PER_PASS);
  const out = extractFrames(long, frames, join(D, 'many-stills'));
  assert.equal(Object.keys(out).length, 135);
  for (const n of frames) assert.equal(frameOf(out[n]) % 30, n % 30, `still f${n}`);
  assert.deepEqual(readdirSync(join(D, 'many-stills')).filter((f) => f.startsWith('.')), []);   // no leftover pass folder
  // a video shorter than the wanted frames still reports it, naming the totals
  assert.throws(() => extractFrames(long, [10, 20, 400], join(D, 'short-stills')), /yielded 2 of the 3 wanted frames.*shorter than the windows/);
  // the same frames with a tiny pass size give identical files (the outputs do not depend on the chunking)
  const out2 = extractFrames(long, frames.slice(0, 12), join(D, 'small-pass'), { perPass: 5 });
  for (const n of frames.slice(0, 12)) assert.equal(frameOf(out2[n]) % 30, n % 30);
});
