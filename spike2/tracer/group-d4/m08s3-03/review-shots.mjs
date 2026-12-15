// PROTOTYPE - throwaway (spike/tracer-1). Review stills of segment m08s3-03 from its declared beats (uses the 7b word times).
//   node review-shots.mjs <scene/index.html> <outdir> [--pre 0.4]
// a00..a05 = each line's onset + 0.5 s, a06 = the final hold; d00.. = every sub-beat ("word N of line i") onset + pre (default 0.4 s, 'what has landed by then').
// One browser session, window.__seek(t) per still (the call the renderer will make). Sheets: make-sheet.sh (ffmpeg tile, no drawtext).
import { writeFileSync, mkdirSync } from 'node:fs';
import { openScene, loadBeatsInput, segmentOf } from '../../../wt/spike2/tracer/checks/page-lib.mjs';
const [scene, outdir, ...rest] = process.argv.slice(2);
const pre = rest[0] === '--pre' ? Number(rest[1]) : 0.4;
mkdirSync(outdir, { recursive: true });
const bi = loadBeatsInput(); const S = await openScene(scene, { beats: bi });
try {
  const decl = await S.json('window.SCENE_BEATS'); const seg = segmentOf(bi, decl.segment);
  const shots = seg.lines.map((l, i) => [`a${String(i).padStart(2, '0')}`, l.start + 0.5]);
  shots.push([`a${String(seg.lines.length).padStart(2, '0')}`, seg.windowDur - 0.05]);
  decl.beats.filter((b) => 'word' in b).forEach((b, i) => shots.push([`d${String(i).padStart(2, '0')}`, seg.lines[b.line].words[b.word].start + pre]));
  for (const [label, t] of shots) { await S.seek(+t.toFixed(3)); writeFileSync(`${outdir}/${label}.png`, await S.page.shot({ format: 'png' })); console.log(label, t.toFixed(2)); }
  if (S.errors.length) console.log('page errors:', S.errors.join(' | '));
} finally { await S.close(); }
process.exit(0);
