#!/usr/bin/env node
// make-sheet: a contact sheet (a grid of stills) from image files, with ffmpeg. No timecodes are drawn (the ffmpeg of this setup may have no drawtext);
// the order of the stills is the order of the files, printed to stdout.
//
//   node make-sheet.mjs <out.png> [--cols 4] [--per-sheet 12] <file.png | folder | pattern>...
//
// Files are taken literally: the command goes to ffmpeg without a shell, so names with brackets, spaces or quotes work and a pattern that matches nothing is an error,
// not a silent literal. A folder means all its .png files, sorted by name. A `*` in the last path segment of an argument that is not an existing file is
// expanded here (sorted); no other pattern characters are special. More than --per-sheet stills make several sheets: <out>-1.png, <out>-2.png, ...
// (review-shots.mjs uses --keep-name: the first sheet is <out> itself and only the overflow is <out>-2.png, <out>-3.png, ...)
// Each still is scaled to 640 x 360. Exit 0 written, 1 ffmpeg failed or nothing to draw, 2 bad usage.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './page-lib.mjs';

export function expand(args) {
  const files = [];
  for (const a of args) {
    if (existsSync(a) && statSync(a).isDirectory()) { files.push(...readdirSync(a).filter((f) => /\.png$/i.test(f)).sort().map((f) => join(a, f))); continue; }
    if (existsSync(a)) { files.push(a); continue; }
    const base = basename(a);
    if (base.includes('*') && existsSync(dirname(a))) {
      const re = new RegExp('^' + base.replace(/[.+^${}()|[\]\\?]/g, '\\$&').replace(/\*/g, '.*') + '$');
      const hit = readdirSync(dirname(a)).filter((f) => re.test(f)).sort();
      if (!hit.length) throw new Error(`no file matches ${a}`);
      files.push(...hit.map((f) => join(dirname(a), f))); continue;
    }
    throw new Error(`not found: ${a}`);
  }
  return files;
}

// One sheet: returns { ok, err }.
export function drawSheet(files, out, cols) {
  const n = files.length, W = 640, H = 360;
  if (!n) return { ok: false, err: 'no stills' };
  const inputs = files.flatMap((f) => ['-i', f]);
  const scale = files.map((_, i) => `[${i}:v]scale=${W}:${H}[v${i}]`).join(';');
  const layout = files.map((_, i) => `${(i % cols) * W}_${Math.floor(i / cols) * H}`).join('|');
  const graph = n === 1 ? `[0:v]scale=${W}:${H}` : `${scale};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${n}:layout=${layout}`;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', graph, '-frames:v', '1', out], { encoding: 'utf8' });
  return r.status === 0 ? { ok: true } : { ok: false, err: (r.stderr || r.error?.message || 'ffmpeg failed').trim() };
}

export function makeSheets(files, out, { cols = 4, perSheet = 12, keepName = false } = {}) {
  const outs = [];
  const chunks = []; for (let i = 0; i < files.length; i += perSheet) chunks.push(files.slice(i, i + perSheet));
  chunks.forEach((c, i) => {
    const p = chunks.length === 1 || (keepName && i === 0) ? out : out.replace(/(\.png)?$/i, `-${i + 1}.png`);
    const r = drawSheet(c, p, Math.min(cols, c.length));
    if (!r.ok) throw new Error(r.err);
    outs.push({ path: p, files: c });
  });
  return outs;
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const o = parseArgs(process.argv.slice(2), ['cols', 'per-sheet']);                       // --keep-name: the first sheet keeps the name <out>
  const [out, ...rest] = o._;
  if (!out || !rest.length) { console.error('usage: make-sheet.mjs <out.png> [--cols 4] [--per-sheet 12] <file.png | folder | pattern>...'); process.exit(2); }
  try {
    const sheets = makeSheets(expand(rest), out, { cols: Number(o.cols || 4), perSheet: Number(o['per-sheet'] || 12), keepName: !!o['keep-name'] });
    for (const s of sheets) { console.log(`wrote ${s.path}  (${s.files.length} stills, left to right then down):`); s.files.forEach((f, i) => console.log(`  ${i + 1}. ${f}`)); }
  } catch (e) { console.error('error: ' + e.message); process.exit(1); }
}
