#!/usr/bin/env node
// html host adapter (D34/D35/D39): write a film's render config, the D35 pin (one Chrome mode, binary and flag set per film) plus the speed options the user consented to (D39).
// Nothing film-specific is typed in: segment keys and windows come from the film's beats-input.json.
//   node tools/film-config.mjs --work <workDir> --film <name> --out <configPath> [--mode gpu|software] [--renders-log <jsonl>] [--fps 30]
//   <workDir>/audio/beats-input.json must hold segments[{key,t0,t1}]. Window frame counts are cumulative-rounded (round(t1 * fps) minus the previous end),
//   so that the segments add up to the narration track with no drift. Options written: format png, frame skipping off, parallel segments on (the defaults of D39;
//   a lever that can change pixels is switched on only by editing this file after the user consents). Read by render.mjs (--film-config), assemble.mjs and mode-pin-check.mjs.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { modePin } from './chromium.mjs';

const a = process.argv.slice(2);
const g = (n, d) => { const i = a.indexOf('--' + n); return i === -1 ? d : a[i + 1]; };
const work = g('work'), film = g('film'), out = g('out');
if (!work || !film || !out) { console.error('usage: film-config.mjs --work <workDir> --film <name> --out <configPath> [--mode gpu|software] [--renders-log <jsonl>] [--fps 30]'); process.exit(1); }
const fps = parseInt(g('fps', '30'), 10);
const mode = g('mode', 'gpu');
const pin = modePin(mode);
const ver = execFileSync(pin.chrome, ['--version'], { encoding: 'utf8' }).trim();
const log = g('renders-log');
const webgl = log && existsSync(log)
  ? (readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).find((r) => r.mode === mode) || {}).webgl ?? null
  : null;
const beats = JSON.parse(readFileSync(join(work, 'audio', 'beats-input.json'), 'utf8'));
let prev = 0;
const segments = Object.fromEntries(beats.segments.map(({ key, t0, t1 }) => {
  const end = Math.round(t1 * fps); const frames = end - prev; prev = end; return [key, { t0, t1, frames }];
}));
const cfg = {
  note: 'The film render config (D35 pin + speed options). Every segment render reads it (render.mjs --film-config); tools/mode-pin-check.mjs fails the film when any segment differs.',
  film, pinned_at: new Date().toISOString(),
  mode, chrome: pin.chrome, chrome_version: ver, webgl, flags: pin.flags,
  host: 'skills/explainer-video-from-coursework/src/scene-html.html', width: 1920, height: 1080, fps,
  segments,
  options: { format: 'png', jpeg_quality: null, dedup: false, parallel: true },
  consent: {
    [mode === 'gpu' ? 'gpu' : 'software_rasteriser']: mode === 'gpu' ? 'on by consent (D35)' : 'the default of the older skills, no consent needed',
    parallel_segments_separate_ports: 'on by consent (D22)',
    png_transport: 'default, lossless: no consent needed',
    jpeg_transport: 'NOT consented (lossy, D39); measure on a side test only',
    frame_skipping_on_page_state: 'NOT consented (can change pixels, D39); measure on a side test only',
  },
};
writeFileSync(out, JSON.stringify(cfg, null, 1) + '\n');
console.log(ver, webgl);
