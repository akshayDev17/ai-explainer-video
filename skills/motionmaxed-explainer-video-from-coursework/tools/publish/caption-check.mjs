#!/usr/bin/env node
// caption-check.mjs: validates the SRT of a finished video against its script and its measured windows.
//
//   node caption-check.mjs --work W [--srt W/final/captions.srt]
//
// Reads W/audio/script.json (the text of each segment) and W/audio/beats-input.json (each segment's window t0..t1, its speech
// speechStart..speechEnd (both on the GLOBAL timeline, as in timeline.json), and the track total). Errors (exit 2):
//   - the SRT is well formed: blocks of index, "hh:mm:ss,mmm --> hh:mm:ss,mmm", at least one text line; indices run 1, 2, 3 ...
//   - every cue has a positive length, and none overlaps the one before it
//   - every cue lies inside the window of the segment it starts in (cue start >= t0, end <= t1), and within 0.15 s of that segment's speech
//   - the cue texts of a segment, joined with single spaces, equal the script's text for that segment exactly (whitespace-normalised)
//   - every segment has at least one cue; the last cue ends inside the timeline (<= the track total)
// Warnings (exit stays 0): reading speed over 22 characters per second, listed with cue number, time, speed and text.
// A cue belongs to the segment whose window contains its start time. Exit 0 pass, 1 a missing input, 2 an error.
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf('--' + n); return i === -1 ? null : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const work = resolve(typeof opt('work') === 'string' ? opt('work') : '.');
const srtPath = resolve(typeof opt('srt') === 'string' ? opt('srt') : join(work, 'final', 'captions.srt'));
const files = { script: join(work, 'audio', 'script.json'), beats: join(work, 'audio', 'beats-input.json'), srt: srtPath };
for (const f of Object.values(files)) if (!existsSync(f)) { console.error(`missing input: ${f}`); process.exit(1); }

const SPEECH_TOL = 0.15, MAX_CPS = 22, EPS = 0.0006;   // EPS: SRT times are rounded to the millisecond
const script = JSON.parse(readFileSync(files.script, 'utf8'));
const bi = JSON.parse(readFileSync(files.beats, 'utf8'));
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
const errors = [], warnings = [];
const err = (m) => errors.push(m);

// ---- parse
const TS = /^(\d{2,}):(\d{2}):(\d{2}),(\d{3})$/;
const sec = (t) => { const m = TS.exec(t.trim()); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : null; };
const cues = [];
const blocks = readFileSync(srtPath, 'utf8').replace(/\r\n?/g, '\n').trim().split(/\n{2,}/).filter(Boolean);
blocks.forEach((b, i) => {
  const l = b.split('\n');
  const at = `block ${i + 1}`;
  if (!/^\d+$/.test(l[0].trim())) { err(`${at}: the first line must be the cue index, got "${l[0]}"`); return; }
  if (+l[0] !== i + 1) err(`${at}: index is ${l[0]}, expected ${i + 1}`);
  const parts = (l[1] ?? '').split(' --> ');
  const start = parts.length === 2 ? sec(parts[0]) : null, end = parts.length === 2 ? sec(parts[1]) : null;
  if (start === null || end === null) { err(`${at}: the time line must read "hh:mm:ss,mmm --> hh:mm:ss,mmm", got "${l[1] ?? ''}"`); return; }
  const text = norm(l.slice(2).join(' '));
  if (!text) { err(`${at}: no text`); return; }
  cues.push({ n: i + 1, start, end, text });
});

// ---- timing
const tc = (t) => { const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`; };
cues.forEach((c, i) => {
  if (c.end - c.start < EPS) err(`cue ${c.n} (${tc(c.start)}): ${c.end === c.start ? 'zero' : 'negative or zero'} length (${c.start.toFixed(3)} --> ${c.end.toFixed(3)}) "${c.text.slice(0, 40)}"`);
  const p = cues[i - 1];
  if (p && c.start < p.end - EPS) err(`cue ${c.n} (${tc(c.start)}) overlaps cue ${p.n}, which ends at ${p.end.toFixed(3)}`);
});
const segs = bi.segments.map((s) => ({ key: s.key, t0: s.t0, t1: s.t1, sp0: s.speechStart ?? s.t0, sp1: s.speechEnd ?? s.t1, cues: [] }));
const total = bi.total ?? segs[segs.length - 1].t1;
for (const c of cues) {
  const s = segs.find((x) => c.start + EPS >= x.t0 && c.start + EPS < x.t1);
  if (!s) { err(`cue ${c.n} (${tc(c.start)}): starts outside every segment window (the track is ${total.toFixed(2)} s)`); continue; }
  s.cues.push(c);
  if (c.end > s.t1 + EPS) err(`cue ${c.n} (${tc(c.start)}): ends at ${c.end.toFixed(3)}, past its segment ${s.key}'s window end ${s.t1}`);
  if (c.start < s.sp0 - SPEECH_TOL - EPS) err(`cue ${c.n} (${tc(c.start)}): starts ${(s.sp0 - c.start).toFixed(2)} s before the speech of ${s.key} (speech from ${s.sp0.toFixed(2)})`);
  if (c.end > s.sp1 + SPEECH_TOL + EPS) err(`cue ${c.n} (${tc(c.start)}): ends ${(c.end - s.sp1).toFixed(2)} s after the speech of ${s.key} (speech to ${s.sp1.toFixed(2)})`);
}
const last = cues[cues.length - 1];
if (last && last.end > total + EPS) err(`the last cue ends at ${last.end.toFixed(3)}, past the end of the timeline (${total.toFixed(3)})`);

// ---- text, per segment
const scriptText = Object.fromEntries((script.segments || []).map((s) => [s.key, norm(s.text ?? '')]));
for (const s of segs) {
  if (!(s.key in scriptText)) { err(`segment ${s.key} is in beats-input.json but not in script.json`); continue; }
  if (!s.cues.length) { err(`segment ${s.key}: no cue starts inside its window`); continue; }
  const got = norm(s.cues.map((c) => c.text).join(' ')), want = scriptText[s.key];
  if (got !== want) {
    const g = got.split(' '), w = want.split(' ');
    let i = 0; while (i < g.length && i < w.length && g[i] === w[i]) i++;
    err(`segment ${s.key}: cue text differs from the script at word ${i + 1}: captions say "${g.slice(i, i + 4).join(' ')}", script says "${w.slice(i, i + 4).join(' ')}" (${g.length} words against ${w.length})`);
  }
}

// ---- reading speed
for (const c of cues) {
  const d = c.end - c.start;
  if (d > 0 && c.text.length / d > MAX_CPS) warnings.push(`cue ${c.n} (${tc(c.start)}): ${(c.text.length / d).toFixed(1)} characters per second over ${d.toFixed(2)} s: "${c.text}"`);
}

// ---- report
const durs = cues.map((c) => c.end - c.start);
console.log(`caption-check: ${cues.length} cues, ${segs.length} segments, shortest ${durs.length ? Math.min(...durs).toFixed(2) : '-'} s, longest ${durs.length ? Math.max(...durs).toFixed(2) : '-'} s`);
if (warnings.length) { console.log(`\n${warnings.length} reading-speed warning(s) (over ${MAX_CPS} characters per second):`); warnings.forEach((w) => console.log('  ! ' + w)); }
if (errors.length) { console.log(`\n${errors.length} error(s):`); errors.slice(0, 40).forEach((e) => console.log('  - ' + e)); if (errors.length > 40) console.log(`  ... and ${errors.length - 40} more`); process.exit(2); }
console.log('\nPASS: well formed, no zero or overlapping cue, every cue inside its window and its speech, text equals the script.');
