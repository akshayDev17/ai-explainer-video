// Shared by the scene tool tests: a temporary work folder in the standard layout (a copy of the skill's runtime and components in _kit/, a small look, a beats-input.json,
// a trace table and numbers) and a generator of small fixture scenes. Nothing here touches the repository: every test builds its folder under the system temp folder.
import { cpSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromePath } from '../../tools/scene/_cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const SKILL = resolve(here, '../..');
export const TOOLS = join(SKILL, 'tools/scene');
export const hasChrome = () => !!chromePath();
export const hasFfmpeg = () => spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
export const chromeSkip = hasChrome() ? false : 'system Chrome not found (set CHROME_PATH): test skipped';
export const ffmpegSkip = hasFfmpeg() ? false : 'ffmpeg / ffprobe not found: test skipped';

// A fast tool run: node <tool> args, cwd = the work folder. Returns { code, out }.
export function run(tool, args, cwd) {
  const r = spawnSync('node', [join(TOOLS, tool), ...args], { cwd, encoding: 'utf8', timeout: 180000 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

export const LOOK = {
  name: 'fixture look', theme: 'light',
  format: { width: 1920, height: 1080, fps: 30, unit_px: 40 },
  tokens: { '--ground': '#F6F3EC', '--ground-2': '#ECE7DA', '--paper-line': '#DCD6C6', '--ink': '#1B2330', '--ink-soft': '#445064', '--ink-faint': '#8A93A0',
    '--px-0': '#FBFAF6', '--px-1': '#D9D8D2', '--px-2': '#A3A5A8', '--px-3': '#5F6670', '--px-4': '#262D38', '--accent': '#B3500A', '--accent-tint': '#F4DEC6', '--accent-ink': '#7A3606',
    '--ch-r': '#C4413D', '--ch-g': '#3E8E57', '--ch-b': '#3B6BC4', '--font': '"Inter", system-ui, sans-serif' },
  type: { scale_px: { label: 28, body: 40, statement: 64, number: 88 }, weights: { label: 500, body: 450, statement: 500, number: 500 }, min_px: 28 },
};

const LINES = [
  { text: 'The kernel is a small grid of learned numbers.', start: 0.6, end: 4.6, n: 9 },
  { text: 'It is eleven by eleven pixels, with a stride of four.', start: 5.0, end: 10.0, n: 11, untimed: [7] },
  { text: 'Each weight is learned from data.', start: 10.4, end: 13.4, n: 6 },
  { text: 'So the kernel jumps four pixels.', start: 13.8, end: 17.0, n: 6 },
  { text: 'Now the question.', start: 17.4, end: 19.4, n: 3 },
  { text: 'Large kernels, or stacks of small ones?', start: 19.8, end: 23.0, n: 7 },
];
// beats-input.json for segment "fx-01": 6 lines, every word timed except word 7 of line 1 (the aligner could not time it; it carries an estimate, startEst, like make_beats_input.py writes).
export function beatsInput() {
  const lines = LINES.map((l, i) => {
    const step = (l.end - l.start) / l.n, ws = l.text.replace(/[.,?]/g, '').split(' ');
    return { line: i, text: l.text, start: l.start, end: l.end, words: ws.map((w, k) => { const un = (l.untimed || []).includes(k), s0 = +(l.start + k * step).toFixed(2), e0 = +(l.start + (k + 1) * step).toFixed(2);
      return { n: k, w, start: un ? null : s0, end: un ? null : e0, ...(un ? { startEst: s0, endEst: e0, est: 'gap' } : {}) }; }) };
  });
  return { note: 'fixture', lead: 0.6, segments: [{ key: 'fx-01', windowDur: 24, lines }] };
}
export const TRACE = `# Trace table (fixture)\n\n| id | source lines | kind | numbers | quote | spoken in |\n|---|---|---|---|---|---|\n| T03 | 5-5 | claim | 3 | \`a stack of 3 by 3 kernels\` | p1 |\n`;
export const NUMBERS = { A18: [8, 64, 512], A20: [36864, 9, 64] };

// A temporary work folder in the standard layout. Returns { work, dispose }.
export function makeWork(extra = {}) {
  const work = mkdtempSync(join(tmpdir(), 'scene-test-'));
  for (const d of ['_kit/look', 'audio', 'script', 'look', 'scenes']) mkdirSync(join(work, d), { recursive: true });
  cpSync(join(SKILL, 'runtime'), join(work, '_kit/runtime'), { recursive: true, filter: (s) => !/hero3d|examples|references/.test(s) });
  cpSync(join(SKILL, 'components'), join(work, '_kit/components'), { recursive: true });
  writeFileSync(join(work, 'look/look.json'), JSON.stringify(extra.look || LOOK, null, 1));
  const bi = JSON.stringify(extra.beatsInput || beatsInput(), null, 1);
  writeFileSync(join(work, 'audio/beats-input.json'), bi);
  writeFileSync(join(work, 'audio/beats.js'), `window.BEATS_INPUT = ${bi};\n`);
  writeFileSync(join(work, 'script/trace-table.md'), TRACE);
  writeFileSync(join(work, 'script/numbers.json'), JSON.stringify(NUMBERS));
  const g = run('look-gen.mjs', ['--work', work], work);
  if (g.code !== 0) throw new Error('look-gen failed in the fixture: ' + g.out);
  return { work, dispose: () => rmSync(work, { recursive: true, force: true }) };
}

const HEAD = (title, extraHead = '') => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="../../_kit/runtime/fonts.css"><link rel="stylesheet" href="../../_kit/look/look.css"><link rel="stylesheet" href="../../_kit/components/kit.css">
<style>.abs{position:absolute;white-space:pre}${extraHead}</style></head><body><div id="main">
`;
const TAIL = (declared, js) => `</div>
<script src="../../_kit/runtime/vendor/gsap.min.js"></script><script src="../../_kit/runtime/motion.js"></script>
<script src="../../audio/beats.js"></script><script src="../../_kit/runtime/beats.js"></script>
<script>
window.SCENE_BEATS = ${declared};
const B = Beats.use(window.SCENE_BEATS, 30);
const M = Motion.film({ fps: 30, duration: B.duration, width: 1920, height: 1080, clock: 'smooth' });
${js}
window.__ready = Motion.loaded().then(() => { if (/selftest/.test(location.search)) Motion.selfTest(M, { samples: 16 }); });
</script></body></html>`;

const enter = (sel, at, d = 12, from = '{ y: 30, opacity: 0 }') => `M.enter('${sel}', { at: ${at}, frames: ${d}, ease: 'softLand', from: ${from} });`;
export const DEFAULT_BEATS = [['title', 0], ['kernel11', 1], ['weights', 2], ['jump', 3], ['question', 4], ['choice', 5]];

// A small clean scene for segment fx-01 (labels only, no narration printed: it passes density-check, D55). Options replace or add one thing so each fault differs from the clean scene by a single named change.
//   kernel_text, stride_text: the printed strings; html_extra / js_extra: appended markup and script; declared: the whole SCENE_BEATS source; beats: [[id, line], ...];
//   js: replaces the whole script body; allow: allow-list source; head: extra CSS; title; drop: beat ids to remove (with their script lines); segment.
export function scene(o = {}) {
  const cells = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) cells.push(`<div class="cell" style="left:${120 + c * 40}px;top:${300 + r * 40}px;width:40px;height:40px;background:var(--px-${(r * 3 + c * 5) % 5})"></div>`);
  const body = `<div id="title" class="abs t-statement" style="left:860px;top:140px">The kernel</div>
<div id="grid" data-grid style="position:absolute;left:0;top:0;width:1920px;height:1080px">${cells.join('')}</div>
<div id="kernel" class="kernel" data-box="kernel" style="left:120px;top:300px;width:120px;height:120px"></div>
<div id="k11" class="abs t-body accent" style="left:860px;top:420px">${o.kernel_text || '11 × 11 kernel'}</div>
<div id="stride" class="abs t-body" style="left:860px;top:490px">${o.stride_text || 'stride 4'}</div>
<div id="weights" class="abs t-body" style="left:860px;top:590px">learned weights</div>
<div id="jump" class="abs t-body" style="left:860px;top:660px">jump</div>
<div id="question" class="abs t-statement" style="left:860px;top:760px">question</div>
<div id="choice" class="abs t-body" style="left:860px;top:860px">large or small?</div>
${o.html_extra || ''}`;
  const drop = o.drop || [];   // beat ids to remove together with every script line that asks for them
  const beats = (o.beats || DEFAULT_BEATS).filter(([id]) => !drop.includes(id));
  const declared = o.declared || `{ segment: ${JSON.stringify(o.segment || 'fx-01')}, beats: [${beats.map(([id, line]) => `{ id: ${JSON.stringify(id)}, line: ${line} }`).join(', ')}], allow: ${o.allow || '[]'} }`;
  const js = o.js || [
    enter('#title', "B.f('title')"), enter('#grid', "B.f('kernel11')", 10, '{ opacity: 0 }'),
    enter('#kernel', "B.f('kernel11', 8)", 12, '{ scale: 1.2, opacity: 0 }'), enter('#k11', "B.f('kernel11', 6)"), enter('#stride', "B.f('kernel11', 16)"),
    enter('#weights', "B.f('weights')"), "M.kf('#kernel', 'x', [[B.f('jump'), 0], [B.f('jump', 14), 160, 'softLand']]);", enter('#jump', "B.f('jump')"),
    enter('#question', "B.f('question')"), enter('#choice', "B.f('choice')"),
  ].filter((l) => !drop.some((id) => l.includes(`B.f('${id}'`))).join('\n') + '\n' + (o.js_extra || '');
  return HEAD(o.title || 'fixture', o.head) + body + '\n' + TAIL(declared, js);
}
export const writeScene = (work, key, html) => { const d = join(work, 'scenes', key); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'index.html'), html); return join(d, 'index.html'); };
