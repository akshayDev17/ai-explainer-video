#!/usr/bin/env node
// A still of a scene at time t, with BEATS_INPUT injected from the audio stage.
//
//   node shot.mjs <scene | key> <t seconds> <out.png> [--work W] [--beats-input f]
//
// Look at the still with the narration line it belongs to next to it. Exit 0 written, 2 bad usage.
import { writeFileSync } from 'node:fs';
import { parseArgs, workDir, workPaths, resolveScene, openScene, loadBeatsInput } from './page-lib.mjs';
const o = parseArgs(process.argv.slice(2), ['work', 'beats-input']);
const [sc, t, out] = o._;
if (!sc || t === undefined || !out) { console.error('usage: shot.mjs <scene | key> <t> <out.png> [--work W] [--beats-input f]'); process.exit(2); }
const work = workDir(o);
const S = await openScene(resolveScene(sc, work), { beats: loadBeatsInput(o['beats-input'] || workPaths(work).beatsInput) });
try { await S.seek(Number(t)); writeFileSync(out, await S.page.shot({ format: 'png' })); console.log('wrote ' + out + (S.errors.length ? '  (page errors: ' + S.errors.join(' | ') + ')' : '')); }
finally { await S.close(); }
process.exit(0);
