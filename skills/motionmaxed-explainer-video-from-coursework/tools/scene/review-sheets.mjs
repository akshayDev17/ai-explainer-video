#!/usr/bin/env node
// review-sheets: the contact sheets for the review of the FINISHED film (stage 24c), cut from the assembled mp4, not from the scenes.
//
//   node review-sheets.mjs --work W [--video file.mp4] [--fps 30] [--cols 3] [--all-words] [--out dir]
//
// Makes, in <work>/final/review/ (or --out):
//   contact-<key>.png      one contact sheet per scene: a still at every beat onset (every narration line start, plus the start of every word a
//                          scene beat is hung on, found in the scene's own SCENE_BEATS; --all-words takes every timed word) plus 0.15 s, and the
//                          segment's last frame. More than 12 tiles make contact-<key>-1.png, -2.png ...
//   seam-sheet.png         one row per join: the last frame of segment N beside the first frame of segment N+1 (2 columns)
//   <sheet>.times.txt      beside every sheet: for each tile, left to right then down, its frame index, its video seconds and what it is
//   stills/f<frame>.png    the full-size stills the sheets are made of, one per frame index
// No timecode is drawn on a tile (the ffmpeg of this setup may have no drawtext); the .times.txt names them. Sheets are drawn by make-sheet.mjs.
//
// FRAMES ARE CHOSEN BY INDEX, NOT BY TIME. A seek (`ffmpeg -ss`) landed on the wrong frame at concat joins of the assembled film, so every wanted
// frame number is decoded by sequential passes of at most 40 frames each with `select=eq(n,N)` and `-fps_mode passthrough` (no frame is dropped or repeated).
// The frame numbers come from <work>/audio/beats-input.json the way the render cut the film: the segments' windows are cumulative-rounded at
// --fps (segment i ends at frame round(t1 * fps), starts where the previous one ended), so they add up to the narration with no drift.
// A beat at scene time t is frame start + round((t + 0.15) * fps), kept inside its segment.
//
// --video defaults to <work>/final/<RUN.json name>.mp4, else to the only .mp4 in <work>/final/ that is not a segment part.
// Exit 0 done, 1 a failure (no video, ffmpeg failed, the video is shorter than the windows), 2 bad usage.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { parseArgs, workDir } from './page-lib.mjs';
import { makeSheets } from './make-sheet.mjs';

export const ONSET_PLUS = 0.15;     // seconds after a line or word start: the picture has begun to land

// segment windows -> [{ key, start, end }] in frames: cumulative-rounded, end exclusive (as film-config.mjs cuts them)
export function frameWindows(segments, fps) {
  let prev = 0;
  return segments.map((s) => { const end = Math.round(s.t1 * fps); const w = { key: s.key, start: prev, end }; prev = end; return w; });
}

// The SCENE_BEATS object of a scene's index.html, read as text (no browser): the literal after `window.SCENE_BEATS =`. null when absent or unreadable.
export function declaredBeats(html) {
  const m = /window\.SCENE_BEATS\s*=\s*\{/.exec(html);
  if (!m) return null;
  const i0 = m.index + m[0].length - 1;
  let depth = 0, q = null;
  for (let i = i0; i < html.length; i++) {
    const c = html[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && html[i + 1] === '/') { i = html.indexOf('\n', i); if (i < 0) return null; continue; }
    if (c === '/' && html[i + 1] === '*') { i = html.indexOf('*/', i); if (i < 0) return null; i++; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      try { return runInNewContext('(' + html.slice(i0, i + 1) + ')', {}, { timeout: 1000 }); } catch { return null; }
    }
  }
  return null;
}

// The tiles of one scene: [{ frame, what }] sorted by frame, one per frame index (what merges). Scene time -> frame as described above.
export function sceneTiles(seg, win, fps, { declared = null, allWords = false } = {}) {
  const at = new Map();
  const add = (t, what) => {
    const frame = Math.min(win.end - 1, Math.max(win.start, win.start + Math.round((t + ONSET_PLUS) * fps)));
    at.set(frame, [...(at.get(frame) ?? []), what]);
  };
  for (const l of seg.lines) add(l.start, `line ${l.line} start`);
  if (allWords) {
    for (const l of seg.lines) for (const w of l.words ?? []) if (w.start != null) add(w.start, `line ${l.line} word ${w.n} start`);      // timed words only: --all-words never takes an estimate
  } else {
    for (const b of declared?.beats ?? []) {
      if (!('word' in b)) continue;
      const line = seg.lines[Array.isArray(b.lines) ? b.lines[0] : b.line], w = line?.words?.[b.word];
      const t = w ? (w.start ?? (b.est ? w.startEst : null)) : null;
      if (t != null) add(t, `line ${line.line} word ${b.word} start${w.start == null ? ' (ESTIMATED)' : ''} (beat ${b.id ?? '?'})`);
    }
  }
  at.set(win.end - 1, [...(at.get(win.end - 1) ?? []), 'last frame of the segment']);
  return [...at.entries()].sort((a, b) => a[0] - b[0]).map(([frame, what]) => ({ frame, what: what.join(' + ') }));
}

const ffprobe = (video, entries, stream = 'v:0') => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', stream, '-show_entries', entries, '-of', 'csv=p=0', video], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

// Wanted frames are decoded FRAMES_PER_PASS at a time: ONE select='eq(n,..)+eq(n,..)...' expression for a whole film (hundreds of frames) made ffmpeg 9 fail to
// initialise its filter graph ("Cannot allocate memory"). Each pass is still one sequential decode with the same eq(n,N) selection and no frame dropped or repeated,
// stops as soon as its last wanted frame is out (-frames:v), and the files are named by frame index, so the outputs do not depend on the chunk size.
export const FRAMES_PER_PASS = 40;

// Decode exactly these frame numbers (ascending, unique) from the video; returns { frame -> png path } or throws.
export function extractFrames(video, frames, dir, { perPass = FRAMES_PER_PASS } = {}) {
  mkdirSync(dir, { recursive: true });
  const tmpDir = join(dir, '.pass');
  const out = {};
  try {
    for (let c = 0; c < frames.length; c += perPass) {
      const chunk = frames.slice(c, c + perPass);
      rmSync(tmpDir, { recursive: true, force: true }); mkdirSync(tmpDir);
      const select = `select='${chunk.map((n) => `eq(n,${n})`).join('+')}'`;
      const run = (sync) => spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', video, '-map', '0:v:0', '-vf', select, ...sync, '-frames:v', String(chunk.length), '-f', 'image2', join(tmpDir, '%06d.png')], { encoding: 'utf8' });
      let r = run(['-fps_mode', 'passthrough']);
      if (r.status !== 0 && /fps_mode/.test(r.stderr)) r = run(['-vsync', '0']);      // an older ffmpeg
      if (r.status !== 0) throw new Error('ffmpeg failed: ' + (r.stderr || r.error?.message || '').trim().split('\n').slice(-3).join(' | '));
      const got = readdirSync(tmpDir).filter((f) => /^\d+\.png$/.test(f)).sort();
      if (got.length !== chunk.length) {
        const have = Number(ffprobe(video, 'stream=nb_frames')) || null;
        throw new Error(`the video yielded ${Object.keys(out).length + got.length} of the ${frames.length} wanted frames (highest wanted: frame ${frames[frames.length - 1]}${have ? `; the video has ${have} frames` : ''}): it is shorter than the windows of beats-input.json`);
      }
      got.forEach((f, i) => { const p = join(dir, `f${String(chunk[i]).padStart(6, '0')}.png`); renameSync(join(tmpDir, f), p); out[chunk[i]] = p; });
    }
  } finally { rmSync(tmpDir, { recursive: true, force: true }); }
  return out;
}

function findVideo(work, runName, keys) {
  const final = join(work, 'final');
  const named = runName && join(final, `${runName}.mp4`);
  if (named && existsSync(named)) return named;
  const mp4 = existsSync(final) ? readdirSync(final).filter((f) => /\.mp4$/i.test(f) && !keys.has(f.replace(/\.mp4$/i, ''))) : [];
  if (mp4.length === 1) return join(final, mp4[0]);
  throw new Error(mp4.length ? `several mp4 files in ${final} (${mp4.join(', ')}): pass --video` : `no assembled mp4 in ${final}: pass --video`);
}

function writeSheetSet({ files, tiles, out, cols }) {
  const written = [];
  let from = 0;
  for (const s of makeSheets(files, out, { cols, perSheet: 12 })) {
    const part = tiles.slice(from, from + s.files.length); from += s.files.length;
    const times = s.path.replace(/\.png$/i, '.times.txt');
    writeFileSync(times, [`tiles of ${s.path.split('/').pop()}, left to right then down (frame index = position in the finished video; video seconds = frame / fps):`,
      ...part.map((t, i) => `${i + 1}  frame ${t.frame}  ${t.sec.toFixed(3)} s  ${t.what}`)].join('\n') + '\n');
    written.push(s.path);
  }
  return written;
}

export function reviewSheets({ work, video = null, fps = 30, cols = 3, allWords = false, out = null }) {
  const bi = JSON.parse(readFileSync(join(work, 'audio', 'beats-input.json'), 'utf8'));
  const run = existsSync(join(work, 'RUN.json')) ? JSON.parse(readFileSync(join(work, 'RUN.json'), 'utf8')) : {};
  const keys = new Set(bi.segments.map((s) => s.key));
  const file = video ? resolve(video) : findVideo(work, run.name, keys);
  if (!existsSync(file)) throw new Error(`video not found: ${file}`);
  const rate = ffprobe(file, 'stream=r_frame_rate');
  const [rn, rd = '1'] = (rate ?? '').split('/');
  if (rate && Math.abs(Number(rn) / Number(rd) - fps) > 0.01) throw new Error(`the video runs at ${rate} fps but --fps is ${fps}`);
  const wins = frameWindows(bi.segments, fps);
  const outDir = out ? resolve(out) : join(work, 'final', 'review');
  mkdirSync(outDir, { recursive: true });

  const scenes = bi.segments.map((seg, i) => {
    const scene = join(work, 'scenes', seg.key, 'index.html');
    const declared = existsSync(scene) ? declaredBeats(readFileSync(scene, 'utf8')) : null;
    return { key: seg.key, tiles: sceneTiles(seg, wins[i], fps, { declared, allWords }) };
  });
  const seams = wins.slice(1).flatMap((w, i) => [
    { frame: w.start - 1, what: `seam ${String(i + 1).padStart(2, '0')}: last frame of ${wins[i].key}` },
    { frame: w.start, what: `seam ${String(i + 1).padStart(2, '0')}: first frame of ${w.key}` }]);
  const withSec = (t) => ({ ...t, sec: t.frame / fps });

  const wanted = [...new Set([...scenes.flatMap((s) => s.tiles), ...seams].map((t) => t.frame))].sort((a, b) => a - b);
  const stills = extractFrames(file, wanted, join(outDir, 'stills'));

  const written = [];
  for (const s of scenes) written.push(...writeSheetSet({ files: s.tiles.map((t) => stills[t.frame]), tiles: s.tiles.map(withSec), out: join(outDir, `contact-${s.key}.png`), cols }));
  if (seams.length) written.push(...writeSheetSet({ files: seams.map((t) => stills[t.frame]), tiles: seams.map(withSec), out: join(outDir, 'seam-sheet.png'), cols: 2 }));
  return { video: file, outDir, frames: wanted.length, sheets: written };
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const o = parseArgs(process.argv.slice(2), ['work', 'video', 'fps', 'cols', 'out']);
  if (o.help || o.h) { console.error('usage: review-sheets.mjs --work W [--video file.mp4] [--fps 30] [--cols 3] [--all-words] [--out dir]'); process.exit(2); }
  const work = workDir(o);
  if (!existsSync(join(work, 'audio', 'beats-input.json'))) { console.error(`error: ${join(work, 'audio', 'beats-input.json')} not found (--work is the run's work folder)`); process.exit(2); }
  try {
    const r = reviewSheets({ work, video: typeof o.video === 'string' ? o.video : null, fps: Number(o.fps || 30), cols: Number(o.cols || 3), allWords: !!o['all-words'], out: typeof o.out === 'string' ? o.out : null });
    console.log(`${r.frames} frames cut by index from ${r.video}\n${r.sheets.length} sheets in ${r.outDir}:`);
    for (const s of r.sheets) console.log('  ' + s);
  } catch (e) { console.error('error: ' + e.message); process.exit(1); }
}
