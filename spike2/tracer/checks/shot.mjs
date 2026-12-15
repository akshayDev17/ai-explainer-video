#!/usr/bin/env node
// PROTOTYPE - throwaway. A still of a scene at time t (BEATS_INPUT injected from the audio stage): node shot.mjs <scene/index.html> <t seconds> <out.png>
import { writeFileSync } from 'node:fs';
import { openScene, loadBeatsInput } from './page-lib.mjs';
const [scene, t, out] = process.argv.slice(2);
if (!scene || t === undefined || !out) { console.error('usage: shot.mjs <scene/index.html> <t> <out.png>'); process.exit(2); }
const S = await openScene(scene, { beats: loadBeatsInput() });
try { await S.seek(Number(t)); writeFileSync(out, await S.page.shot({ format: 'png' })); console.log('wrote ' + out + (S.errors.length ? '  (page errors: ' + S.errors.join(' | ') + ')' : '')); }
finally { await S.close(); }
process.exit(0);
