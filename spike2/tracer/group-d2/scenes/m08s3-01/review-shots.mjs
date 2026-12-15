// PROTOTYPE - throwaway (spike/tracer-1). Review stills of one scene: node review-shots.mjs <scene/index.html> <outdir> <label=t> ...
// One browser session, window.__seek(t) per still (same call the renderer will make). Names: <outdir>/<label>.png
import { writeFileSync, mkdirSync } from 'node:fs';
import { openScene, loadBeatsInput } from '../../../wt/spike2/tracer/checks/page-lib.mjs';
const [scene, outdir, ...specs] = process.argv.slice(2);
mkdirSync(outdir, { recursive: true });
const S = await openScene(scene, { beats: loadBeatsInput() });
try {
  for (const s of specs) { const [label, t] = s.split('='); await S.seek(Number(t)); writeFileSync(`${outdir}/${label}.png`, await S.page.shot({ format: 'png' })); console.log(label, t); }
  if (S.errors.length) console.log('page errors:', S.errors.join(' | '));
} finally { await S.close(); }
process.exit(0);
