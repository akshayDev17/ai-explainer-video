// Shared by beat-check, layout-check, text-check, shot, review-shots and min-text-scan: open a scene in headless Chrome, inject BEATS_INPUT
// from the audio stage (optionally time-shifted), seek it with window.__seek(t), and read the visible text and boxes.
// The skill root is found from this file's location; the work folder comes from --work (default: the current folder).
import { readFileSync, existsSync, statSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { launchChrome } from './_cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const SKILL_ROOT = resolve(here, '../..');

// The standard places inside a work folder (the layout of one run), each overridable by a flag of the tool.
export const workDir = (o) => resolve(o.work || process.cwd());
export const workPaths = (work) => ({
  beatsInput: join(work, 'audio/beats-input.json'),
  traceTable: join(work, 'script/trace-table.md'),
  numbers: join(work, 'script/numbers.json'),
  look: join(work, 'look/look.json'),
  scenes: join(work, 'scenes'),
});

// The files a finished scene folder holds (scene-status checks them; new-scene lists them).
export const REQUIRED_FILES = ['index.html', 'storyboard.md', 'checks-output.txt', 'component-log.md', 'gate-flags.md', 'review-notes.md', 'scene-trace.md', 'metrics.md', 'review-contact-sheet.png'];

// The first line of every record file new-scene.mjs writes; a record that still has it has not been written (scene-status: REDO).
export const STUB_MARK = 'new-scene stub';

export const loadBeatsInput = (p) => {
  if (!existsSync(p)) { console.error(`error: beats-input.json not found: ${p} (build it in the audio stage, or pass --beats-input / --work)`); process.exit(2); }
  return JSON.parse(readFileSync(p, 'utf8'));
};
// A scene is given as a path to its index.html, a folder holding one, or a segment key (then <work>/scenes/<key>/index.html).
export function resolveScene(arg, work) {
  const tries = [resolve(arg), join(resolve(arg), 'index.html'), join(work, 'scenes', arg, 'index.html')];
  for (const t of tries) if (existsSync(t) && statSync(t).isFile()) return t;
  console.error(`error: scene not found: "${arg}" (tried ${tries.join(', ')})`); process.exit(2);
}
export const shiftBeats = (bi, d) => ({ ...bi, segments: bi.segments.map((s) => ({ ...s, windowDur: +(s.windowDur + d).toFixed(3), lines: s.lines.map((l) => ({ ...l, start: +(l.start + d).toFixed(3), end: +(l.end + d).toFixed(3), ...(l.words ? { words: l.words.map((w) => ({ ...w, start: w.start == null ? null : +(w.start + d).toFixed(3), end: w.end == null ? null : +(w.end + d).toFixed(3), ...(w.startEst == null ? {} : { startEst: +(w.startEst + d).toFixed(3), endEst: +(w.endEst + d).toFixed(3) }) })) } : {}) })) })) });   // words shifted too, estimates with them

export function parseArgs(argv, valueFlags = []) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); if (valueFlags.includes(k)) o[k] = argv[++i]; else o[k] = true; } else o._.push(a);
  }
  return o;
}

// The in-page reader. window.__collect() -> { W, H, texts: [...], boxes: [...] } for the CURRENT seek position.
const COLLECT = String.raw`(() => {
  const W = innerWidth, H = innerHeight, cs = (e) => getComputedStyle(e);
  const sel = (e) => {
    if (e.id) return e.tagName.toLowerCase() + '#' + e.id;
    const cls = (typeof e.className === 'string' ? e.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    const p = e.parentElement; let nth = '';
    if (p) { const same = [...p.children].filter((c) => c.tagName === e.tagName); if (same.length > 1) nth = ':nth-of-type(' + (same.indexOf(e) + 1) + ')'; }
    return (p && p.id ? '#' + p.id + ' > ' : '') + e.tagName.toLowerCase() + (cls ? '.' + cls : '') + nth;
  };
  const hidden = (e) => { for (let n = e; n && n !== document.body; n = n.parentElement) if (cs(n).display === 'none' || cs(n).visibility === 'hidden') return true; return false; };
  const opacity = (e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(cs(n).opacity); return o; };
  const scaleOf = (e) => { let s = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const t = cs(n).transform; if (t && t !== 'none') { try { const m = new DOMMatrix(t); s *= Math.hypot(m.a, m.b) || 1; } catch (x) {} } } return s; };
  const r2 = (v) => Math.round(v * 10) / 10;
  // ---- OCCLUSION TEST (closes a gap found in an early scene draft: labels painted under an image passed every check).
  // For the largest client rect of a text run: the centre and 4 inner points (25 % / 75 %). document.elementFromPoint must give the text's
  // element or a descendant. If not, walk document.elementsFromPoint (paint order, top first) down to the text's element: the first element above it
  // that is neither an ancestor nor a descendant and that paints (img / canvas / video / svg, a background image, or a background colour with alpha)
  // is the occluder. Alpha >= 0.9 (or an image) = covered; 0.05 to 0.9 = veiled (a tinted window over the text). Borders and bare text are ignored; so are an empty or transparent <svg> wrapper, a stroke-only svg line,
  // elements below opacity 0.05 (not entered yet) and anything marked data-strike or data-decor (an intended strike-through)
  // (a dashed ghost's border does not cover what is inside it; text over text is the OVERLAP test). pointer-events:none text cannot be hit-tested: reported as skipped.
  const alphaOf = (c) => { if (!c || c === 'transparent') return 0; let m = /\/\s*([\d.]+%?)\s*\)\s*$/.exec(c); if (m) return m[1].endsWith('%') ? parseFloat(m[1]) / 100 : parseFloat(m[1]); m = /^rgba\(([^)]*)\)$/.exec(c); if (m) { const v = m[1].split(','); return v.length > 3 ? parseFloat(v[3]) : 1; } return 1; };
  // What an element paints OVER something below it. An <svg> root paints nothing by itself (an empty or transparent chart wrapper is hit-testable over its whole box but covers nothing:
  // only its background colour counts); a shape inside it covers only through a FILL (a stroke-only line does not hide text); containers and text elements of an svg paint nothing themselves.
  const paintAlpha = (e) => {
    const tag = e.tagName.toLowerCase(), s = cs(e);
    if (/^(img|canvas|video|picture)$/.test(tag)) return 1;
    if (tag === 'svg') return alphaOf(s.backgroundColor);
    if (e.ownerSVGElement) { if (/^(g|defs|a|symbol|use|switch|text|tspan|clippath|mask|marker)$/.test(tag)) return 0; if (tag === 'image') return 1; return !s.fill || s.fill === 'none' ? 0 : (parseFloat(s.fillOpacity) || 0) * alphaOf(s.fill); }
    if (s.backgroundImage && s.backgroundImage !== 'none') return 1;
    return alphaOf(s.backgroundColor);
  };
  const occlusion = (p, rs) => {
    if (cs(p).pointerEvents === 'none') return { skipped: true, points: 0, covered: 0, veiled: 0, by: null };
    const q = rs.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
    const pts = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([u, v]) => [q.left + q.width * u, q.top + q.height * v]);
    let n = 0, covered = 0, veiled = 0, by = null;
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      n++;
      const top = document.elementFromPoint(x, y); if (top && (top === p || p.contains(top))) continue;
      for (const e of document.elementsFromPoint(x, y)) {
        if (e === p || p.contains(e)) break;                       // reached the text itself: nothing painted above it
        if (e.contains(p)) continue;                               // an ancestor paints below its descendants
        if (e.closest('[data-strike],[data-decor]')) continue;     // an intended strike-through (or a decoration) over a word is not an accident
        const a = paintAlpha(e) * opacity(e); if (a < 0.05) continue;
        if (a >= 0.9) covered++; else veiled++;
        by = by || sel(e); break;
      }
    }
    return { skipped: false, points: n, covered, veiled, by };
  };
  const texts = [], boxes = [];
  const ids = new WeakMap(); let nid = 0; const idOf = (e) => { let v = ids.get(e); if (!v) { v = ++nid; ids.set(e, v); } return v; };
  const ancs = (e) => { const r = []; for (let n = e.parentElement; n; n = n.parentElement) r.push(idOf(n)); return r; };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const p = n.parentElement; if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE)$/.test(p.tagName)) continue;
    const txt = n.textContent.replace(/\s+/g, ' ').trim(); if (!txt) continue;
    if (hidden(p) || opacity(p) < 0.05) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    const rs = [...rg.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5); if (!rs.length) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of rs) { x0 = Math.min(x0, q.left); y0 = Math.min(y0, q.top); x1 = Math.max(x1, q.right); y1 = Math.max(y1, q.bottom); }
    // the text's visible fraction after the clipping of ancestors that hide overflow
    let vx0 = x0, vy0 = y0, vx1 = x1, vy1 = y1, clipper = null; const area = Math.max(1, (x1 - x0) * (y1 - y0));
    for (let a = p; a && a !== document.documentElement; a = a.parentElement) {
      const s = cs(a); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const q = a.getBoundingClientRect(); const nx0 = Math.max(vx0, q.left), ny0 = Math.max(vy0, q.top), nx1 = Math.min(vx1, q.right), ny1 = Math.min(vy1, q.bottom);
      const before = Math.max(0, (vx1 - vx0) * (vy1 - vy0)), after = nx1 <= nx0 || ny1 <= ny0 ? 0 : (nx1 - nx0) * (ny1 - ny0);
      if (after < before - 1 && a.id !== 'main' && a !== document.body) clipper = clipper || sel(a);
      vx0 = nx0; vy0 = ny0; vx1 = nx1; vy1 = ny1;
    }
    const vis = vx1 <= vx0 || vy1 <= vy0 ? 0 : ((vx1 - vx0) * (vy1 - vy0)) / area;
    const fs = parseFloat(cs(p).fontSize) || 16;
    const exempt = !!p.closest('[data-decor]');
    texts.push({ sel: sel(p), text: txt.slice(0, 120), box: [r2(x0), r2(y0), r2(x1), r2(y1)], fs: r2(fs), effFs: r2(fs * scaleOf(p)), opacity: +opacity(p).toFixed(2), visFrac: +vis.toFixed(3), clipper, exempt, inGrid: !!p.closest('[data-grid],[data-ui]'), inEq: !!p.closest('[data-eq]'), occ: occlusion(p, rs), aid: idOf(p), anc: ancs(p) });
  }
  // a rotated [data-box] (a diagonal rule, a tilted slab): its bounding rect is far bigger than its ink, so the rotated rectangle itself is given as "quad" (4 corners) and the checks use that
  const quadOf = (e, r) => {
    if (e.ownerSVGElement || !e.offsetWidth) return null;
    let a = 1, b = 0, c = 0, d = 1;
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const t = cs(n).transform; if (t && t !== 'none') { try { const m = new DOMMatrix(t); [a, b, c, d] = [m.a * a + m.c * b, m.b * a + m.d * b, m.a * c + m.c * d, m.b * c + m.d * d]; } catch (x) {} } }
    if (Math.abs(b) < 0.01 && Math.abs(c) < 0.01) return null;
    const sx = Math.hypot(a, b), sy = Math.hypot(c, d), th = Math.atan2(b, a), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, hw = e.offsetWidth * sx / 2, hh = e.offsetHeight * sy / 2;
    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [r2(cx + x * Math.cos(th) - y * Math.sin(th)), r2(cy + x * Math.sin(th) + y * Math.cos(th))]);
  };
  for (const e of document.body.querySelectorAll('[data-box]')) {
    if (hidden(e) || opacity(e) < 0.05) continue; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const quad = quadOf(e, r);
    boxes.push({ sel: sel(e), box: [r2(r.left), r2(r.top), r2(r.right), r2(r.bottom)], ...(quad ? { quad } : {}), kind: e.getAttribute('data-box') || '', aid: idOf(e), anc: ancs(e) });
  }
  const eqs = [];   // whole [data-eq] strings (a formula split over inline spans is one formula)
  for (const e of document.body.querySelectorAll('[data-eq]')) {
    if (hidden(e) || opacity(e) < 0.05) continue; const r = e.getBoundingClientRect(); const txt = e.textContent.replace(/\s+/g, ' ').trim(); if (!txt || r.width < 1) continue;
    eqs.push({ sel: sel(e), text: txt.slice(0, 160), box: [r2(r.left), r2(r.top), r2(r.right), r2(r.bottom)] });
  }
  // painted: how many visible elements paint something (an image, a background, a border) other than a frame-sized ground. Zero painted and zero texts = an empty frame.
  let painted = 0;
  for (const e of document.body.querySelectorAll('#main *, body > *')) {
    if (/^(SCRIPT|STYLE|LINK|META|TITLE)$/.test(e.tagName) || hidden(e) || opacity(e) < 0.05) continue;
    const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) continue;
    if (r.width * r.height >= 0.9 * W * H) continue;
    const s = cs(e); const bw = parseFloat(s.borderTopWidth) || 0;
    if (/^(IMG|CANVAS|VIDEO|SVG|PICTURE)$/i.test(e.tagName) || (s.backgroundImage && s.backgroundImage !== 'none') || alphaOf(s.backgroundColor) > 0.05 || (bw > 0 && alphaOf(s.borderTopColor) > 0.05)) painted++;
  }
  return { W, H, texts, boxes, eqs, painted };
})()`;

export async function openScene(scenePath, { beats = null, shift = 0, headless = true } = {}) {
  const br = await launchChrome({ args: ['--allow-file-access-from-files'] });
  const page = await br.newPage({ width: 1920, height: 1080, scale: 1 });
  const errors = [];
  page.on('Runtime.exceptionThrown', (p) => errors.push((p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'exception').split('\n')[0]));
  page.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') errors.push('console.error: ' + (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200)); });
  if (beats) {
    const inj = JSON.stringify(shift ? shiftBeats(beats, shift) : beats);
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const INJ = ${inj}; Object.defineProperty(window, 'BEATS_INPUT', { get: () => INJ, set: () => {}, configurable: true }); })();` });
  }
  await page.goto(pathToFileURL(resolve(scenePath)).href, { timeout: 45000 });
  try { await page.eval('window.__ready && window.__ready.then ? window.__ready.then(() => 1) : 1', { timeout: 60000 }); } catch (e) { errors.push('__ready: ' + e.message); }
  const api = {
    page, errors,
    has: (expr) => page.eval(`!!(${expr})`),
    json: async (expr) => JSON.parse(await page.eval(`JSON.stringify(${expr})`)),
    async seek(t) {
      await page.eval(`(async () => { if (typeof window.__seek !== 'function') throw new Error('no window.__seek: the scene must call Motion.film()'); await window.__seek(${t}); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return 1; })()`, { timeout: 40000 });
    },
    async collect() { return JSON.parse(await page.eval(`JSON.stringify(${COLLECT})`, { timeout: 30000 })); },
    async close() { try { await br.close(); } catch {} },
  };
  return api;
}

const r2 = (v) => +v.toFixed(2);
// Times worth looking at, sparse: a little after every line starts (things have landed) and just before it ends.
export function sampleTimes(seg, extra = []) {
  const ts = new Set();
  for (const l of seg.lines) { ts.add(r2(l.start + 0.6)); ts.add(r2(Math.max(l.start + 0.05, l.end - 0.05))); }
  for (const t of extra) ts.add(r2(t));
  return [...ts].filter((t) => t >= 0 && t <= seg.windowDur).sort((a, b) => a - b);
}
// The default for layout-check and text-check: the sparse times plus frame 0, 0.5 s after the onset of EVERY timed word (a picture hung on a word has landed by
// then; the sparse sample misses the pictures that live between line starts), and the final hold (the last frame the segment shows).
export function denseTimes(seg, extra = []) {
  const ts = new Set(sampleTimes(seg, extra));
  ts.add(0);
  for (const l of seg.lines) for (const w of l.words || []) { const t = w.start ?? w.startEst; if (t != null) ts.add(r2(t + 0.5)); }      // an estimated word counts too (a sub-beat may hang on it)
  ts.add(r2(seg.windowDur - 0.04));
  return [...ts].filter((t) => t >= 0 && t <= seg.windowDur).sort((a, b) => a - b);
}
export const segmentOf = (bi, key) => bi.segments.find((s) => s.key === key);
