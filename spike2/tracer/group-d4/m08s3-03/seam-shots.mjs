// PROTOTYPE - throwaway. Seam sheet frames: last frame of segment 2, first frame and a later frame of segment 3. node seam-shots.mjs <outdir>
import { writeFileSync, mkdirSync } from 'node:fs';
import { openScene, loadBeatsInput } from '../../../wt/spike2/tracer/checks/page-lib.mjs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const bi = loadBeatsInput();
for (const [name, scene, ts] of [['s2', '../m08s3-02/index.html', [bi.segments[1].windowDur - 0.04]], ['s3', 'index.html', [0, 0.35, 0.75]]]) {
  const S = await openScene(new URL(scene, import.meta.url).pathname, { beats: bi });
  try { for (const [i, t] of ts.entries()) { await S.seek(+t.toFixed(3)); writeFileSync(`${out}/${name}-${i}.png`, await S.page.shot({ format: 'png' })); console.log(name, i, t.toFixed(2)); } } finally { await S.close(); }
}
process.exit(0);
