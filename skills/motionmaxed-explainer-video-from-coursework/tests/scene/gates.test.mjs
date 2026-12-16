// gates.py (G0, G2, G3, G6) on small clips made with ffmpeg: no browser needed. Each fixture differs from the clean clip by one named change.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { TOOLS, ffmpegSkip } from './helpers.mjs';

let D;
before(() => { if (!ffmpegSkip) D = mkdtempSync(join(tmpdir(), 'gates-test-')); });
after(() => { if (D) rmSync(D, { recursive: true, force: true }); });

const PAPER = 'color=c=0xF6F3EC:s=320x180:r=30';
const BOX = (x = 40, y = 40, w = 100, h = 60, en = '') => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0x1B2330:t=fill${en ? `:enable='${en}'` : ''}`;
// parts: filter chains of one source each, concatenated. content(d) = paper with a box; flat(d) = paper only.
const content = (d, extra = '') => `${PAPER}:d=${d},${BOX()}${extra ? ',' + extra : ''}`;
const flat = (d) => `${PAPER}:d=${d}`;
function clip(name, parts) {
  const out = join(D, name + '.mp4');
  const g = parts.map((p, i) => `${p}[p${i}]`).join(';') + `;${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=1[v]`;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-filter_complex', g, '-map', '[v]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); return out;
}
// the clean clip: content from frame 0, two steps (a second box, a third), then a 1.0 s hold
const CLEAN = () => [content(1.0), content(0.5, BOX(180, 40, 60, 40)), content(0.5, `${BOX(180, 40, 60, 40)},${BOX(180, 110, 60, 40)}`), content(1.0, `${BOX(180, 40, 60, 40)},${BOX(180, 110, 60, 40)}`)];
function gates(file, args = []) {
  const r = spawnSync('python3', ['-I', join(TOOLS, 'gates.py'), file, '--out', join(D, 'out-' + Math.random().toString(36).slice(2)), ...args], { encoding: 'utf8' });
  const line = (id) => ((r.stdout || '').split('\n').find((l) => l.trim().startsWith(id + ' ')) || '').trim();
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), G0: line('G0'), G2: line('G2'), G3: line('G3'), G6: line('G6') };
}
const status = (l) => /\b(PASS|FAIL)\b/.exec(l)?.[1];

test('a clean clip passes G0, G2, G3 and G6', { skip: ffmpegSkip }, () => {
  const g = gates(clip('clean', CLEAN()), ['--expect', '3.0']); assert.equal(g.code, 0, g.out);
  for (const id of ['G0', 'G2', 'G3', 'G6']) assert.equal(status(g[id]), 'PASS', g[id]);
});
test('G0: a wrong length fails; --key takes the length from beats-input.json; --strict exits 3 on a failed gate', { skip: ffmpegSkip }, () => {
  const f = clip('len', CLEAN());
  assert.equal(status(gates(f, ['--expect', '9']).G0), 'FAIL');
  const work = join(D, 'w'); mkdirSync(join(work, 'audio'), { recursive: true });
  writeFileSync(join(work, 'audio/beats-input.json'), JSON.stringify({ segments: [{ key: 'a', windowDur: 3.0, lines: [] }, { key: 'b', windowDur: 9.0, lines: [] }] }));
  assert.equal(status(gates(f, ['--work', work, '--key', 'a']).G0), 'PASS');
  const b = gates(f, ['--work', work, '--key', 'b', '--strict']); assert.equal(status(b.G0), 'FAIL'); assert.equal(b.code, 3);
  assert.equal(gates(f, ['--work', work, '--key', 'zzz']).code, 2);
});
test('G0: a frozen clip fails (no motion)', { skip: ffmpegSkip }, () => { assert.equal(status(gates(clip('frozen', [content(3)])).G0), 'FAIL'); });
test('G2: more than 3 flat frames at frame 0 fail; 3 pass', { skip: ffmpegSkip }, () => {
  const tail = [content(1), content(0.5, BOX(180, 40, 60, 40)), content(0.5, `${BOX(180, 40, 60, 40)},${BOX(180, 110, 60, 40)}`)];
  assert.equal(status(gates(clip('open6', [flat(6 / 30), ...tail])).G2), 'FAIL');
  assert.equal(status(gates(clip('open3', [flat(3 / 30), ...tail])).G2), 'PASS');
});
test('G2: a 4 to 5 frame fade through paper between acts is ignored; 7 flat frames in the middle fail', { skip: ffmpegSkip }, () => {
  const mk = (n) => [content(1), flat(n / 30), content(0.5, BOX(180, 40, 60, 40)), content(0.5, `${BOX(180, 40, 60, 40)},${BOX(180, 110, 60, 40)}`), content(1)];
  const ok = gates(clip('mid5', mk(5))); assert.equal(status(ok.G2), 'PASS'); assert.match(ok.G2, /ignored/);
  assert.equal(status(gates(clip('mid7', mk(7))).G2), 'FAIL');
  assert.equal(status(gates(clip('mid5strict', mk(5)), ['--flat-max-mid', '3']).G2), 'FAIL');   // the old rule is one flag away
});
test('G3: a picture unchanged for more than 2.4 s at the end fails', { skip: ffmpegSkip }, () => {
  const g = gates(clip('hold4', [...CLEAN().slice(0, 3), content(4.0, `${BOX(180, 40, 60, 40)},${BOX(180, 110, 60, 40)}`)])); assert.equal(status(g.G3), 'FAIL', g.G3);
});
test('G3: slow staged reveals at the end are not an end hold (the pixel test), but the old measure calls them one', { skip: ffmpegSkip }, () => {
  // in the last 5.5 s a small 8 x 8 mark lands every second (at 0.5, 1.5, ... 4.5 s of that stretch): each landing is below the old measure's 0.35/255 threshold
  const marks = [0.5, 1.5, 2.5, 3.5, 4.5].map((t, k) => BOX(60 + k * 40, 150, 8, 8, `gte(t,${t})`)).join(',');
  const two = `${BOX(180, 40, 60, 40)},${BOX(180, 110, 60, 40)}`;
  const f = clip('staged', [content(1.0), content(0.5, BOX(180, 40, 60, 40)), content(0.5, two), content(5.5, `${two},${marks}`)]);
  const a = gates(f); assert.equal(status(a.G3), 'PASS', a.G3); assert.match(a.G3, /pixel test/);
  const b = gates(f, ['--no-static-tail']); assert.equal(status(b.G3), 'FAIL', b.G3);
});
test('G6: a slow drift fails (creep); --allow-creep accepts the listed run and records it; G6 is off with --creep-min 0', { skip: ffmpegSkip }, () => {
  const drift = `${PAPER}:d=2.5[bg];color=c=0x1B2330:s=60x40:r=30:d=2.5[bx];[bg][bx]overlay=x='20+0.7*n':y=70:eval=frame`;
  const f = clip('drift', [content(1), content(0.4, BOX(180, 40, 60, 40)), drift, content(1)]);
  const a = gates(f); assert.equal(status(a.G6), 'FAIL', a.G6); assert.match(a.G6, /creep runs/);
  const b = gates(f, ['--allow-creep', '1.0-5.0']); assert.equal(status(b.G6), 'PASS', b.G6); assert.match(b.G6, /accepted by --allow-creep/);
  assert.equal(status(gates(f, ['--creep-min', '0']).G6), 'PASS');
});
test('the output folder defaults inside the work folder', { skip: ffmpegSkip }, () => {
  const work = join(D, 'w2'); mkdirSync(work);
  const r = spawnSync('python3', ['-I', join(TOOLS, 'gates.py'), clip('defout', CLEAN()), '--work', work], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  const gj = JSON.parse(readFileSync(join(work, 'render/gates/defout/gates.json'), 'utf8')); assert.equal(gj.gates.length, 4);
});
