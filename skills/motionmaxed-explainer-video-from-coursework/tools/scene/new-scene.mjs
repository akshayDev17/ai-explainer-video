#!/usr/bin/env node
// new-scene: creates <work>/scenes/<key>/index.html from components/scene.template.html (SEGMENT_KEY replaced by the key).
//
//   node new-scene.mjs <key> [--work W] [--force]
//
// <key> must be a segment of <work>/audio/beats-input.json (checked when that file exists). Refuses to overwrite an existing index.html unless --force.
// Prints the record files a finished scene folder must also hold (the scene-status tool checks them).
// Exit 0 created, 1 refused, 2 bad usage.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs, workDir, workPaths, SKILL_ROOT, REQUIRED_FILES } from './page-lib.mjs';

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
if (existsSync(file) && !o.force) { console.error(`error: ${file} exists (use --force to replace it)`); process.exit(1); }
mkdirSync(dir, { recursive: true });
writeFileSync(file, readFileSync(join(SKILL_ROOT, 'components/scene.template.html'), 'utf8').replaceAll('SEGMENT_KEY', key));
console.log(`created ${file}\nalso write in ${dir}: ${REQUIRED_FILES.filter((f) => f !== 'index.html').join(', ')}`);
