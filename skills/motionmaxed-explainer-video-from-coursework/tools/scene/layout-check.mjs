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
//   EMPTY     (warning) the frame is empty (no visible text, no data-box, nothing painted) at 0.1 s (frame 3) or at the first sample inside line 0. The rule it enforces, the same as gates.py G2:
//             the first visible element is present at frame 0 as static markup, or fades up within 3 frames; an element that enters at the start of line 0 (0.6 s) leaves 18 blank frames
// data-box elements may overlap each other (a kernel window sits on the pixel cells on purpose).
// WHAT IS MEASURED: text by the ink of its glyph run (client rects of the text node, transforms applied); a ROTATED data-box by its rotated rectangle, not its bounding rect (a diagonal rule does not
//   "overlap" the text in the corner of its bounding box). A finding counts only when HELD: the elements it names have not moved (3 px, size, opacity) between the sample and 0.1 s later, so a label
//   sliding or scaling in is not flagged mid-entrance; its settled state is checked at the later sample times. An occluder is what PAINTS: an empty or transparent <svg> wrapper, a stroke-only
//   svg line, an element below opacity 0.05 (not entered yet) and anything marked data-strike (an intended strike-through) or data-decor do not occlude. clip-path is not modelled: a clipped
//   occluder is judged by its hit area, which the browser already clips.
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
// A rotated [data-box] has a `quad` (its 4 corners): use the rotated rectangle, not its far bigger bounding rect. Area of (convex polygon cut by an axis-aligned rect), Sutherland-Hodgman.
const polyArea = (p) => Math.abs(p.reduce((s, [x, y], i) => s + (x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y), 0)) / 2;
function clipToRect(poly, [x0, y0, x1, y1]) {
  const edges = [[(q) => q[0] >= x0, (p, q) => [x0, p[1] + (q[1] - p[1]) * (x0 - p[0]) / (q[0] - p[0])]], [(q) => q[0] <= x1, (p, q) => [x1, p[1] + (q[1] - p[1]) * (x1 - p[0]) / (q[0] - p[0])]],
    [(q) => q[1] >= y0, (p, q) => [p[0] + (q[0] - p[0]) * (y0 - p[1]) / (q[1] - p[1]), y0]], [(q) => q[1] <= y1, (p, q) => [p[0] + (q[0] - p[0]) * (y1 - p[1]) / (q[1] - p[1]), y1]]];
  let out = poly;
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    inp.forEach((cur, i) => { const prev = inp[(i + inp.length - 1) % inp.length]; if (inside(cur)) { if (!inside(prev)) out.push(cut(prev, cur)); out.push(cur); } else if (inside(prev)) out.push(cut(prev, cur)); });
    if (!out.length) break;
  }
  return out;
}
const boxInter = (textBox, b) => { if (!b.quad) return inter(textBox, b.box); const ov = polyArea(clipToRect(b.quad, textBox)); return ov >= MIN_PEN * MIN_PEN ? ov : 0; };
const boxArea = (b) => (b.quad ? polyArea(b.quad) : areaOf(b.box));

// Every finding of one sample: [{ kind, key, msg, sev, els: [elements involved] }]. Checked again a moment later (see HELD below).
function findingsOf(texts, boxes) {
  const out = [], add = (kind, key, msg, sev, els) => out.push({ kind, key, msg, sev: sev || 'FAIL', els });
  for (const x of texts) {
    const sizeBase = `${x.sel} "${x.text.slice(0, 40)}" ${fmt(x.box)}`;
    if (x.box[0] < -1 || x.box[1] < -1 || x.box[2] > FRAME.w + 1 || x.box[3] > FRAME.h + 1)
      add('OFFFRAME', x.sel + x.text, `${sizeBase} runs off the frame (${[x.box[0] < 0 ? `${Math.round(-x.box[0])} px left` : '', x.box[1] < 0 ? `${Math.round(-x.box[1])} px above` : '', x.box[2] > FRAME.w ? `${Math.round(x.box[2] - FRAME.w)} px right` : '', x.box[3] > FRAME.h ? `${Math.round(x.box[3] - FRAME.h)} px below` : ''].filter(Boolean).join(', ')})`, 'FAIL', [x]);
    else if (x.box[0] < 24 || x.box[1] < 24 || x.box[2] > FRAME.w - 24 || x.box[3] > FRAME.h - 24)
      add('EDGE', x.sel + x.text, `${sizeBase} sits within 24 px of the frame edge`, 'WARN', [x]);
    if (x.occ && x.occ.covered) add('OCCLUDED', x.sel + x.text, `${sizeBase} is painted over by ${x.occ.by} at ${x.occ.covered} of ${x.occ.points} test points (centre and 4 inner points): the text is not the topmost element there. An intended strike-through: mark the line data-strike`, 'FAIL', [x]);
    else if (x.occ && x.occ.veiled) add('VEILED', x.sel + x.text, `${sizeBase} sits under a translucent ${x.occ.by} at ${x.occ.veiled} of ${x.occ.points} test points`, 'WARN', [x]);
    if (x.visFrac < 0.98 && x.clipper) add('CLIPPED', x.sel + x.text, `${sizeBase} is clipped by ${x.clipper} (${Math.round((1 - x.visFrac) * 100)} % of the text is cut off)`, 'FAIL', [x]);
    if (!x.exempt && x.effFs < MIN - 0.01) add('TOOSMALL', x.sel + x.text, `${sizeBase} is ${x.effFs} px (computed ${x.fs} px x transform scale); narration-bearing text must be >= ${MIN} px at 1920 x 1080`, 'FAIL', [x]);
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j]; if (a.aid === b.aid || related(a, b)) continue;
    const ov = inter(a.box, b.box); if (ov < 4) continue;
    const frac = ov / Math.min(areaOf(a.box), areaOf(b.box)); if (frac < 0.03) continue;
    add('OVERLAP', a.sel + a.text + '|' + b.sel + b.text, `text boxes overlap by ${Math.round(ov)} px2 (${Math.round(frac * 100)} % of the smaller): ${a.sel} "${a.text.slice(0, 30)}" ${fmt(a.box)}  x  ${b.sel} "${b.text.slice(0, 30)}" ${fmt(b.box)}`, 'FAIL', [a, b]);
  }
  for (const x of texts) for (const b of boxes) {
    if (related(x, b)) continue; const ov = boxInter(x.box, b); if (ov < 4) continue;
    const frac = ov / areaOf(x.box); if (frac >= 0.97 && boxArea(b) > areaOf(x.box)) continue;   // text lying fully inside a bigger box is a label on it
    if (frac < 0.03) continue;
    add('OVERLAP', x.sel + x.text + '|' + b.sel, `text ${x.sel} "${x.text.slice(0, 30)}" ${fmt(x.box)} overlaps data-box ${b.sel} ${b.quad ? 'ROTATED ' : ''}${fmt(b.box)} by ${Math.round(ov)} px2 without being inside it`, 'FAIL', [x, b]);
  }
  return out;
}
// HELD: a finding counts only when the elements it names have stopped moving. Text sliding or scaling in during its entrance is where it is for a few frames only (0.5 s after a word
// starts is often mid-transform for a picture hung a few frames after it): the finding is kept when every element it names has the same box (within 3 px), size and opacity (within 0.05)
// 0.1 s later (0.1 s earlier at the end of the window). The settled state is sampled at the later times of the default list.
const HELD_DT = 0.1;
const same = (p, q) => p && q && p.sel === q.sel && p.box.every((v, i) => Math.abs(v - q.box[i]) <= 3) && Math.abs((p.effFs ?? 0) - (q.effFs ?? 0)) <= 0.5 && Math.abs((p.opacity ?? 1) - (q.opacity ?? 1)) <= 0.05;
const held = (f, texts2, boxes2) => f.els.every((e) => same(e, (e.text !== undefined ? texts2.find((x) => x.sel === e.sel && x.text === e.text) : boxes2.find((x) => x.sel === e.sel))));

const S = await openScene(scene, { beats: bi });
let code = 0;
try {
  if (!(await S.has('typeof window.__seek === "function"'))) { console.error(`error: ${scene} has no window.__seek (Motion.film() not called). Page errors: ${S.errors.join(' | ') || 'none'}`); process.exit(2); }
  const key = o.segment || await S.json('window.SCENE_BEATS && window.SCENE_BEATS.segment');
  const seg = key ? segmentOf(bi, key) : null;
  if (!seg && !o.times) { console.error('error: the scene declares no window.SCENE_BEATS.segment and no --times given'); process.exit(2); }
  const times = o.times ? o.times.split(',').map(Number) : (o.sparse ? sampleTimes(seg) : denseTimes(seg));
  const found = new Map();   // key -> finding (times merged)
  let moving = 0;            // findings skipped because an element they name was still moving (an entrance in progress)
  const add = (kind, t, key, msg, sev = 'FAIL') => { const f = found.get(kind + key) || { kind, sev, key, msg, times: [] }; f.times.push(t); found.set(kind + key, f); };
  if (seg && !o.times) {                       // frame 3 (0.1 s): the latest a first element may fade up (gates.py G2 fails a flat run of more than 3 frames at frame 0)
    await S.seek(0.1);
    const c0 = await S.collect();
    if (!c0.texts.length && !c0.boxes.length && !c0.painted)
      add('EMPTY', 0.1, 'frame3', 'nothing is on screen at frame 3 (0.1 s): no text, no data-box, nothing painted. The first visible element must be static markup (on screen at frame 0) or fade up within 3 frames; an enter at the start of line 0 (' + seg.lines[0].start.toFixed(2) + ' s) leaves a blank opening that gates.py G2 fails after the render', 'WARN');
  }
  for (const t of times) {
    await S.seek(t);
    const { texts, boxes, painted } = await S.collect();
    if (seg && seg.lines.length && t > seg.lines[0].start && t < seg.lines[0].end && !texts.length && !boxes.length && !painted && !found.has('EMPTYopening'))
      add('EMPTY', t, 'opening', `nothing is on screen at t=${t} s, inside narration line 0 ("${seg.lines[0].text.slice(0, 40)}..."): no text, no data-box, nothing painted. An opening with nothing to look at while the narration speaks`, 'WARN');
    const cand = findingsOf(texts, boxes);
    if (!cand.length) continue;
    const t2 = seg && t + HELD_DT > seg.windowDur ? t - HELD_DT : t + HELD_DT;
    await S.seek(t2);
    const later = await S.collect();
    for (const f of cand) {
      if (held(f, later.texts, later.boxes)) add(f.kind, t, f.key, f.msg, f.sev);
      else moving++;
    }
  }
  const list = [...found.values()];
  const fails = list.filter((f) => f.sev === 'FAIL');
  if (o.json) console.log(JSON.stringify({ scene, times, findings: list }, null, 1));
  else {
    console.log(`layout-check ${scene}  segment ${key || '-'}  ${times.length} sample times (${times.slice(0, 6).join(', ')}${times.length > 6 ? ', ...' : ''})  min text ${MIN} px${moving ? `  (${moving} finding(s) skipped: an element was still moving 0.1 s later)` : ''}`);
    if (S.errors.length) console.log('  page errors: ' + S.errors.join(' | '));
    for (const f of list) console.log(`  ${f.sev} ${f.kind.padEnd(8)} t=${f.times.slice(0, 5).join(',')}${f.times.length > 5 ? ',... (' + f.times.length + ' samples)' : ''}s  ${f.msg}`);
    console.log(fails.length ? `LAYOUT-CHECK: FAIL (${fails.length} finding(s))` : `LAYOUT-CHECK: PASS${list.length ? ` (${list.length} warning(s))` : ''}`);
  }
  code = fails.length ? 1 : 0;
} catch (e) { console.error('error: ' + e.message); code = 2; }
finally { await S.close(); }
process.exit(code);
