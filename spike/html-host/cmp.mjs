// PROTOTYPE - throwaway. Compare two dirs of still_*.png with ffmpeg: pixel-identical count, PSNR, mean abs diff (0-255, all channels).
import { readdirSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { join } from 'node:path';
const [a, b] = process.argv.slice(2); let ident = 0; const rows = [];
const files = readdirSync(a).filter(f => /^still_.*\.png$/.test(f)).sort();
for (const f of files) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', join(a, f), '-i', join(b, f), '-lavfi', '[0][1]psnr', '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /average:(\S+)/.exec(r.stderr); const psnr = m ? m[1] : 'ERR';
  if (psnr === 'inf') { ident++; continue; }
  const r2 = spawnSync('ffmpeg', ['-hide_banner', '-i', join(a, f), '-i', join(b, f), '-lavfi', '[0][1]blend=all_mode=difference,format=rgb24,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-'], { encoding: 'utf8' });
  const y = /YAVG=(\S+)/.exec(r2.stderr + r2.stdout);
  rows.push({ f, psnr: Number(psnr), mad_y: y ? (Number(y[1]) - 16) * 255 / 219 : NaN });
}
console.log(`${ident}/${files.length} pixel-identical`);
if (rows.length) { const p = rows.map(r => r.psnr), d = rows.map(r => r.mad_y);
  console.log(`differing ${rows.length}: PSNR dB min/mean/max ${Math.min(...p).toFixed(2)}/${(p.reduce((s, x) => s + x) / p.length).toFixed(2)}/${Math.max(...p).toFixed(2)}; meanAbsDiff(luma-ish) min/mean/max ${Math.min(...d).toFixed(4)}/${(d.reduce((s, x) => s + x) / d.length).toFixed(4)}/${Math.max(...d).toFixed(4)}`);
  console.log(rows.slice(0, 5).map(r => `${r.f} psnr=${r.psnr} mad=${r.mad_y}`).join('\n')); }
