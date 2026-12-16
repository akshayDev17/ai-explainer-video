#!/usr/bin/env node
/* =============================================================================
   publish.mjs — /publish stage (stage 6): chapters and captions.

   The agent writes <work>/publish.json (chapters[] + blurb + youtubeTitle); this tool
   resolves each chapter's timecode from the measured windows (timeline.json: the window
   start of the chapter's first segment, rounded to the nearest second), builds the SRT,
   checks YouTube's chapter rules and title limits, and writes three files into <work>:

       title.txt        — the upload title, one line, ≤100 chars
       description.md   — the blurb, then the chapter block, paste-ready plain text
       captions.srt     — see below

   With --dest they are also copied into `<dest>/<NN>-<slug>/` (NN = the script's
   videoIndex, slug = its title, see naming.mjs) beside the MP4.

   Captions, two modes:
     default                one cue per segment, verbatim from <work>/narration/<key>.src
                            (output byte-identical to every earlier version of this tool)
     --captions-words <f>   cues cut from the ALIGNED WORDS of a beats-input.json: a cue ends at
                            punctuation once it has 4 words, at 9 words, or past 3.5 s; words the
                            aligner left untimed use their startEst/endEst when the file carries
                            them, otherwise share the gap between their timed neighbours; a cue is
                            never shorter than 0.3 s (it borrows silence from the gap beside it)
                            and never overlaps the next. Also writes <work>/captions.cues.json
                            (not copied by --dest).

   Nothing is written when a check fails (exit 2): the checks run first, the files after.

   Usage:
     node tools/publish.mjs --work <work-dir> [--script <script.json>] [--dest <dir>]
                            [--captions-words <beats-input.json>]
   Exit: 0 written, 1 a missing input, 2 a failed check.
   ========================================================================== */

import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { videoDir } from './naming.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const argv = process.argv.slice(2);
const flag = (n, d) => {
  const i = argv.indexOf('--' + n);
  return i === -1 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true);
};

const WORK = flag('work');
const SCRIPT = flag('script', null);
const DEST = flag('dest', null);
/* html host adapter (D34/D35/D39): --captions-words <beats-input.json> builds the captions from the ALIGNED WORDS instead of one cue per segment (a 35 s cue is not a caption).
   Cue boundaries: at punctuation once a cue has 4 words, or at 9 words, or past 3.5 s. A word the aligner missed (null time) takes its startEst/endEst when the file has them, else
   shares the gap between its timed neighbours (see timeWords). Global time = the segment's window start (t0) + the word's scene-time start. A cue is at least MIN_CUE long
   (widenCues). Without the flag the captions are one cue per segment, as before. */
const CAPTIONS_WORDS = flag('captions-words', null);

if (!WORK) {
  console.error('usage: node tools/publish.mjs --work <work-dir> [--script <script.json>] [--dest <dir>] [--captions-words <beats-input.json>]');
  process.exit(1);
}

const workDir = resolve(WORK);
const timelinePath = join(workDir, 'timeline.json');
const publishPath = join(workDir, 'publish.json');
if (!existsSync(timelinePath)) { console.error(`no timeline at ${timelinePath} — run build-audio first`); process.exit(1); }
if (!existsSync(publishPath)) { console.error(`no publish.json at ${publishPath} — write it first (chapters[] + blurb)`); process.exit(1); }

const tl = JSON.parse(readFileSync(timelinePath, 'utf8'));
const pub = JSON.parse(readFileSync(publishPath, 'utf8'));

/* Read the script once, up front, so the `--dest` copy and the cross-check below
   share one parse and can derive the per-video folder from `videoIndex` + title. */
let script = null;
if (SCRIPT) {
  const scriptPath = resolve(SCRIPT);
  if (existsSync(scriptPath)) script = JSON.parse(readFileSync(scriptPath, 'utf8'));
}
const windows = tl.windows || {};
const segments = tl.segments || [];
const errors = [];
const warnings = [];

/* ---- formatting ---- */
const pad2 = n => String(n).padStart(2, '0');
const pad3 = n => String(n).padStart(3, '0');
const srtTs = sec => {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000), milli = ms % 1000;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)},${pad3(milli)}`;
};
const chapterTs = sec => {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(ss)}` : `${m}:${pad2(ss)}`;
};
const normTitle = t => String(t).toLowerCase()
  .replace(/^(the|a|an)\s+/, '')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim().replace(/\s+/g, ' ');

/* ---- chapters: resolve + validate ---- */
const resolved = [];
const chapters = pub.chapters;
if (!Array.isArray(chapters) || chapters.length === 0) {
  errors.push('publish.json must contain a non-empty "chapters" array');
} else {
  if (chapters.length < 3) errors.push(`need at least 3 chapters (got ${chapters.length}) — YouTube ignores fewer`);

  chapters.forEach((ch, i) => {
    const at = `chapter ${i + 1}`;
    const keys = ch && ch.segments;
    const title = ch && ch.title;
    if (!Array.isArray(keys) || keys.length === 0) { errors.push(`${at}: "segments" must be a non-empty array of segment keys`); return; }
    keys.forEach(k => { if (!windows[k]) errors.push(`${at}: segment key "${k}" has no timeline window`); });
    const t = title == null ? '' : String(title).trim();
    if (!t) errors.push(`${at}: missing title`);
    else if (t.length > 40) errors.push(`${at}: title is ${t.length} chars (max 40)`);
    if (keys[0] && windows[keys[0]]) resolved.push({ i, title: t, start: windows[keys[0]].start });
  });

  if (resolved.length) {
    if (chapterTs(resolved[0].start) !== '0:00') {
      errors.push(`first chapter must start at 0:00 (got ${chapterTs(resolved[0].start)}) — anchor it to the first segment`);
    }
    for (let i = 1; i < resolved.length; i++) {
      if (resolved[i].start <= resolved[i - 1].start) errors.push(`chapter ${resolved[i].i + 1} starts at ${chapterTs(resolved[i].start)}, not after chapter ${resolved[i - 1].i + 1}`);
    }
    for (let i = 0; i < resolved.length; i++) {
      const end = i + 1 < resolved.length ? resolved[i + 1].start : tl.total;
      if (end - resolved[i].start < 10) errors.push(`chapter ${resolved[i].i + 1} ("${resolved[i].title}") is ${(end - resolved[i].start).toFixed(1)}s — each chapter must be ≥10s`);
    }
    const seen = new Map();
    resolved.forEach(r => {
      const n = normTitle(r.title);
      if (!n) return;
      if (seen.has(n)) errors.push(`chapters ${seen.get(n) + 1} and ${r.i + 1}: duplicate/near-duplicate title "${r.title}"`);
      else seen.set(n, r.i);
    });
  }
}

/* ---- youtubeTitle: the one line a viewer reads before deciding ---- */
/* `title` is structural: set at stage 2, it names the folder and must never move.
   `youtubeTitle` is what YouTube actually shows, and it can only be written once the
   video exists — which is here. title.txt is also the file `upload_yt_video` reads out
   of the video's folder, so a missing one is an incomplete upload, not a cosmetic gap. */
const scriptTitle = script && script.title ? String(script.title) : '';
const rawTitle = pub.youtubeTitle == null ? '' : String(pub.youtubeTitle);
let ytTitle = rawTitle.replace(/\s+/g, ' ').trim();

if (!ytTitle) {
  const fallback = scriptTitle.replace(/\s+/g, ' ').trim();
  if (fallback) {
    ytTitle = fallback;
    warnings.push(`no "youtubeTitle" in publish.json — title.txt fell back to the script title "${fallback}". Author one: it is the only line a viewer reads before deciding to click.`);
  } else {
    errors.push('no "youtubeTitle" in publish.json, and no script title (pass --script) to fall back to');
  }
}

if (ytTitle) {
  if (/[\r\n]/.test(rawTitle)) errors.push('"youtubeTitle" contains a line break — title.txt must be a single line');
  if (ytTitle.length > 100) errors.push(`"youtubeTitle" is ${ytTitle.length} chars — YouTube's hard limit is 100`);
  else if (ytTitle.length > 70) warnings.push(`"youtubeTitle" is ${ytTitle.length} chars — past ~70 it truncates in mobile listings`);
  const letters = ytTitle.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 8 && letters === letters.toUpperCase()) warnings.push('"youtubeTitle" is all uppercase — reads as a gimmick and truncates badly');
  if (/[!?]{2,}/.test(ytTitle)) warnings.push('"youtubeTitle" stacks "!" or "?" — the same shape as the clickbait it competes with');

  /* A series whose parts are titled near-identically buries itself. Siblings are read
     opportunistically: a half-written neighbour is not this video's problem. */
  try {
    const parent = dirname(workDir);
    const mine = normTitle(ytTitle);
    for (const e of readdirSync(parent, { withFileTypes: true })) {
      if (!e.isDirectory() || join(parent, e.name) === workDir) continue;
      const sib = join(parent, e.name, 'publish.json');
      if (!existsSync(sib)) continue;
      let other = '';
      try { other = String(JSON.parse(readFileSync(sib, 'utf8')).youtubeTitle || ''); } catch { continue; }
      if (other && normTitle(other) === mine) warnings.push(`"youtubeTitle" matches video ${e.name}'s ("${other}") — each part of a series needs its own reason to be clicked`);
    }
  } catch { /* nothing to compare against */ }
}

/* ---- captions from aligned words (--captions-words) ---- */
const MIN_CUE = 0.3;   // seconds: the shortest cue we emit
const r3 = x => +x.toFixed(3);

/* Give every word of a line a start and end (scene time). A word the aligner timed keeps its time. An untimed word takes its startEst/endEst when the
   beats input carries them (make_beats_input.py writes them). Any untimed word left is in a run of untimed words: the run is spread evenly over the
   gap between the previous timed word's end (or the line start) and the next timed word's start (or the line end). */
function timeWords(ln) {
  const ws = ln.words.map(w => ({ ...w }));
  const timed = w => w.start != null && w.end != null;
  ws.forEach(w => { if (!timed(w) && w.startEst != null) {
    w.start = w.startEst; w.end = w.endEst != null ? Math.max(w.endEst, w.startEst) : w.startEst; w.interpolated = true; } });
  for (let i = 0; i < ws.length; ) {
    if (timed(ws[i])) { i++; continue; }
    let j = i; while (j < ws.length && !timed(ws[j])) j++;
    const left = i > 0 ? ws[i - 1].end : ln.start;
    const right = Math.max(j < ws.length ? ws[j].start : ln.end, left);
    for (let k = i; k < j; k++) {
      ws[k].start = r3(left + (right - left) * (k - i) / (j - i));
      ws[k].end = r3(left + (right - left) * (k - i + 1) / (j - i));
      ws[k].interpolated = true;
    }
    i = j;
  }
  return ws;
}

/* No cue is shorter than MIN_CUE. A short cue borrows silence from the gap after it, then the gap before it (never past its segment's window and never into a neighbouring cue).
   When the gaps cannot give 0.3 s and the cue is under 0.1 s, it takes the rest from a neighbour that stays at 0.3 s or more. Returns how many cues were widened and how many
   are still short. */
function widenCues(cues, win) {
  let widened = 0, short = 0;
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i], prev = cues[i - 1], next = cues[i + 1], w = win[c.key];
    if (c.end < c.start) c.end = c.start;
    let need = MIN_CUE - (c.end - c.start);
    if (need <= 1e-9) continue;
    const before = c.end - c.start;
    const after = Math.max(0, Math.min(next ? next.start : Infinity, w.t1) - c.end);
    const takeAfter = Math.min(need, after); c.end = r3(c.end + takeAfter); need -= takeAfter;
    const room = Math.max(0, c.start - Math.max(prev ? prev.end : -Infinity, w.t0));
    const takeBefore = Math.min(need, room); c.start = r3(c.start - takeBefore); need -= takeBefore;
    if (need > 1e-9 && c.end - c.start < 0.1) {
      for (const [n, side] of [[next, 'next'], [prev, 'prev']]) {
        if (!n || n.key !== c.key) continue;
        const spare = n.end - n.start - MIN_CUE; if (spare <= 0) continue;
        const take = Math.min(need, spare);
        if (side === 'next') { n.start = r3(n.start + take); c.end = r3(c.end + take); } else { n.end = r3(n.end - take); c.start = r3(c.start - take); }
        need -= take;
      }
    }
    if (c.end - c.start > before + 1e-9) widened++;
    if (need > 1e-3) short++;
  }
  return { widened, short };
}

/* ---- captions: one cue per segment, verbatim from the audio ---- */
const cues = [];
if (CAPTIONS_WORDS) {   // html host adapter (D34/D35/D39)
  const biPath = resolve(CAPTIONS_WORDS);
  if (!existsSync(biPath)) { console.error(`no beats input at ${biPath} (--captions-words)`); process.exit(1); }
  const bi = JSON.parse(readFileSync(biPath, 'utf8'));
  const win = {};
  for (const sg of bi.segments) {
    win[sg.key] = { t0: sg.t0, t1: sg.t1 == null ? Infinity : sg.t1 };
    for (const ln of sg.lines) {
      const ws = timeWords(ln);
      let cur = [];
      const flush = () => { if (!cur.length) return; cues.push({ key: sg.key, line: ln.line, start: +(sg.t0 + cur[0].start).toFixed(3), end: +(sg.t0 + Math.min(cur[cur.length - 1].end, ln.end)).toFixed(3), text: cur.map(w => w.w).join(' '), words: cur.map(w => w.n) }); cur = []; };
      ws.forEach((w, i) => { cur.push(w);
        const dur = w.end - cur[0].start, punct = /[,;:.?!]$/.test(w.w);
        if ((punct && cur.length >= 4) || cur.length >= 9 || dur > 3.5) flush(); });
      flush();
      /* an orphan of fewer than 3 words at the end of a line joins the cue before it when the pair stays under 5.5 s */
      const mine = cues.filter(c => c.key === sg.key && c.line === ln.line);
      if (mine.length >= 2 && mine[mine.length - 1].words.length < 3) {
        const last = mine[mine.length - 1], prev = mine[mine.length - 2];
        if (last.end - prev.start <= 5.5) { prev.end = last.end; prev.text += ' ' + last.text; prev.words.push(...last.words); cues.splice(cues.indexOf(last), 1); }
      }
    }
  }
  /* no overlap: a cue never runs into the next one */
  for (let i = 0; i + 1 < cues.length; i++) if (cues[i].end > cues[i + 1].start) cues[i].end = Math.max(cues[i].start, cues[i + 1].start);
  /* no cue shorter than MIN_CUE: borrow from the silence beside it */
  const { widened, short } = widenCues(cues, win);
  if (widened) warnings.push(`${widened} caption cue(s) were shorter than ${MIN_CUE} s (words the aligner left untimed) and were widened into the silence beside them`);
  if (short) warnings.push(`${short} caption cue(s) are still shorter than ${MIN_CUE} s: the neighbouring cues leave no room`);
  cues.forEach((c, i) => { if (!(c.end > c.start)) errors.push(`caption cue ${i + 1} ("${c.text}") has no length (${srtTs(c.start)} --> ${srtTs(c.end)})`); });
}
segments.forEach(sg => {
  if (CAPTIONS_WORDS) return;   // html host adapter (D34/D35/D39): the aligned words above replace the one-cue-per-segment captions
  const srcPath = join(workDir, 'narration', `${sg.key}.src`);
  if (!existsSync(srcPath)) { errors.push(`segment "${sg.key}": missing narration/${sg.key}.src — cannot build its caption`); return; }
  const text = readFileSync(srcPath, 'utf8').replace(/\s+$/, '');
  cues.push({ key: sg.key, start: sg.start, end: sg.end, text });
});
for (let i = 1; i < cues.length; i++) {
  if (cues[i].start < cues[i - 1].end) errors.push(`captions overlap at "${cues[i].key}"`);
}

/* ---- optional cross-check against the script ---- */
if (SCRIPT) {
  if (!script) warnings.push(`--script not found or unreadable: ${SCRIPT}`);
  else {
    const scriptKeys = new Set((script.segments || []).map(s => s.key));
    segments.forEach(s => { if (!scriptKeys.has(s.key)) warnings.push(`timeline has segment "${s.key}" not present in the script`); });
    scriptKeys.forEach(k => { if (!windows[k]) warnings.push(`script has segment "${k}" with no timeline window`); });
  }
}

/* ---- report ---- */
const label = String(WORK).split('/').pop() || 'publish';
console.log(`\n${label}`);
console.log('─'.repeat(Math.min(60, label.length + 20)));
warnings.forEach(w => console.log(`  ⚠ ${w}`));
if (errors.length) {
  console.log(`\n  ✗ ${errors.length} error(s):`);
  errors.forEach(e => console.log(`     - ${e}`));
  process.exit(2);
}

/* ---- emit ---- */
const descLines = [];
if (pub.blurb && String(pub.blurb).trim()) descLines.push(String(pub.blurb).trim(), '');
resolved.forEach(r => descLines.push(`${chapterTs(r.start)} ${r.title}`));
const description = descLines.join('\n') + '\n';

if (CAPTIONS_WORDS) writeFileSync(join(workDir, 'captions.cues.json'), JSON.stringify(cues, null, 1) + '\n');   // after every check: a failed run writes nothing
const srt = cues.map((c, i) => `${i + 1}\n${srtTs(c.start)} --> ${srtTs(c.end)}\n${c.text}\n`).join('\n');

const titleOut = join(workDir, 'title.txt');
const descOut = join(workDir, 'description.md');
const srtOut = join(workDir, 'captions.srt');
writeFileSync(titleOut, `${ytTitle}\n`);
writeFileSync(descOut, description);
writeFileSync(srtOut, srt);

console.log(`  title    : ${ytTitle.length} chars — "${ytTitle}"`);
console.log(`  chapters : ${resolved.length}  (${chapterTs(resolved[0].start)} → ${chapterTs(resolved[resolved.length - 1].start)})`);
console.log(`  captions : ${cues.length} cues  (${(tl.total).toFixed(1)}s of narration)`);
console.log(`\n[out] ${titleOut}`);
console.log(`[out] ${descOut}`);
console.log(`[out] ${srtOut}`);

if (DEST) {
  /* One folder per video: <dest>/<NN>-<slug>/. The folder, not the filename, is the
     namespace, so the fixed description.md / captions.srt can never collide. */
  const dir = join(resolve(DEST), videoDir(script, basename(workDir)));
  mkdirSync(dir, { recursive: true });
  copyFileSync(titleOut, join(dir, 'title.txt'));
  copyFileSync(descOut, join(dir, 'description.md'));
  copyFileSync(srtOut, join(dir, 'captions.srt'));
  console.log(`[dest] ${dir}`);
}
