// make-sheet: files are taken literally (brackets, spaces), a folder means its pngs, a pattern that matches nothing is an error, many stills make several sheets.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { TOOLS, ffmpegSkip } from './helpers.mjs';

let D;
before(() => {
  if (ffmpegSkip) return;
  D = mkdtempSync(join(tmpdir(), 'sheet-test-')); mkdirSync(join(D, 'review'));
  const base = join(D, 'base.png');
  assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xF6F3EC:s=1920x1080', '-frames:v', '1', base]).status, 0);
  for (const n of ['t[01].20].png', 't 02.50.png', "t'03.png", 't04.png', 't05.png']) copyFileSync(base, join(D, 'review', n));
});
after(() => { if (D) rmSync(D, { recursive: true, force: true }); });
const sheet = (args) => { const r = spawnSync('node', [join(TOOLS, 'make-sheet.mjs'), ...args], { encoding: 'utf8' }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };

test('stills whose names hold brackets, spaces and quotes are drawn (the old glob bug)', { skip: ffmpegSkip }, () => {
  const r = sheet([join(D, 's1.png'), '--cols', '3', join(D, 'review/t[01].20].png'), join(D, 'review/t 02.50.png'), join(D, "review/t'03.png")]); assert.equal(r.code, 0, r.out); assert.ok(existsSync(join(D, 's1.png')));
});
test('a folder means all its pngs; the order is printed; a star expands in the last segment only', { skip: ffmpegSkip }, () => {
  const r = sheet([join(D, 's2.png'), join(D, 'review')]); assert.equal(r.code, 0, r.out); assert.match(r.out, /5 stills/);
  const g = sheet([join(D, 's3.png'), join(D, 'review/t0*.png')]); assert.equal(g.code, 0, g.out); assert.match(g.out, /t04.png/);
});
test('a pattern that matches nothing is an error, not a silent literal', { skip: ffmpegSkip }, () => {
  const r = sheet([join(D, 's4.png'), join(D, 'review/zz*.png')]); assert.equal(r.code, 1); assert.match(r.out, /no file matches/); assert.equal(existsSync(join(D, 's4.png')), false);
});
test('more stills than --per-sheet make several sheets', { skip: ffmpegSkip }, () => {
  const r = sheet([join(D, 's5.png'), '--per-sheet', '2', join(D, 'review')]); assert.equal(r.code, 0, r.out);
  assert.ok(existsSync(join(D, 's5-1.png')) && existsSync(join(D, 's5-2.png')) && existsSync(join(D, 's5-3.png')));
});
test('--keep-name: the first sheet keeps the given name, only the overflow is numbered from 2', { skip: ffmpegSkip }, () => {
  const r = sheet([join(D, 's6.png'), '--per-sheet', '2', '--keep-name', join(D, 'review')]); assert.equal(r.code, 0, r.out);
  assert.ok(existsSync(join(D, 's6.png')) && existsSync(join(D, 's6-2.png')) && existsSync(join(D, 's6-3.png')));
  assert.equal(existsSync(join(D, 's6-1.png')), false);
  const one = sheet([join(D, 's7.png'), '--keep-name', join(D, 'review')]); assert.equal(one.code, 0, one.out);          // 5 stills under the default 12: one sheet, no suffix
  assert.ok(existsSync(join(D, 's7.png'))); assert.equal(existsSync(join(D, 's7-1.png')), false);
});
