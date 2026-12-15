#!/usr/bin/env node
/* =============================================================================
   assemble.mjs — render every segment of a script and concatenate them.

   Each segment owns a contiguous WINDOW of the finished video (emitted by the
   audio stage). So assembly is:

     for each segment:
        render its window slice through its own host + config   -> SILENT part
     concatenate the parts                                       -> full video
     mux the single measured narration track                     -> final
     verify the mux tracks the narration                         -> guard

   Parts are rendered silent on purpose. Muxing narration onto each part would
   restart the whole track at every segment boundary — which is exactly the bug
   this file used to have.

   Usage:
     node tools/assemble.mjs --script out/<name>/scripts/NN-<slug>.json \
                             --work out/<name>/<NN> --name <output> \
                              --dest <destination> [--port 9333]

   `--port` (default 9333) is forwarded to every per-segment render.mjs. Chromium's
   CDP port is the ONE resource two concurrent assemblies share, and sharing it does
   not fail cleanly: the second render attaches to the first browser's page and
   encodes the FIRST video's scene under its own name (measured on two concurrent
   runs — identical decoded frame hashes, exit 0, a valid MP4 of the wrong video).
   Because that failure is silent, the port is asserted free before segment one.
   ========================================================================== */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createConnection } from 'node:net';
import { createHash } from 'node:crypto';   // html host adapter (D34/D35/D39)
import { requireCmd } from './env.mjs';
import { videoDir } from './naming.mjs';
import { claimWorkDir } from './workdir.mjs';

requireCmd('ffmpeg');
requireCmd('ffprobe');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n, d) => {
  const i = argv.indexOf('--' + n);
  return i === -1 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true);
};

const SCRIPT = flag('script');
const WORK = String(flag('work', 'out/video'));
const NAME = String(flag('name', 'video'));
const FPS = String(flag('fps', '30'));
const ONLY = flag('only', null);
const KEEP = !!flag('keep-parts', false);
const TOLERANCE = parseFloat(flag('audio-tolerance', '1.5'));   // dB
const DEST = flag('dest', null);   // where to copy the finished mp4 (never committed)
/* html host adapter (D34/D35/D39): --parts-dir <dir> assembles parts rendered EARLIER and IN PARALLEL (<dir>/<key>/part-<key>.mp4 with the part-<key>.render.json
   sidecar render.mjs writes) instead of rendering them here one after another. Before anything is concatenated: WRONG-VIDEO GUARD (each part's recorded scene, as the
   page reported it while rendering, must equal the segment it is filed under; its recorded sha256 must match the file; it must be a final render), then, with
   --film-config, tools/mode-pin-check.mjs: one Chrome mode and flag set per film. Without --parts-dir nothing here runs. */
const PARTS_DIR = flag('parts-dir', null);
const FILM_CONFIG = flag('film-config', null);
const PORT = String(flag('port', '9333'));  // CDP port, forwarded to every segment render.
                                            // One per concurrent assembly (SERIES.md rule 2).

/* Refuse a port someone else already owns. Without this, render.mjs attaches to the
   other browser's page and encodes the wrong video with no error (see header). */
function isPortFree(port) {
  return new Promise((resolve) => {
    const sock = createConnection({ host: '127.0.0.1', port: Number(port) });
    sock.once('connect', () => { sock.destroy(); resolve(false); });  // someone is listening
    sock.once('error', () => { sock.destroy(); resolve(true); });     // ECONNREFUSED -> free
    setTimeout(() => { sock.destroy(); resolve(true); }, 750);
  });
}

if (!SCRIPT || !existsSync(SCRIPT)) {
  console.error('usage: node tools/assemble.mjs --script <script.json> --work <dir> --name <output>');
  process.exit(1);
}

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
const ffprobeDur = f =>
  parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

const script = JSON.parse(readFileSync(SCRIPT, 'utf8'));

/* One work dir per video (see tools/workdir.mjs) — parts/, the silent cut and the
   final MP4 all have fixed names, so a shared dir would overwrite another video. */
claimWorkDir(WORK, script, 'assemble');
/* Per-video manifest: <work>/manifest.json. Falls back to the legacy global path so
   a work dir that hasn't been migrated yet still assembles. */
const manifestPath = existsSync(join(WORK, 'manifest.json'))
  ? join(WORK, 'manifest.json')
  : join(ROOT, 'scenes', 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const timelinePath = join(WORK, 'timeline.json');
if (!existsSync(timelinePath)) {
  console.error(`no timeline at ${timelinePath} — run tools/build-audio.mjs first`);
  process.exit(1);
}
const tl = JSON.parse(readFileSync(timelinePath, 'utf8'));
const windows = tl.windows || {};
const narration = join(WORK, 'narration.wav');

/* ---------------- pre-flight: nothing missing, windows must tile ---------------- */
const errors = [];
script.segments.forEach(sg => {
  if (!windows[sg.key]) errors.push(`segment "${sg.key}" has no window in the timeline`);
  if (!manifest.segments[sg.key]) errors.push(`segment "${sg.key}" has no entry in manifest.json`);
});
let cursor = 0;
for (const sg of script.segments) {
  const w = windows[sg.key];
  if (!w) continue;
  if (Math.abs(w.start - cursor) > 0.01) errors.push(`window gap/overlap at "${sg.key}": expected ${cursor.toFixed(2)}, got ${w.start}`);
  cursor = w.end;
}
if (Math.abs(cursor - tl.total) > 0.05) errors.push(`windows end at ${cursor.toFixed(2)} but the timeline is ${tl.total}s`);
if (errors.length) {
  console.error('\n[assemble] cannot proceed:');
  errors.forEach(e => console.error('  ✗ ' + e));
  process.exit(1);
}

const order = script.segments.map(s => s.key).filter(k => !ONLY || k === ONLY);
const partDir = resolve(WORK, 'parts');
mkdirSync(partDir, { recursive: true });

console.log(`[assemble] ${order.length} segment(s) · timeline ${tl.total}s · narration ${existsSync(narration) ? 'present' : 'MISSING'} · port ${PORT}\n`);

/* ---------------- render each window, SILENT ---------------- */
if (!PARTS_DIR && !(await isPortFree(PORT))) {   // html host adapter (D34/D35/D39): parts rendered earlier own no port here
  console.error(`\n[assemble] port ${PORT} is already in use — another render/assemble owns it.`);
  console.error(`[assemble] Give this run its own --port (e.g. --port ${Number(PORT) + 1}).`);
  console.error('[assemble] Sharing a CDP port does NOT fail cleanly: the second run attaches to the');
  console.error('           first browser and encodes the other video\'s frames under its own name.');
  process.exit(1);
}
const sha256 = f => createHash('sha256').update(readFileSync(f)).digest('hex');   // html host adapter (D34/D35/D39)
if (PARTS_DIR) {   // html host adapter (D34/D35/D39)
  const bad = [];
  for (const key of order) {
    const mp4 = join(PARTS_DIR, key, `part-${key}.mp4`), side = join(PARTS_DIR, key, `part-${key}.render.json`);
    if (!existsSync(mp4) || !existsSync(side)) { bad.push(`${key}: missing ${existsSync(mp4) ? 'sidecar' : 'part mp4'} under ${join(PARTS_DIR, key)}`); continue; }
    const r = JSON.parse(readFileSync(side, 'utf8'));
    if (r.segment !== key) bad.push(`${key}: sidecar says it was rendered for segment "${r.segment}"`);
    if (r.scene_reported_by_page !== key) bad.push(`${key}: the page that produced it reported scene "${r.scene_reported_by_page}" (wrong video)`);
    if (r.sha256 !== sha256(mp4)) bad.push(`${key}: file sha256 differs from the one recorded when it was rendered (file replaced?)`);
    if ((r.role || 'final') !== 'final') bad.push(`${key}: sidecar role is "${r.role}", not a final render`);
    console.log(`[guard] ${key}: scene "${r.scene_reported_by_page}" port ${r.port} mode ${r.mode} frames ${r.frames} sha ${r.sha256.slice(0, 12)}`);
  }
  if (bad.length) { console.error('\n[assemble] WRONG-VIDEO GUARD tripped:'); bad.forEach(b => console.error('  x ' + b)); process.exit(5); }
  if (FILM_CONFIG) {
    try { process.stdout.write(execFileSync('node', [join(ROOT, 'tools', 'mode-pin-check.mjs'), '--config', FILM_CONFIG, '--parts', PARTS_DIR, '--keys', order.join(',')], { encoding: 'utf8' })); }
    catch (e) { process.stdout.write(String(e.stdout || '')); console.error('\n[assemble] MODE-PIN check failed: not every segment was rendered in the film\'s pinned mode'); process.exit(6); }
  }
  for (const key of order) copyFileSync(join(PARTS_DIR, key, `part-${key}.mp4`), join(partDir, `part-${key}.mp4`));
}
for (const key of (PARTS_DIR ? [] : order)) {   // html host adapter (D34/D35/D39): parts already rendered are not rendered again
  const w = windows[key];
  const m = manifest.segments[key];
  const host = manifest.hosts[m.host];
  if (!host) { console.error(`unknown host "${m.host}" for ${key}`); process.exit(1); }
  console.log(`▶ ${key.padEnd(7)} ${String(w.dur).padStart(6)}s  (t ${w.start} → ${w.end})  ${m.host}/${m.scene}`);
  run('node', [join(ROOT, 'tools', 'render.mjs'),
    '--scene', `${host}?scene=${m.scene}`,
    '--work', WORK,
    '--range', `${w.start},${w.end}`,
    '--name', `part-${key}`,
    '--outdir', join(WORK, 'parts'),
    '--fps', FPS,
    '--port', PORT,
  ]);
}

/* ---------------- concatenate (identical codec/size/fps -> stream copy) ---------------- */
const parts = order.map(k => join(partDir, `part-${k}.mp4`)).filter(existsSync);
if (parts.length !== order.length) {
  console.error(`\n[assemble] expected ${order.length} parts, found ${parts.length}`);
  process.exit(1);
}
const listFile = join(partDir, 'concat.txt');
writeFileSync(listFile, parts.map(p => `file '${resolve(p)}'`).join('\n') + '\n');

const outDir = resolve(WORK);
const silent = join(outDir, `${NAME}-silent.mp4`);
const final = join(outDir, `${NAME}.mp4`);

console.log('\n[assemble] concatenating…');
run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', silent]);

/* ---------------- mux the narration ONCE ---------------- */
if (existsSync(narration)) {
  console.log('[assemble] muxing narration (once)…');
  run('ffmpeg', ['-y', '-v', 'error', '-i', silent, '-i', narration,
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-af', 'apad', '-shortest',
    '-movflags', '+faststart', final]);
  rmSync(silent, { force: true });
} else {
  console.log('[assemble] no narration.wav — leaving a silent cut');
  rmSync(final, { force: true });
  execFileSync('mv', [silent, final]);
}

/* ---------------- VERIFY: audio must match the narration sample-for-sample ----------------
   RMS was too weak a test: speech sits at a roughly constant level, so a part
   playing the WRONG slice can still look right. verify-audio.mjs compares the
   residual energy after subtraction, which separates "same audio" (near 0) from
   "different audio" (~1.4) unambiguously. */
let verdict = 'skipped (no narration)';
if (existsSync(narration)) {
  console.log('\n[verify] finished audio vs narration track…');
  try {
    const out = execFileSync('node', [join(ROOT, 'tools', 'verify-audio.mjs'),
      '--video', final, '--narration', narration], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
    process.stdout.write(out);
    verdict = 'ok';
  } catch (e) {
    process.stdout.write(String(e.stdout || ''));
    process.stderr.write(String(e.stderr || ''));
    console.error('  ✗ a part is playing the wrong slice of narration (double mux?)');
    process.exit(2);
  }
}

/* ---------------- report ---------------- */
const dur = ffprobeDur(final);
console.log(`\n[done] ${final}`);
console.log(`       ${parts.length} segments · ${dur.toFixed(2)}s · ${(dur / 60).toFixed(2)} min · audio ${verdict}`);

/* ---------------- deliver: the mp4 is the only thing the user keeps ---------
   Copy it to a destination they own; the work dir stays scratch and disposable. */
if (DEST) {
  /* The finished MP4 goes into the video's own folder — the same <NN>-<slug> that
     publish.mjs uses for description.md / captions.srt — so a series sorts into
     consumption order and the three deliverables never collide across videos. */
  const dir = join(resolve(DEST), videoDir(script, basename(WORK)));
  mkdirSync(dir, { recursive: true });
  const destPath = join(dir, NAME + '.mp4');
  copyFileSync(final, destPath);
  console.log(`[dest] ${destPath}`);
}

if (!KEEP) {
  for (const f of readdirSync(partDir)) rmSync(join(partDir, f), { force: true });
  console.log('[clean] parts removed (use --keep-parts to retain)');
}
