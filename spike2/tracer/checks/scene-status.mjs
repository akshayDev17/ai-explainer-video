// PROTOTYPE - throwaway (spike/tracer-1). Never merged. Written in stage 8b (the stop-and-resume test, D13).
//
// scene-status: for each segment of <work>/audio/beats-input.json, say whether its scene folder is FINISHED.
// It reads only files, and re-runs the checks (it never trusts a saved "PASS" alone). It writes nothing.
//
//   node scene-status.mjs [--work <work dir>] [--no-rerun] [--json]
//
// A segment is
//   NOT STARTED  its folder <work>/scenes/<key>/ is missing or holds no file;
//   FINISHED     every required file is present AND (unless --no-rerun) all six checks pass when run again now
//                AND checks-output.txt records the four PASS lines;
//   REDO         anything in between: some files exist, but a required file is missing or a check fails (reasons are listed).
//
// Required files: index.html, storyboard.md, checks-output.txt, component-log.md, gate-flags.md, review-notes.md,
//                 scene-trace.md, metrics.md, review-contact-sheet.png.
// Six checks, re-run on index.html against THIS work dir's files (so a copy of the work folder is checked as itself):
//   beat-check, layout-check, text-check, look-check, lint (gate G5), selftest-runtime.
//
// Exit code: 0 when every segment before the first NOT STARTED one is FINISHED (the work is a clean prefix, resume at the
// first NOT STARTED, or "all done"); 1 when a segment before that point is REDO (resume there first), or when a segment
// after the first NOT STARTED one has files (a hole); 2 on a usage or read error.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tracer = resolve(here, '..');
const argv = process.argv.slice(2);
const val = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const WORK = resolve(val('work', join(here, '../../../../work')));
const RERUN = !argv.includes('--no-rerun'), JSON_OUT = argv.includes('--json');

const REQUIRED = ['index.html', 'storyboard.md', 'checks-output.txt', 'component-log.md', 'gate-flags.md', 'review-notes.md', 'scene-trace.md', 'metrics.md', 'review-contact-sheet.png'];
const SAVED_PASS = ['BEAT-CHECK: PASS', 'LAYOUT-CHECK: PASS', 'TEXT-CHECK: PASS', 'LOOK-CHECK: PASS'];

const beatsPath = join(WORK, 'audio/beats-input.json');
if (!existsSync(beatsPath)) { console.error(`scene-status: no ${beatsPath}`); process.exit(2); }
const segments = JSON.parse(readFileSync(beatsPath, 'utf8')).segments.map((s) => s.key);

const run = (name, args, pass) => new Promise((res) => {
  const p = spawn('node', args, { encoding: 'utf8' });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => res({ name, ok: code === 0 && pass(out), code, tail: out.trim().split('\n').slice(-2).join(' | ').slice(0, 220) }));
});
const checksFor = (scene) => [
  run('beat-check', [join(tracer, 'checks/beat-check.mjs'), scene, '--beats-input', beatsPath], (o) => /BEAT-CHECK: PASS/.test(o)),
  run('layout-check', [join(tracer, 'checks/layout-check.mjs'), scene, '--beats-input', beatsPath], (o) => /LAYOUT-CHECK: PASS/.test(o)),
  run('text-check', [join(tracer, 'checks/text-check.mjs'), scene, '--beats-input', beatsPath, '--trace-table', join(WORK, 'trace-table.md'), '--numbers', join(WORK, 'numbers.json')], (o) => /TEXT-CHECK: PASS/.test(o)),
  run('look-check', [join(tracer, 'checks/look-check.mjs'), scene, '--look', join(WORK, 'look/look.json')], (o) => /LOOK-CHECK: PASS/.test(o)),
  run('lint G5', [join(tracer, 'motionmaxed/scripts/lint.mjs'), scene, '--times', '1,5,9'], (o) => /GATE G5: PASS/.test(o)),
  run('selftest', [join(tracer, 'selftest-runtime.mjs'), scene], (o) => /SELFTEST PASS/.test(o)),
];

const results = [];
for (const key of segments) {
  const dir = join(WORK, 'scenes', key);
  const present = existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith('.')) : [];
  const r = { key, dir, files: present.length, reasons: [], checks: [] };
  if (present.length === 0) { r.state = 'NOT STARTED'; results.push(r); continue; }
  for (const f of REQUIRED) if (!existsSync(join(dir, f))) r.reasons.push(`missing ${f}`);
  const co = join(dir, 'checks-output.txt');
  if (existsSync(co)) { const t = readFileSync(co, 'utf8'); for (const l of SAVED_PASS) if (!t.includes(l)) r.reasons.push(`checks-output.txt lacks "${l}"`); }
  const scene = join(dir, 'index.html');
  if (RERUN && existsSync(scene)) {
    r.checks = await Promise.all(checksFor(scene));
    for (const c of r.checks) if (!c.ok) r.reasons.push(`${c.name} does not pass when re-run (exit ${c.code}): ${c.tail}`);
  }
  r.state = r.reasons.length ? 'REDO' : 'FINISHED';
  results.push(r);
}

const firstNot = results.findIndex((r) => r.state === 'NOT STARTED');
const frontier = firstNot === -1 ? results.length : firstNot;
const redo = results.slice(0, frontier).filter((r) => r.state !== 'FINISHED');
const holes = results.slice(frontier + 1).filter((r) => r.state !== 'NOT STARTED');
const resumeAt = redo.length ? redo[0].key : (firstNot === -1 ? null : results[firstNot].key);
const exit = redo.length || holes.length ? 1 : 0;

if (JSON_OUT) console.log(JSON.stringify({ work: WORK, results, resumeAt, exit }, null, 1));
else {
  console.log(`scene-status  work ${WORK}  ${segments.length} segments  ${RERUN ? 'checks re-run' : 'checks NOT re-run (--no-rerun)'}`);
  for (const r of results) {
    const chk = r.checks.length ? '  checks: ' + r.checks.map((c) => `${c.name} ${c.ok ? 'PASS' : 'FAIL'}`).join(', ') : '';
    console.log(`  ${r.key.padEnd(10)} ${r.state.padEnd(11)} ${r.state === 'NOT STARTED' ? '' : `${r.files} files${chk}`}`);
    for (const x of r.reasons) console.log(`      - ${x}`);
  }
  for (const h of holes) console.log(`  HOLE: ${h.key} has files but a segment before it is NOT STARTED`);
  console.log(redo.length ? `RESULT: redo ${redo.map((r) => r.key).join(', ')} first (before the first NOT STARTED segment); resume at ${resumeAt}`
    : holes.length ? `RESULT: hole in the sequence; resume at ${resumeAt}`
    : resumeAt ? `RESULT: ${frontier} segment(s) finished; resume at ${resumeAt}` : 'RESULT: all segments finished');
}
process.exit(exit);
