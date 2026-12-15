// PROTOTYPE - throwaway. Dumps the numbers the page shows (weights, image shades, output cells, ruler) to JSON for the independent Python check.
import { openScene, loadBeatsInput } from '../../../wt/spike2/tracer/checks/page-lib.mjs';
const S = await openScene(process.argv[2], { beats: loadBeatsInput() });
try {
  const v = await S.json(`({
    weights: [...document.querySelectorAll('#kernel-w > div')].map(r => [...r.children].map(w => w.textContent)),
    shades: [...document.querySelectorAll('#img .cell')].map(c => [+c.dataset.r, +c.dataset.c, c.style.background]),
    outputs: [...document.querySelectorAll('#out .cell')].map(c => c.textContent),
    ruler: [...document.querySelectorAll('#ruler .cell')].map(c => c.textContent)
  })`);
  console.log(JSON.stringify(v));
} finally { await S.close(); }
process.exit(0);
