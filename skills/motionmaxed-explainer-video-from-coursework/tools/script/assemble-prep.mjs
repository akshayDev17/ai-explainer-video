#!/usr/bin/env node
/* =============================================================================
   assemble-prep.mjs — make the folder the shared assemble.mjs --parts-dir needs, from the
   outputs of the audio stage and the rendered parts, so no manifest is written by hand.

   Usage:
     node assemble-prep.mjs --work <workDir> [--audio <dir>] [--parts-dir <dir>] [--out <dir>] [--name <film>] [--film-config <file>] [--link]

   Defaults: --audio <work>/audio, --parts-dir <work>/render, --out <work>/assemble, --name film.

   assemble.mjs (shared tools) reads from its --work folder: manifest.json (an entry per segment key), timeline.json (with `windows`
   that tile and a `total`), narration.wav; and from --script the script.json whose segments it assembles. With --parts-dir it takes the
   parts rendered earlier, <parts-dir>/<key>/part-<key>.mp4 with the part-<key>.render.json sidecar the renderer writes, checks each
   (wrong-video guard) and concatenates them, then muxes narration.wav once.

   This tool writes, in --out:
     manifest.json   { hosts, segments: { <key>: { host, scene } } } for the keys of beats-input.json (the segments voiced and aligned)
     timeline.json   built from beats-input.json: total, segments (key, start, end, duration, pad, words), windows { key: { start, end, dur } }
     narration.wav   a copy (or a symlink with --link) of <audio>/narration.wav
   It refuses (exit 1) when: a segment has no part or no sidecar, the keys of script.json and beats-input.json differ, the windows do not tile,
   the sidecar names another segment, or narration.wav is missing. Then it prints the assemble.mjs command to run.
   ========================================================================== */
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, symlinkSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const flag = (n, d) => {
  const i = argv.indexOf('--' + n);
  return i === -1 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true);
};
const WORK = resolve(String(flag('work', process.cwd())));
const AUDIO = resolve(String(flag('audio', join(WORK, 'audio'))));
const PARTS = resolve(String(flag('parts-dir', join(WORK, 'render'))));
const OUT = resolve(String(flag('out', join(WORK, 'assemble'))));
const NAME = String(flag('name', 'film'));
const FILM_CONFIG = flag('film-config', null);
const LINK = !!flag('link', false);
const HERE = dirname(fileURLToPath(import.meta.url));
const ASSEMBLE = resolve(HERE, '..', '..', '..', 'explainer-video-from-coursework', 'tools', 'assemble.mjs');

const need = (p, what) => { if (!existsSync(p)) { console.error(`[assemble-prep] ${what} not found: ${p}`); process.exit(1); } return p; };
const readJson = p => JSON.parse(readFileSync(p, 'utf8'));

const scriptPath = need(join(AUDIO, 'script.json'), 'script.json (the segments voiced)');
const beats = readJson(need(join(AUDIO, 'beats-input.json'), 'beats-input.json (run make_beats_input.py)'));
const wav = need(join(AUDIO, 'narration.wav'), 'narration.wav');
const script = readJson(scriptPath);
const errors = [];

const keys = beats.segments.map(s => s.key);
const scriptKeys = script.segments.map(s => s.key);
if (JSON.stringify(keys) !== JSON.stringify(scriptKeys)) errors.push(`script.json has segments [${scriptKeys}] but beats-input.json has [${keys}]`);

/* windows from beats-input.json: they must tile from 0 to the track total (assemble.mjs checks the same before it renders) */
const windows = {};
let cursor = 0;
for (const s of beats.segments) {
  if (Math.abs(s.t0 - cursor) > 0.01) errors.push(`window gap or overlap at ${s.key}: expected ${cursor.toFixed(3)}, got ${s.t0}`);
  windows[s.key] = { start: s.t0, end: s.t1, dur: s.windowDur };
  cursor = s.t1;
}
if (Math.abs(cursor - beats.total) > 0.05) errors.push(`windows end at ${cursor.toFixed(3)} but the track total is ${beats.total}`);

/* the parts: <parts-dir>/<key>/part-<key>.mp4 and its sidecar, which must name the same segment */
for (const key of keys) {
  const mp4 = join(PARTS, key, `part-${key}.mp4`);
  const side = join(PARTS, key, `part-${key}.render.json`);
  if (!existsSync(mp4)) { errors.push(`${key}: no part at ${mp4}`); continue; }
  if (!existsSync(side)) { errors.push(`${key}: no sidecar at ${side}`); continue; }
  const r = readJson(side);
  if (r.segment !== key) errors.push(`${key}: its sidecar says it was rendered for segment "${r.segment}"`);
}
if (errors.length) {
  console.error('[assemble-prep] cannot prepare:');
  for (const e of errors) console.error('  x ' + e);
  process.exit(1);
}

const segments = beats.segments.map((s, i) => {
  const last = i === beats.segments.length - 1;
  // pad = extra silence a segment declared after its speech: window = speech + pad + gap; the last window is lead + speech + pad + tail
  const pad = Math.max(0, +(s.windowDur - s.speechDur - (last ? beats.tail + beats.lead : beats.gap)).toFixed(3));
  return { key: s.key, start: s.speechStart, end: s.speechEnd, duration: s.speechDur, pad, words: s.scriptWords, cached: false };
});
const timeline = {
  script: scriptPath, voice: beats.voice, model: beats.ttsModel, measured: true, total: beats.total,
  segments, windows,
};
const manifest = {
  hosts: { html: 'src/scene-html.html' },
  segments: Object.fromEntries(keys.map(k => [k, { host: 'html', scene: k }])),
};

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
writeFileSync(join(OUT, 'timeline.json'), JSON.stringify(timeline, null, 2) + '\n');
const dest = join(OUT, 'narration.wav');
rmSync(dest, { force: true });
if (LINK) symlinkSync(wav, dest); else copyFileSync(wav, dest);

console.log(`[assemble-prep] ${keys.length} segments (${keys[0]} .. ${keys[keys.length - 1]}), total ${beats.total}s -> ${OUT}`);
console.log('[assemble-prep] wrote manifest.json, timeline.json, narration.wav');
console.log('[assemble-prep] run:');
console.log(`  node ${ASSEMBLE} --script ${scriptPath} --work ${OUT} --name ${NAME} --parts-dir ${PARTS}` + (FILM_CONFIG ? ` --film-config ${resolve(String(FILM_CONFIG))}` : ''));
