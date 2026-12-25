#!/usr/bin/env node
// scene-status: for each segment of <work>/audio/beats-input.json, say whether its scene folder is FINISHED.
// It reads only files, and re-runs the checks (it never trusts a saved "PASS" alone). It writes nothing.
//
//   node scene-status.mjs [--work W] [--no-rerun] [--json]
//
// A segment is
//   NOT STARTED  its folder <work>/scenes/<key>/ is missing or holds no file;
//   FINISHED     every required file is present AND (unless --no-rerun) all seven checks pass when run again now
//                AND checks-output.txt records the four PASS lines;
//   REDO         anything in between: some files exist, but a required file is missing or a check fails (reasons are listed).
//
// A required .md record that still holds the `new-scene stub` line is not written: REDO.
// Required files: index.html, storyboard.md, checks-output.txt, component-log.md, gate-flags.md, review-notes.md, scene-trace.md, metrics.md,
//                 review-contact-sheet.png.
// Seven checks, re-run on index.html against THIS work folder's files (so a copy of the work folder is checked as itself):
//   beat-check, layout-check, text-check, look-check, lint (gate G5), selftest-runtime.
//
// Exit code: 0 when every segment before the first NOT STARTED one is FINISHED (the work is a clean prefix: resume at the
// first NOT STARTED, or "all done"); 1 when a segment before that point is REDO (resume there first), or when a segment
// after the first NOT STARTED one has files (a hole); 2 on a usage or read error.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs, workDir, workPaths, REQUIRED_FILES as REQUIRED, STUB_MARK } from './page-lib.mjs';
import { checkCommands, runCommand } from './check-list.mjs';

const o = parseArgs(process.argv.slice(2), ['work']);
const WORK = workDir(o);
const RERUN = !o['no-rerun'], JSON_OUT = !!o.json;
const SAVED_PASS = ['BEAT-CHECK: PASS', 'LAYOUT-CHECK: PASS', 'TEXT-CHECK: PASS', 'LOOK-CHECK: PASS'];

const beatsPath = workPaths(WORK).beatsInput;
if (!existsSync(beatsPath)) { console.error(`scene-status: no ${beatsPath}`); process.exit(2); }
const segments = JSON.parse(readFileSync(beatsPath, 'utf8')).segments.map((s) => s.key);

const results = [];
for (const key of segments) {
  const dir = join(WORK, 'scenes', key);
  const present = existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith('.')) : [];
  const r = { key, dir, files: present.length, reasons: [], checks: [] };
  if (present.length === 0) { r.state = 'NOT STARTED'; results.push(r); continue; }
  for (const f of REQUIRED) {
    if (!existsSync(join(dir, f))) r.reasons.push(`missing ${f}`);
    else if (f.endsWith('.md') && readFileSync(join(dir, f), 'utf8').includes(STUB_MARK)) r.reasons.push(`${f} is still the stub new-scene.mjs wrote: write it`);
  }
  const co = join(dir, 'checks-output.txt');
  if (existsSync(co)) { const t = readFileSync(co, 'utf8'); for (const l of SAVED_PASS) if (!t.includes(l)) r.reasons.push(`checks-output.txt lacks "${l}"`); }
  const scene = join(dir, 'index.html');
  if (RERUN && existsSync(scene)) {
    r.checks = await Promise.all(checkCommands(scene, key, WORK).map((c) => runCommand(c, WORK)));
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

if (JSON_OUT) console.log(JSON.stringify({ work: WORK, results: results.map((r) => ({ ...r, checks: r.checks.map(({ out, ...c }) => c) })), resumeAt, exit }, null, 1));
else {
  console.log(`scene-status  work ${WORK}  ${segments.length} segments  ${RERUN ? 'checks re-run' : 'checks NOT re-run (--no-rerun)'}`);
  for (const r of results) {
    const chk = r.checks.length ? '  checks: ' + r.checks.map((c) => `${c.name} ${c.ok ? 'PASS' : 'FAIL'}`).join(', ') : '';
    console.log(`  ${r.key.padEnd(14)} ${r.state.padEnd(11)} ${r.state === 'NOT STARTED' ? '' : `${r.files} files${chk}`}`);
    for (const x of r.reasons) console.log(`      - ${x}`);
  }
  for (const h of holes) console.log(`  HOLE: ${h.key} has files but a segment before it is NOT STARTED`);
  console.log(redo.length ? `RESULT: redo ${redo.map((r) => r.key).join(', ')} first (before the first NOT STARTED segment); resume at ${resumeAt}`
    : holes.length ? `RESULT: hole in the sequence; resume at ${resumeAt}`
    : resumeAt ? `RESULT: ${frontier} segment(s) finished; resume at ${resumeAt}` : 'RESULT: all segments finished');
}
process.exit(exit);
