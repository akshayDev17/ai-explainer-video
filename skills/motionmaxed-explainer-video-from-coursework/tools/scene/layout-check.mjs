#!/usr/bin/env node
// Layout check: boxes of text and data-box elements at the times that matter, per scene.
//
//   node layout-check.mjs <scene | key> [--work W] [--beats-input f] [--min-px 28] [--times 1.2,4.5] [--sparse] [--json]
//
// Opens the scene, injects BEATS_INPUT, and at every sample time calls window.__seek(t), then compares the boxes of every visible element that carries text or data-box.
// Sample times (default): frame 0; 0.6 s after each narration line starts and 0.05 s before it ends; 0.5 s after the onset of EVERY timed word (when beats-input has
// word times); and the final hold (the last frame of the segment). --sparse keeps only the line samples; --times replaces the list. The default is dense because a
// picture hung on a word lands between line starts and a sparse sample misses it.
//   OVERLAP   two text boxes overlap (neither contains the other's element), or a text box and a data-box overlap without one containing the other;
//             boxes that only graze each other (under 4 px of penetration) are not an overlap
//   OFFFRAME  text extends past the 1920 x 1080 frame
//   CLIPPED   text is cut by an ancestor with overflow hidden / scroll / auto (less than 98 % of it is visible)
//   TOOSMALL  effective font size (computed size x the transform scale) under --min-px (28 at 1920 x 1080) for text not under [data-decor]
//   OCCLUDED  another element paints over the text: elementFromPoint at the text's centre and 4 inner points is not the text element or a descendant;
//             an occluder with background alpha >= 0.9 or an image = FAIL, a tinted veil (alpha 0.05 to 0.9) = WARN (VEILED); pointer-events:none text is skipped
//   EDGE      (warning) text within 24 px of a frame edge
//   EMPTY     (warning) at the first sample inside line 0 the frame has no visible text and nothing painted (an empty opening while the narration speaks)
// data-box elements may overlap each other (a kernel window sits on the pixel cells on purpose).
// Exit 0 clean, 1 any OVERLAP / OFFFRAME / CLIPPED / TOOSMALL / OCCLUDED, 2 bad usage or the page failed to load.
import { parseArgs, workDir, workPaths, resolveScene, openScene, loadBeatsInput, sampleTimes, denseTimes, segmentOf } from './page-lib.mjs';

const o = parseArgs(process.argv.slice(2), ['work', 'beats-input', 'min-px', 'times', 'segment']);
if (!o._[0]) { console.error('usage: layout-check.mjs <scene | key> [--work W] [--beats-input f] [--min-px 28] [--times a,b] [--sparse] [--json]'); process.exit(2); }
const work = workDir(o);
const scene = resolveScene(o._[0], work);
const bi = loadBeatsInput(o['beats-input'] || workPaths(work).beatsInput);
const MIN = Number(o['min-px'] || 28), FRAME = { w: 1920, h: 1080 };

// Overlap area of two boxes; 0 when they only graze each other: a penetration under MIN_PEN px on either side is a glyph side bearing (a big digit scaled up beside its unit), not a collision.
const MIN_PEN = 4;
const inter = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w >= MIN_PEN && h >= MIN_PEN ? w * h : 0; };
const areaOf = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
const fmt = (b) => '[' + b.map((v) => Math.round(v)).join(',') + ']';
const related = (a, b) => a.aid === b.aid || a.anc.includes(b.aid) || b.anc.includes(a.aid);   // one contains the other's element

const S = await openScene(scene, { beats: bi });
let code = 0;
try {
  if (!(await S.has('typeof window.__seek === "function"'))) { console.error(`error: ${scene} has no window.__seek (Motion.film() not called). Page errors: ${S.errors.join(' | ') || 'none'}`); process.exit(2); }
  const key = o.segment || await S.json('window.SCENE_BEATS && window.SCENE_BEATS.segment');
  const seg = key ? segmentOf(bi, key) : null;
  if (!seg && !o.times) { console.error('error: the scene declares no window.SCENE_BEATS.segment and no --times given'); process.exit(2); }
  const times = o.times ? o.times.split(',').map(Number) : (o.sparse ? sampleTimes(seg) : denseTimes(seg));
  const found = new Map();   // key -> finding (times merged)
  const add = (kind, t, key, msg, sev = 'FAIL') => { const f = found.get(kind + key) || { kind, sev, key, msg, times: [] }; f.times.push(t); found.set(kind + key, f); };
  for (const t of times) {
    await S.seek(t);
    const { texts, boxes, painted } = await S.collect();
    if (seg && seg.lines.length && t > seg.lines[0].start && t < seg.lines[0].end && !texts.length && !boxes.length && !painted && !found.has('EMPTYopening'))
      add('EMPTY', t, 'opening', `nothing is on screen at t=${t} s, inside narration line 0 ("${seg.lines[0].text.slice(0, 40)}..."): no text, no data-box, nothing painted. An opening with nothing to look at while the narration speaks`, 'WARN');
    for (const x of texts) {
      const sizeBase = `${x.sel} "${x.text.slice(0, 40)}" ${fmt(x.box)}`;
      if (x.box[0] < -1 || x.box[1] < -1 || x.box[2] > FRAME.w + 1 || x.box[3] > FRAME.h + 1)
        add('OFFFRAME', t, x.sel + x.text, `${sizeBase} runs off the frame (${[x.box[0] < 0 ? `${Math.round(-x.box[0])} px left` : '', x.box[1] < 0 ? `${Math.round(-x.box[1])} px above` : '', x.box[2] > FRAME.w ? `${Math.round(x.box[2] - FRAME.w)} px right` : '', x.box[3] > FRAME.h ? `${Math.round(x.box[3] - FRAME.h)} px below` : ''].filter(Boolean).join(', ')})`);
      else if (x.box[0] < 24 || x.box[1] < 24 || x.box[2] > FRAME.w - 24 || x.box[3] > FRAME.h - 24)
        add('EDGE', t, x.sel + x.text, `${sizeBase} sits within 24 px of the frame edge`, 'WARN');
      if (x.occ && x.occ.covered) add('OCCLUDED', t, x.sel + x.text, `${sizeBase} is painted over by ${x.occ.by} at ${x.occ.covered} of ${x.occ.points} test points (centre and 4 inner points): the text is not the topmost element there`);
      else if (x.occ && x.occ.veiled) add('VEILED', t, x.sel + x.text, `${sizeBase} sits under a translucent ${x.occ.by} at ${x.occ.veiled} of ${x.occ.points} test points`, 'WARN');
      if (x.visFrac < 0.98 && x.clipper) add('CLIPPED', t, x.sel + x.text, `${sizeBase} is clipped by ${x.clipper} (${Math.round((1 - x.visFrac) * 100)} % of the text is cut off)`);
      if (!x.exempt && x.effFs < MIN - 0.01) add('TOOSMALL', t, x.sel + x.text, `${sizeBase} is ${x.effFs} px (computed ${x.fs} px x transform scale); narration-bearing text must be >= ${MIN} px at 1920 x 1080`);
    }
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j]; if (a.aid === b.aid || related(a, b)) continue;
      const ov = inter(a.box, b.box); if (ov < 4) continue;
      const frac = ov / Math.min(areaOf(a.box), areaOf(b.box)); if (frac < 0.03) continue;
      add('OVERLAP', t, a.sel + a.text + '|' + b.sel + b.text, `text boxes overlap by ${Math.round(ov)} px2 (${Math.round(frac * 100)} % of the smaller): ${a.sel} "${a.text.slice(0, 30)}" ${fmt(a.box)}  x  ${b.sel} "${b.text.slice(0, 30)}" ${fmt(b.box)}`);
    }
    for (const x of texts) for (const b of boxes) {
      if (related(x, b)) continue; const ov = inter(x.box, b.box); if (ov < 4) continue;
      const frac = ov / areaOf(x.box); if (frac >= 0.97 && areaOf(b.box) > areaOf(x.box)) continue;   // text lying fully inside a bigger box is a label on it
      if (frac < 0.03) continue;
      add('OVERLAP', t, x.sel + x.text + '|' + b.sel, `text ${x.sel} "${x.text.slice(0, 30)}" ${fmt(x.box)} overlaps data-box ${b.sel} ${fmt(b.box)} by ${Math.round(ov)} px2 without being inside it`);
    }
  }
  const list = [...found.values()];
  const fails = list.filter((f) => f.sev === 'FAIL');
  if (o.json) console.log(JSON.stringify({ scene, times, findings: list }, null, 1));
  else {
    console.log(`layout-check ${scene}  segment ${key || '-'}  ${times.length} sample times (${times.slice(0, 6).join(', ')}${times.length > 6 ? ', ...' : ''})  min text ${MIN} px`);
    if (S.errors.length) console.log('  page errors: ' + S.errors.join(' | '));
    for (const f of list) console.log(`  ${f.sev} ${f.kind.padEnd(8)} t=${f.times.slice(0, 5).join(',')}${f.times.length > 5 ? ',... (' + f.times.length + ' samples)' : ''}s  ${f.msg}`);
    console.log(fails.length ? `LAYOUT-CHECK: FAIL (${fails.length} finding(s))` : `LAYOUT-CHECK: PASS${list.length ? ` (${list.length} warning(s))` : ''}`);
  }
  code = fails.length ? 1 : 0;
} catch (e) { console.error('error: ' + e.message); code = 2; }
finally { await S.close(); }
process.exit(code);
