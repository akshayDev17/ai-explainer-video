#!/usr/bin/env node
// make-chapters.mjs: W/final/chapters.json and the description's chapter block, from authored titles.
//
//   node make-chapters.mjs --work W --titles titles.json [--out W/final/chapters.json]
//
// titles.json: [ { "title": "The puzzle", "segments": ["m09s1-01", "m09s1-02"] }, ... ]  (or { "chapters": [...] }, so a publish.json works too).
// A chapter is a run of CONSECUTIVE segments; together the chapters cover every segment of W/audio/beats-input.json once, in order.
//
// START RULE (the same as publish.mjs, so chapters.json and the description.md it writes always agree):
//   a chapter starts at the WINDOW start (beats-input.json `t0`; = timeline.json windows[key].start) of its first segment,
//   rounded to the nearest whole second (Math.round). The window starts `lead` (0.6 s) before the speech, so the chapter
//   begins just before the first word. The first chapter is forced to 0:00 (its first segment must be the film's first).
//   Timecode: m:ss, or h:mm:ss from one hour. end = the next chapter's start; the last chapter ends at the track total.
//
// YouTube's rules are checked and printed (nothing is written when one fails): at least 3 chapters, the first at 0:00, each at least
// 10 s, starts strictly increasing; plus the tool's own: titles 1 to 40 characters and distinct, every segment in exactly one chapter.
// Exit 0 written, 1 a missing input, 2 a failed check.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf('--' + n); return i === -1 ? null : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const work = resolve(typeof opt('work') === 'string' ? opt('work') : '.');
const titlesPath = opt('titles');
if (typeof titlesPath !== 'string') { console.error('usage: make-chapters.mjs --work W --titles titles.json [--out file]'); process.exit(1); }
const beatsPath = join(work, 'audio', 'beats-input.json');
const outPath = resolve(typeof opt('out') === 'string' ? opt('out') : join(work, 'final', 'chapters.json'));
for (const f of [beatsPath, resolve(titlesPath)]) if (!existsSync(f)) { console.error(`missing input: ${f}`); process.exit(1); }

const bi = JSON.parse(readFileSync(beatsPath, 'utf8'));
const raw = JSON.parse(readFileSync(resolve(titlesPath), 'utf8'));
const chapters = Array.isArray(raw) ? raw : raw.chapters;
const total = bi.total ?? bi.segments[bi.segments.length - 1].t1;
const order = bi.segments.map((s) => s.key);
const window0 = Object.fromEntries(bi.segments.map((s) => [s.key, s.t0]));

const pad2 = (n) => String(n).padStart(2, '0');
const timecode = (sec) => { const s = Math.round(sec); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h > 0 ? `${h}:${pad2(m)}:${pad2(s % 60)}` : `${m}:${pad2(s % 60)}`; };
const normTitle = (t) => String(t).toLowerCase().replace(/^(the|a|an)\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();

const errors = [];
if (!Array.isArray(chapters) || !chapters.length) { console.error('titles.json must hold a non-empty list of chapters'); process.exit(2); }
if (chapters.length < 3) errors.push(`need at least 3 chapters (got ${chapters.length}); YouTube ignores fewer${order.length < 3 ? `; this video has only ${order.length} segment(s), so skip the chapters and write the title and description by hand` : ''}`);

const used = [];
const rows = chapters.map((ch, i) => {
  const at = `chapter ${i + 1}`;
  const keys = Array.isArray(ch?.segments) ? ch.segments : [];
  const title = String(ch?.title ?? '').trim();
  if (!keys.length) errors.push(`${at}: "segments" must be a non-empty list of segment keys`);
  if (!title) errors.push(`${at}: missing title`); else if (title.length > 40) errors.push(`${at}: title is ${title.length} characters (max 40)`);
  keys.forEach((k) => { if (!(k in window0)) errors.push(`${at}: segment "${k}" is not in beats-input.json`); else used.push(k); });
  const first = keys.find((k) => k in window0);
  return { title, segments: keys, rawStart: first === undefined ? NaN : window0[first] };
});
// every segment in exactly one chapter, in film order
if (used.join('|') !== order.join('|')) {
  const missing = order.filter((k) => !used.includes(k)), dup = used.filter((k, i) => used.indexOf(k) !== i);
  if (missing.length) errors.push(`segments in no chapter: ${missing.join(', ')}`);
  if (dup.length) errors.push(`segments in more than one chapter: ${[...new Set(dup)].join(', ')}`);
  if (!missing.length && !dup.length) errors.push('the chapters must list the segments in film order, each chapter a run of consecutive segments');
}
if (rows[0] && rows[0].segments[0] !== order[0]) errors.push(`the first chapter must begin with the film's first segment "${order[0]}" (it starts at 0:00)`);

rows.forEach((r, i) => { r.start = i === 0 ? 0 : Math.round(r.rawStart); });
rows.forEach((r, i) => {
  r.end = i + 1 < rows.length ? rows[i + 1].start : +total.toFixed(2);
  r.duration = +(r.end - r.start).toFixed(2);
  if (i > 0 && r.start <= rows[i - 1].start) errors.push(`chapter ${i + 1} starts at ${timecode(r.start)}, not after chapter ${i}`);
  if (r.duration < 10) errors.push(`chapter ${i + 1} ("${r.title}") is ${r.duration.toFixed(1)} s; each chapter must be at least 10 s`);
});
const seen = new Map();
rows.forEach((r, i) => { const n = normTitle(r.title); if (!n) return; if (seen.has(n)) errors.push(`chapters ${seen.get(n) + 1} and ${i + 1} have the same title "${r.title}"`); else seen.set(n, i); });

if (errors.length) { console.log(`make-chapters: ${errors.length} error(s), nothing written`); errors.forEach((e) => console.log('  - ' + e)); process.exit(2); }

const block = rows.map((r) => `${timecode(r.start)} ${r.title}`).join('\n');
const out = { video: bi.video ?? null, file: bi.video ? `${bi.video}.mp4` : null, chapters: rows.map((r) => ({ start: r.start, timecode: timecode(r.start), title: r.title, segments: r.segments, end: r.end, duration: r.duration })), description: block };
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(out, null, 1) + '\n');
console.log(`make-chapters: ${rows.length} chapters (${timecode(rows[0].start)} to ${timecode(rows[rows.length - 1].start)}) in ${outPath}\n\n${block}`);
