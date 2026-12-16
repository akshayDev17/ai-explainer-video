#!/usr/bin/env node
// new-scene: creates the scene folder <work>/scenes/<key>/ with
//   index.html         from components/scene.template.html (SEGMENT_KEY replaced by the key; the page <title> is the key)
//   storyboard.md      a table header: line | phrase | what changes on screen | element | beat
//   component-log.md, gate-flags.md, review-notes.md, metrics.md, scene-trace.md   stubs
// Each stub starts with a `new-scene stub` line; scene-status calls a record that still has it REDO, so an unwritten record cannot pass for a finished one.
// Run it FIRST in the scene's work (stage 23a): the storyboard is written in that folder before index.html is edited.
//
//   node new-scene.mjs <key> [--work W] [--force]
//
// <key> must be a segment of <work>/audio/beats-input.json (checked when that file exists).
// REFUSES when the scene folder already holds any file (a second run must never wipe a storyboard): never `rm -rf` a scene folder and start again, edit the files in it.
// --force replaces index.html with the template (the old one is kept as index.html.bak) and adds any record that is MISSING; it never overwrites a record that exists.
// Exit 0 created, 1 refused, 2 bad usage.
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs, workDir, workPaths, SKILL_ROOT, STUB_MARK } from './page-lib.mjs';

const stub = (title, body) => `<!-- ${STUB_MARK}: replace this file with your own content; scene-status treats a file that still has this line as not written -->\n# ${title}\n\n${body}\n`;
const STUBS = {
  'storyboard.md': (key) => stub(`Storyboard ${key}`, 'One row per narration line that explains something (write it BEFORE you edit index.html).\n\n| line | phrase | what changes on screen | element | beat |\n|---|---|---|---|---|'),
  'component-log.md': () => stub('Component log', 'Components reused from the kit, newly written (and any copied from the kit to change), one line each.'),
  'gate-flags.md': () => stub('Gate flags', 'Every flag from any check or gate, REAL or FALSE, with the reason.\n\n| flag | real or false | reason |\n|---|---|---|'),
  'review-notes.md': () => stub('Review notes', 'What the contact sheet showed, each fix and why.'),
  'metrics.md': () => stub('Metrics', 'Wall time to the first passing draft, revisions and their reasons, lines of HTML and JS, components reused versus new, where the guide, the tools or the kit slowed you down.'),
  'scene-trace.md': () => stub('Scene trace', 'Each number and formula on screen with its source line.'),
};

const o = parseArgs(process.argv.slice(2), ['work']);
const key = o._[0];
if (!key || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(key)) { console.error('usage: new-scene.mjs <key> [--work W] [--force]   (key: letters, digits, . _ -)'); process.exit(2); }
const work = workDir(o), P = workPaths(work);
if (existsSync(P.beatsInput)) {
  const keys = JSON.parse(readFileSync(P.beatsInput, 'utf8')).segments.map((s) => s.key);
  if (!keys.includes(key)) { console.error(`error: "${key}" is not a segment of ${P.beatsInput} (has: ${keys.join(', ')})`); process.exit(1); }
}
if (!existsSync(join(work, '_kit/runtime/motion.js'))) console.error(`warn: ${join(work, '_kit')} has no runtime yet (run init-work first): the scene's links will not resolve`);
const dir = join(P.scenes, key), file = join(dir, 'index.html');
const held = existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith('.')) : [];
if (held.length && !o.force) {
  console.error(`error: ${dir} already holds ${held.length} file(s) (${held.slice(0, 6).join(', ')}${held.length > 6 ? ', ...' : ''}). Not touched: never rm -rf a scene folder and start again (the storyboard would be lost); edit the files in it. --force replaces index.html with the template (the old one is kept as index.html.bak) and adds only the records that are missing.`);
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
if (existsSync(file)) copyFileSync(file, join(dir, 'index.html.bak'));
writeFileSync(file, readFileSync(join(SKILL_ROOT, 'components/scene.template.html'), 'utf8').replaceAll('SEGMENT_KEY', key));
const wrote = ['index.html'];
for (const [name, make] of Object.entries(STUBS)) if (!existsSync(join(dir, name))) { writeFileSync(join(dir, name), make(key)); wrote.push(name); }
console.log(`created ${dir}: ${wrote.join(', ')}\nstill to come (written by the tools or at the end): checks-output.txt (run-checks.mjs), review-contact-sheet.png (review-shots.mjs). Write storyboard.md before you edit index.html.`);
