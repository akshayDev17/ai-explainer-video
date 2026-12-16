#!/usr/bin/env node
// review-shots: stills of one scene at several times, for the contact-sheet review (a vision model looks at them next to the narration).
//
//   node review-shots.mjs <scene | key> (--times 1.2,4.5,9 | --onsets) [--work W] [--beats-input f] [--out dir] [--sheet sheet.png | --no-sheet] [--cols 6] [--per-sheet 40]
//
//   --times   the seconds to shoot.
//   --onsets  the onset of every declared beat (line start, or the word's start for a sub-beat) plus 0.5 s (the picture has landed), plus the final hold.
//   --out     where the stills go (default <scene folder>/review/); files are named t<seconds>.png.
//   --sheet   the contact sheet built from the stills (make-sheet.mjs). Default: <scene folder>/review-contact-sheet.png, the file scene-status requires. It is ONE sheet of up to
//             --per-sheet (40) stills in --cols (6) columns; only a scene with more stills than that gets a second sheet, review-contact-sheet-2.png, and so on (look at all of them).
//   --no-sheet  only the stills.
// BEATS_INPUT is injected from <work>/audio/beats-input.json (--beats-input to override), so the scene sees the same word times the checks do.
// Exit 0 done, 2 bad usage.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs, workDir, workPaths, resolveScene, openScene, loadBeatsInput, segmentOf } from './page-lib.mjs';
import { makeSheets } from './make-sheet.mjs';

const o = parseArgs(process.argv.slice(2), ['work', 'beats-input', 'times', 'out', 'sheet', 'cols', 'per-sheet']);
if (!o._[0] || (!o.times && !o.onsets)) { console.error('usage: review-shots.mjs <scene | key> (--times a,b,c | --onsets) [--work W] [--beats-input f] [--out dir] [--sheet sheet.png | --no-sheet] [--cols 6] [--per-sheet 40]'); process.exit(2); }
const work = workDir(o);
const scene = resolveScene(o._[0], work);
const bi = loadBeatsInput(o['beats-input'] || workPaths(work).beatsInput);
const out = o.out || join(dirname(scene), 'review');
mkdirSync(out, { recursive: true });
const S = await openScene(scene, { beats: bi });
const files = [];
try {
  let times;
  if (o.times) times = o.times.split(',').map(Number);
  else {
    const declared = await S.json('window.SCENE_BEATS || null');
    const seg = declared && segmentOf(bi, declared.segment);
    if (!seg) { console.error('error: --onsets needs the scene to declare window.SCENE_BEATS.segment (a segment of beats-input.json)'); process.exit(2); }
    const ts = new Set();
    for (const b of declared.beats) {
      const l = Array.isArray(b.lines) ? b.lines[0] : b.line, line = seg.lines[l]; if (!line) continue;
      const w = 'word' in b && line.words ? line.words[b.word] : null;
      const tw = w ? (w.start ?? (b.est ? w.startEst : null)) : null;                  // an est: true sub-beat is shot at its estimate
      ts.add(+(((tw != null) ? tw : line.start) + 0.5).toFixed(2));
    }
    ts.add(+(seg.windowDur - 0.04).toFixed(2));
    times = [...ts].filter((t) => t >= 0 && t <= seg.windowDur).sort((a, b) => a - b);
  }
  for (const t of times) {
    await S.seek(t);
    const f = join(out, `t${t.toFixed(2).padStart(5, '0')}.png`);
    writeFileSync(f, await S.page.shot({ format: 'png' })); files.push(f);
  }
  console.log(`${files.length} stills in ${out}` + (S.errors.length ? `  (page errors: ${S.errors.join(' | ')})` : ''));
} finally { await S.close(); }
if (!o['no-sheet']) {
  const sheet = typeof o.sheet === 'string' ? o.sheet : join(dirname(scene), 'review-contact-sheet.png');
  try { for (const s of makeSheets(files, sheet, { cols: Number(o.cols || 6), perSheet: Number(o['per-sheet'] || 40), keepName: true })) console.log(`sheet ${s.path} (${s.files.length} stills)`); }
  catch (e) { console.error('error: contact sheet failed: ' + e.message); process.exit(1); }
}
process.exit(0);
