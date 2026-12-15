#!/usr/bin/env node
// min-text-scan: the smallest EFFECTIVE font size on screen over the whole scene, sampled every --step seconds (default 0.5).
// Effective size = computed font size x the scale of every transform above the text. A label drawn at 40 px inside a group scaled to 0.6 is 24 px to the viewer.
// The layout check tests the same thing at its sample times; this scan is the dense pass to run before a render, and it prints every distinct text that falls under the floor.
//
//   node min-text-scan.mjs <scene | key> [--work W] [--beats-input f] [--step 0.5] [--min-px 28] [--json]
//
// Text under an ancestor marked [data-decor] is reported separately (a deliberate tiny annotation, judged by the user), not counted as a failure.
// Only text that is visible (opacity >= 0.5 after all ancestors) and inside the frame is counted. Exit 0 none under the floor, 1 some, 2 bad usage.
import { parseArgs, workDir, workPaths, resolveScene, openScene, loadBeatsInput, segmentOf } from './page-lib.mjs';

const o = parseArgs(process.argv.slice(2), ['work', 'beats-input', 'step', 'min-px']);
if (!o._[0]) { console.error('usage: min-text-scan.mjs <scene | key> [--work W] [--beats-input f] [--step 0.5] [--min-px 28] [--json]'); process.exit(2); }
const work = workDir(o);
const scene = resolveScene(o._[0], work);
const bi = loadBeatsInput(o['beats-input'] || workPaths(work).beatsInput);
const STEP = Number(o.step || 0.5), MIN = Number(o['min-px'] || 28);
const S = await openScene(scene, { beats: bi });
let key = null, dur = 0, min = Infinity, minAt = '';
const under = new Map(), decor = new Map();
try {
  key = await S.json('window.SCENE_BEATS && window.SCENE_BEATS.segment');
  const seg = key && segmentOf(bi, key);
  if (!seg) { console.error('error: the scene declares no window.SCENE_BEATS.segment of beats-input.json'); process.exit(2); }
  dur = seg.windowDur;
  for (let t = 0; t <= dur + 1e-6; t += STEP) {
    const tt = +Math.min(t, dur).toFixed(3);
    await S.seek(tt);
    const { texts } = await S.collect();
    for (const x of texts) {
      if (x.opacity < 0.5 || x.box[2] < 0 || x.box[0] > 1920 || x.box[3] < 0 || x.box[1] > 1080) continue;
      if (x.exempt) { if (x.effFs < MIN - 0.01 && !decor.has(x.text)) decor.set(x.text, { text: x.text, firstAt: tt, eff: x.effFs }); continue; }
      if (x.effFs < min) { min = x.effFs; minAt = `${tt}s "${x.text.slice(0, 30)}"`; }
      if (x.effFs < MIN - 0.01 && !under.has(x.text)) under.set(x.text, { text: x.text, firstAt: tt, eff: x.effFs });
    }
  }
} finally { await S.close(); }
const res = { key, step: STEP, minPx: MIN, min: min === Infinity ? null : min, minAt, under: [...under.values()], decorUnder: [...decor.values()] };
if (o.json) console.log(JSON.stringify(res, null, 1));
else {
  console.log(`min-text-scan ${key}  every ${STEP} s over ${dur} s  smallest effective text ${res.min ?? 'none'} px ${minAt ? '(' + minAt + ')' : ''}  floor ${MIN} px`);
  for (const u of res.under) console.log(`  UNDER  ${u.eff} px at ${u.firstAt}s: "${u.text.slice(0, 50)}"`);
  for (const u of res.decorUnder) console.log(`  decor  ${u.eff} px at ${u.firstAt}s: "${u.text.slice(0, 50)}" (data-decor: for the user to judge)`);
  console.log(res.under.length ? `MIN-TEXT-SCAN: FAIL (${res.under.length} text(s) under ${MIN} px)` : 'MIN-TEXT-SCAN: PASS');
}
process.exit(res.under.length ? 1 : 0);
