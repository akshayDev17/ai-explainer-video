#!/usr/bin/env node
/* =============================================================================
   build-audio.mjs — the /audio stage: narration script -> measured audio.

   This is the ONLY stage that calls an API (Gemini TTS). Everything else in the
   pipeline runs offline.

   It does not estimate. It synthesizes, MEASURES the real duration of every
   segment with ffprobe, and emits a timeline of absolute start/end times. Scene
   timings are then bound to those measurements rather than to a wpm guess.

   Usage:
     node tools/build-audio.mjs --script out/<name>/scripts/NN-<slug>.json \
                                --out out/<name>/<NN> \
                                [--only <key>] [--voice Aoede] [--model gemini-3.8-flash-lite-tts] [--interactive]
                                [--concurrent N]

   Routes (one per run; the default and --interactive are unchanged):
     (default)        one batch job for every pending segment
     --interactive    sequential direct calls, one segment at a time
     --concurrent N   concurrent direct TTS (D50): at most N direct calls in
                      flight at once; a segment that hits a quota limit on its
                      direct call goes, with its peers, into ONE batch job.
                      N >= 1. Cannot be combined with --interactive or --batch.
   ========================================================================== */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { synthesize, synthesizeBatch, DEFAULT_MODEL, FALLBACK_MODEL } from './tts-gemini.mjs';
import { loadKey, describe, storeHint } from './key-source.mjs';
import { claimWorkDir } from './workdir.mjs';
import { requireCmd } from './env.mjs';

requireCmd('ffmpeg');
requireCmd('ffprobe');

const argv = process.argv.slice(2);
const flag = (n, d) => {
  const i = argv.indexOf('--' + n);
  return i === -1 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true);
};

const SCRIPT = flag('script');
const OUT_DIR = String(flag('out', 'out'));
const ONLY = flag('only', null);                  // synthesize just one segment key
const VOICE = String(flag('voice', 'Aoede'));
const MODEL = String(flag('model', 'gemini-3.8-flash-lite-tts'));
const INTERACTIVE = !!flag('interactive', false);  // opt OUT of batch: per-segment, synchronous
/* ---- concurrent direct TTS (D50): opt-in route, parsed before BATCH is derived ---- */
const CONCURRENT_GIVEN = argv.includes('--concurrent');
if (CONCURRENT_GIVEN && (INTERACTIVE || argv.includes('--batch'))) {
  console.error(`usage error: --concurrent cannot be combined with ${INTERACTIVE ? '--interactive' : '--batch'}. ` +
    'Pick one route: the default batch job, --interactive (sequential direct calls), or --concurrent N (direct calls, at most N at once).');
  process.exit(1);
}
const CONCURRENT_RAW = flag('concurrent', null);
if (CONCURRENT_GIVEN && !/^[1-9]\d*$/.test(String(CONCURRENT_RAW))) {
  console.error(`usage error: --concurrent needs a whole number N >= 1 (the most direct calls in flight at once), got ${CONCURRENT_RAW === true ? 'no value' : `"${CONCURRENT_RAW}"`}. Example: --concurrent 4`);
  process.exit(1);
}
const CONCURRENT = CONCURRENT_GIVEN ? Number(CONCURRENT_RAW) : 0;   // 0 = route off
const BATCH = !INTERACTIVE && !CONCURRENT;         // default: one batch job for all pending segments
const FALLBACK = MODEL === FALLBACK_MODEL ? DEFAULT_MODEL : FALLBACK_MODEL;  // the other TTS model
const LEAD = parseFloat(flag('lead', '0.6'));     // silence before the first word
const GAP = parseFloat(flag('gap', '0.75'));      // silence between segments
const TAIL = parseFloat(flag('tail', '1.6'));     // silence after the last word
const SR = 22050;

if (!SCRIPT || !existsSync(SCRIPT)) {
  console.error('usage: node tools/build-audio.mjs --script <script.json> --out <dir> [--only key] [--interactive | --concurrent N]');
  process.exit(1);
}

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
const durationOf = f => parseFloat(
  run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim()
);

const script = JSON.parse(readFileSync(SCRIPT, 'utf8'));

/* One work dir per video, or the fixed artefact names collide: a second video's
   run would overwrite the first's timeline.json and everything downstream would
   read the wrong video's timings. Checked before any filesystem or API work. */
claimWorkDir(OUT_DIR, script, 'build-audio');

const narDir = join(OUT_DIR, 'narration');
mkdirSync(narDir, { recursive: true });

const { key, source: keySrc, store } = loadKey(flag('key'));
if (!key) { console.error('No API key found. Store it in your OS secret store.\n' + storeHint(store)); process.exit(1); }
console.log(`[auth]  ${describe(keySrc, key)}`);
console.log(`[model] ${MODEL}  voice=${VOICE}${BATCH ? `  batch (fallback ${FALLBACK})` : ''}`);
if (CONCURRENT) console.log(`[tts]   concurrent direct calls (D50): at most ${CONCURRENT} at once; a quota error falls back to one batch job (fallback model ${FALLBACK})`);

const wanted = script.segments.filter(s => !ONLY || s.key === ONLY);
if (!wanted.length) { console.error(`no segment matched --only ${ONLY}`); process.exit(1); }

const segments = [];
let cursor = LEAD;
let calls = 0;
let batchJobs = 0;

/* ---- phase 1: ensure every wanted segment has its WAV on disk ---- */
const missing = [];
const wasCached = new Map();
for (const seg of wanted) {
  const wav = join(narDir, `${seg.key}.wav`);
  const srcFile = join(narDir, `${seg.key}.src`);
  const cached = existsSync(wav) && existsSync(srcFile) && readFileSync(srcFile, 'utf8') === seg.text;
  wasCached.set(seg.key, cached && !flag('force'));
  if (cached && !flag('force')) {
    console.log(`  [tts] ${seg.key.padEnd(7)} reused (text unchanged)`);
  } else {
    missing.push(seg);
  }
}

if (missing.length) {
  if (CONCURRENT) {
    /* ---- concurrent direct TTS (D50) ----
       Synthesise the pending segments with at most CONCURRENT direct calls in
       flight, COLLECT every result, then write them in segment order, so the files,
       the calls counter and the log do not depend on which call finished first.
       A quota error on a direct call (a per-day 429, or a per-minute 429 that
       survived call()'s own retries) does not fail the run: those segments go
       together into ONE batch job, the route that sidesteps the per-day limit.
       Any other error fails the run with the same message as the sequential route,
       after the segments that did succeed have been written to the cache. */
    const isQuotaError = e => e.daily === true || /^Gemini TTS 429\b/.test(e.message);
    console.log(`  [tts] ${missing.length} segment(s) pending: direct calls, at most ${CONCURRENT} at once`);
    const outcome = new Array(missing.length);        // index in `missing` -> { wav } | { error }
    let nextIndex = 0;
    let fatal = false;                                // a non-quota error: launch no new calls
    const worker = async () => {
      while (!fatal && nextIndex < missing.length) {
        const i = nextIndex++;
        const seg = missing[i];
        try {
          const { wav } = await synthesize({ text: seg.text, voice: VOICE, style: seg.style, model: MODEL, key });
          outcome[i] = { wav };
        } catch (e) {
          outcome[i] = { error: e, quota: isQuotaError(e) };
          if (!outcome[i].quota) fatal = true;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENT, missing.length) }, worker));

    const quotaSegs = missing.filter((_, i) => outcome[i]?.quota);
    const failure = missing.map((seg, i) => ({ seg, o: outcome[i] })).find(x => x.o?.error && !x.o.quota);
    let batchError = null;
    const fromBatch = new Map();
    if (!failure && quotaSegs.length) {
      console.log(`  [tts] ${quotaSegs.length} segment(s) hit a quota limit on direct calls; falling back to one batch job`);
      try {
        const { segments: made, jobs } = await synthesizeBatch({
          segments: quotaSegs.map(s => ({ key: s.key, text: s.text, style: s.style })),
          voice: VOICE, model: MODEL, fallbackModel: FALLBACK, key,
        });
        batchJobs += jobs;
        for (const { key: k, wav: buf } of made) fromBatch.set(k, buf);
      } catch (e) { batchError = e; }
    }

    missing.forEach((seg, i) => {                     // segment order, whatever the completion order
      const buf = outcome[i]?.wav ?? fromBatch.get(seg.key);
      if (!buf) return;
      const raw = join(narDir, `${seg.key}.raw.wav`);
      const wavPath = join(narDir, `${seg.key}.wav`);
      writeFileSync(raw, buf);
      run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-ar', String(SR), '-ac', '1', wavPath]);
      rmSync(raw, { force: true });
      writeFileSync(join(narDir, `${seg.key}.src`), seg.text);
      calls++;
      console.log(`  [tts] ${seg.key.padEnd(7)} ${durationOf(wavPath).toFixed(2)}s  (${seg.text.split(/\s+/).filter(Boolean).length} words)`);
    });

    const bad = failure ? { seg: failure.seg, e: failure.o.error } : batchError ? { seg: null, e: batchError } : null;
    if (bad) {
      if (bad.seg) console.log(`  [tts] ${bad.seg.key.padEnd(7)} FAILED`);
      console.error('\n[error] ' + bad.e.message.split('\n')[0]);
      process.exit(1);
    }
  } else if (BATCH) {
    const { segments: made, jobs } = await synthesizeBatch({
      segments: missing.map(s => ({ key: s.key, text: s.text, style: s.style })),
      voice: VOICE, model: MODEL, fallbackModel: FALLBACK, key,
    });
    batchJobs += jobs;
    for (const { key: k, wav: buf } of made) {
      const seg = missing.find(s => s.key === k);
      const raw = join(narDir, `${k}.raw.wav`);
      const wavPath = join(narDir, `${k}.wav`);
      writeFileSync(raw, buf);
      run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-ar', String(SR), '-ac', '1', wavPath]);
      rmSync(raw, { force: true });
      writeFileSync(join(narDir, `${k}.src`), seg.text);
      calls++;
      console.log(`  [tts] ${k.padEnd(7)} ${durationOf(wavPath).toFixed(2)}s  (${seg.text.split(/\s+/).filter(Boolean).length} words)`);
    }
  } else {
    for (const seg of missing) {
      process.stdout.write(`  [tts] ${seg.key.padEnd(7)} … `);
      try {
        const { wav: buf } = await synthesize({ text: seg.text, voice: VOICE, style: seg.style, model: MODEL, key });
        const raw = join(narDir, `${seg.key}.raw.wav`);
        writeFileSync(raw, buf);
        run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-ar', String(SR), '-ac', '1', join(narDir, `${seg.key}.wav`)]);
        rmSync(raw, { force: true });
        writeFileSync(join(narDir, `${seg.key}.src`), seg.text);
        calls++;
        console.log(`${durationOf(join(narDir, `${seg.key}.wav`)).toFixed(2)}s  (${seg.text.split(/\s+/).filter(Boolean).length} words)`);
      } catch (e) {
        console.log('FAILED');
        console.error('\n[error] ' + e.message.split('\n')[0]);
        process.exit(1);
      }
    }
  }
}

/* ---- phase 2: measure every segment and build the timeline ---- */
for (const seg of wanted) {
  const dur = durationOf(join(narDir, `${seg.key}.wav`));
  // A segment may declare a hold: extra silence after the spoken words, giving the
  // visuals room a beat needs beyond its narration. pacing-check reports the
  // shortfall; this pad resolves it (and re-running is free — the TTS is cached).
  const pad = Number(seg.pad) || 0;
  segments.push({ key: seg.key, start: +cursor.toFixed(3), end: +(cursor + dur).toFixed(3), duration: +dur.toFixed(3), pad: pad, words: seg.text.split(/\s+/).filter(Boolean).length, cached: !!wasCached.get(seg.key) });
  cursor += dur + pad + GAP;
}

const total = +(cursor - GAP + TAIL).toFixed(3);

/* ---- partial runs must not touch the global artefacts ----
   `--only` is a smoke test ("does TTS work for this segment?"). It used to write
   the concatenated `narration.wav`, `timeline.json` and `timeline.js` from that
   one segment, silently replacing a finished video's timeline with a one-scene
   version that no downstream stage could use. A partial run now stops here with a
   segment-scoped timeline and leaves the global artefacts exactly as they were. */
const complete = wanted.length === script.segments.length;
if (!complete) {
  const suffix = wanted.map(s => s.key).join('+');
  const partialPath = join(OUT_DIR, `timeline.${suffix}.json`);
  writeFileSync(partialPath, JSON.stringify({
    script: SCRIPT, voice: VOICE, model: MODEL, measured: true, partial: true,
    requested: wanted.length, of: script.segments.length, total, segments,
  }, null, 2));

  const hadGlobal = existsSync(join(OUT_DIR, 'timeline.json'));
  console.log(`\n[partial] ${wanted.length} of ${script.segments.length} segment(s) requested — a partial run.`);
  console.log(`[partial] NOT written: narration.wav, timeline.json, timeline.js${hadGlobal ? ' (an existing timeline.json was left untouched)' : ''}`);
  console.log(`[partial] measured timeline: ${partialPath}`);
  console.log(`[partial] re-run without --only to rebuild the full track.`);
  process.exit(0);
}

/* ---- build the full narration track (silence + segments + silence) ---- */
const sil = (name, secs) => {
  const p = join(narDir, `silence-${name}.wav`);
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `anullsrc=r=${SR}:cl=mono`, '-t', String(secs), p]);
  return p;
};

const parts = [];
if (LEAD > 0) parts.push(sil('lead', LEAD));
wanted.forEach((seg, i) => {
  parts.push(join(narDir, `${seg.key}.wav`));
  const pad = Number(seg.pad) || 0;
  if (pad > 0) parts.push(sil(`${seg.key}-hold`, pad));
  const isLast = i === wanted.length - 1;
  const gap = isLast ? TAIL : GAP;
  if (gap > 0) parts.push(sil(isLast ? 'tail' : 'gap', gap));
});
// ffmpeg resolves entries in a concat list RELATIVE TO THE LIST FILE, so every
// entry must be absolute or paths silently double up.
const listFile = join(narDir, 'concat.txt');
writeFileSync(listFile, parts.map(p => `file '${resolve(p)}'`).join('\n') + '\n');
run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-ar', String(SR), '-ac', '1', join(OUT_DIR, 'narration.wav')]);
const trackDur = durationOf(join(OUT_DIR, 'narration.wav'));

// Each segment OWNS a contiguous slice of the finished video: from its lead-in
// to the next segment's lead-in. These tile the whole timeline with no gaps, so
// per-segment renders can simply be concatenated.
const windows = {};
const grandTotal = Math.max(total, trackDur);
segments.forEach((sg, i) => {
  const wStart = i === 0 ? 0 : sg.start - LEAD;
  const wEnd = i === segments.length - 1 ? grandTotal : segments[i + 1].start - LEAD;
  windows[sg.key] = { start: +wStart.toFixed(3), end: +wEnd.toFixed(3), dur: +(wEnd - wStart).toFixed(3) };
});

const timeline = {
  script: SCRIPT,
  voice: VOICE,
  model: MODEL,
  measured: true,
  total: grandTotal,
  segments,
  windows,
  calls,
};
writeFileSync(join(OUT_DIR, 'timeline.json'), JSON.stringify(timeline, null, 2));

// scenes: a browser host loads this with <script> — file:// cannot fetch JSON
// Per-video: the browser-loadable timeline lives beside timeline.json, so a second
// video no longer overwrites a global src/timeline.js (ROADMAP §1, "Work-dir layout").
const scenes = {};
segments.forEach(sg => { scenes[sg.key] = { start: sg.start, end: sg.end, dur: sg.duration }; });
writeFileSync(join(OUT_DIR, 'timeline.js'),
  'window.TIMELINE = ' + JSON.stringify({
    fps: 30, width: 1920, height: 1080,
    total: grandTotal, scenes, windows, segments,
  }, null, 2) + ';\n');

console.log(`\n[audio] ${calls} segment(s) synthesized${BATCH ? ` via ${batchJobs} batch job(s)` : ''} · narration track ${trackDur.toFixed(2)}s`);
if (CONCURRENT) console.log(`[audio] concurrent direct TTS (D50): at most ${CONCURRENT} at once; ${batchJobs} fallback batch job(s)`);
console.log(`[windows] ${Object.entries(windows).map(([k, w]) => k + ' ' + w.dur + 's').join(' · ')}`);
segments.forEach(s => console.log(`   ${s.key.padEnd(7)} ${String(s.start).padStart(7)}s -> ${String(s.end).padStart(7)}s  (${s.duration}s)`));
console.log(`[out] ${join(OUT_DIR, 'narration.wav')}`);
console.log(`[out] ${join(OUT_DIR, 'timeline.json')}`);
console.log(`[out] ${join(OUT_DIR, 'timeline.js')}  (browser-loadable, ${segments.length} scene(s))`);
