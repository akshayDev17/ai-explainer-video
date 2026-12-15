// PROTOTYPE - throwaway (stage 9b): write the film's render config (the D35 pin + the consented speed options).
import { writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { modePin } from '/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt/skills/explainer-video-from-coursework/tools/chromium.mjs';
const pin = modePin('gpu');
const ver = execFileSync(pin.chrome, ['--version'], { encoding: 'utf8' }).trim();
const webgl = JSON.parse('[' + readFileSync('/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/ledger/renders.jsonl', 'utf8').trim().split('\n').join(',') + ']').find((r) => r.mode === 'gpu').webgl;
const cfg = {
  note: 'PROTOTYPE - throwaway. The film render config (D35 pin + speed options). Every segment render reads it (render.mjs --film-config); tools/mode-pin-check.mjs fails the film when any segment differs.',
  film: 'm08s3-slice', pinned_at: new Date().toISOString(),
  mode: 'gpu', chrome: pin.chrome, chrome_version: ver, webgl, flags: pin.flags,
  host: 'skills/explainer-video-from-coursework/src/scene-html.html', width: 1920, height: 1080, fps: 30,
  segments: (() => { const w = [['m08s3-01', 0, 40.09], ['m08s3-02', 40.09, 75.51], ['m08s3-03', 75.51, 112.13]]; let prev = 0; return Object.fromEntries(w.map(([k, t0, t1]) => { const end = Math.round(t1 * 30); const n = end - prev; prev = end; return [k, { t0, t1, frames: n }]; })); })(),
  options: { format: 'png', jpeg_quality: null, dedup: false, parallel: true },
  consent: {
    gpu: 'yes - user 2026-12-15: "u can use the gpu for rendering, like when did i ever stop u?" (D35, D22)',
    parallel_segments_separate_ports: 'yes - D22, agreed earlier',
    png_transport: 'default, lossless: no consent needed',
    jpeg_transport: 'NOT consented (lossy); measured on a side test only',
    frame_skipping_on_page_state: 'NOT consented; measured on a side test only',
  },
};
writeFileSync('/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/render/film-render-config.json', JSON.stringify(cfg, null, 1) + '\n');
console.log(ver, webgl);
