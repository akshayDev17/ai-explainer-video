// The kit components (Annot, PixelGrid, Kernel, kit.css) and the runtime's M.cascade, built in a real page. Needs system Chrome.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeWork, writeScene, scene, run, chromeSkip } from './helpers.mjs';
import { openScene } from '../../tools/scene/page-lib.mjs';

let W, BI;
before(() => { if (!chromeSkip) { W = makeWork(); BI = JSON.parse(readFileSync(join(W.work, 'audio/beats-input.json'), 'utf8')); } });
after(() => { if (W) W.dispose(); });
const COMP = ['annot', 'pixel-grid', 'kernel', 'chip'].map((c) => `<script src="../../_kit/components/${c}.js"></script>`).join('');
// a scene page with the components loaded; `build` runs in the page, `read` is evaluated afterwards and returned as JSON
async function inPage(name, build, read) {
  const f = writeScene(W.work, name, scene({ html_extra: COMP, js_extra: build }));
  const S = await openScene(f, { beats: BI });
  try { await S.seek(8); return { out: await S.json(read), errors: S.errors }; } finally { await S.close(); }
}

test('Annot.arrow points right, left, down and up (and h, v), the tip at the far end, both ends with heads: 2', { skip: chromeSkip }, async () => {
  const build = `const m = document.getElementById('main');
    for (const [id, dir, heads] of [['a-r', 'right', 1], ['a-l', 'left', 1], ['a-d', 'down', 1], ['a-u', 'up', 1], ['a-h', 'h', 1], ['a-v', 'v', 1], ['a-lb', 'left', 2], ['a-ub', 'up', 2]]) Annot.arrow(m, { id, x: 100, y: 100, len: 200, dir, heads });`;
  const { out, errors } = await inPage('annot', build, `(() => { const o = {}; for (const el of document.querySelectorAll('[id^="a-"]')) o[el.id] = [...el.children].slice(1).map((d) => { const css = d.style.cssText, side = /border-(left|right|top|bottom): 16px solid var\\(--ink-soft\\)/.exec(css)[1]; const pos = [...css.matchAll(/(?:^|[ ;])(left|right|top|bottom): 0px/g)].map((m) => m[1]).join('+'); return pos + ' ' + side; }); return o; })()`);
  assert.deepEqual(errors, []);
  // the coloured border side of the head triangle and where the head sits: a right tip = border-left at right:0 (top:0); a left tip = border-right at left:0; down = border-top at bottom:0; up = border-bottom at top:0
  assert.deepEqual(out['a-r'], ['right+top left']); assert.deepEqual(out['a-h'], ['right+top left']);
  assert.deepEqual(out['a-l'], ['left+top right']);
  assert.deepEqual(out['a-d'], ['bottom+left top']); assert.deepEqual(out['a-v'], ['bottom+left top']);
  assert.deepEqual(out['a-u'], ['top+left bottom']);
  assert.equal(out['a-lb'].length, 2); assert.equal(out['a-ub'].length, 2);
  const bad = await inPage('annot2', "try { Annot.arrow(document.getElementById('main'), { id: 'x', x: 0, y: 0, len: 50, dir: 'diagonal' }); window.__t = 'no throw'; } catch (e) { window.__t = e.message; }", 'window.__t');
  assert.match(bad.out, /dir must be right, left, down or up/);
});

test('PixelGrid: data-grid by default, none with numbers: false (so the lint does not refuse the exemption, X1); Kernel: the weights layer wears data-grid only when it prints weights', { skip: chromeSkip }, async () => {
  const build = `const m = document.getElementById('main');
    PixelGrid.build(m, { id: 'g-num', left: 100, top: 600, cols: 3, rows: 3, cell: 40, level: () => 1 });
    PixelGrid.build(m, { id: 'g-plain', left: 300, top: 600, cols: 3, rows: 3, cell: 40, level: () => 2, numbers: false });
    Kernel.build(m, { id: 'k-w', left: 600, top: 600, n: 3, cell: 40, weights: [[1, 0, -1], [2, 0, -2], [1, 0, -1]] });
    Kernel.build(m, { id: 'k-e', left: 800, top: 600, n: 3, cell: 40, weights: null });`;
  const { out } = await inPage('pg', build, `({ num: document.getElementById('g-num').hasAttribute('data-grid'), plain: document.getElementById('g-plain').hasAttribute('data-grid'), kw: document.getElementById('k-w-w').hasAttribute('data-grid'), ke: document.getElementById('k-e-w').hasAttribute('data-grid') })`);
  assert.deepEqual(out, { num: true, plain: false, kw: true, ke: false });
  // end to end: a small grid with no printed numbers fails lint X1 with the default, passes with numbers: false
  const lintScene = (opt) => scene({ html_extra: COMP, js_extra: `PixelGrid.build(document.getElementById('main'), { id: 'g', left: 100, top: 700, cols: 3, rows: 3, cell: 40, level: () => 1${opt} });` });
  writeScene(W.work, 'x1-default', lintScene('')); writeScene(W.work, 'x1-plain', lintScene(', numbers: false'));
  const a = run('lint.mjs', [join(W.work, 'scenes/x1-default/index.html'), '--times', '3,8,14'], W.work); assert.equal(a.code, 1, a.out); assert.match(a.out, /X1 .*FAIL/);
  const b = run('lint.mjs', [join(W.work, 'scenes/x1-plain/index.html'), '--times', '3,8,14'], W.work); assert.equal(b.code, 0, b.out);
});

test('kit.css styles the kernel weight cells (.w): centred, positioned, at least 28 px', { skip: chromeSkip }, async () => {
  const build = "Kernel.build(document.getElementById('main'), { id: 'kw', left: 600, top: 500, n: 3, cell: 64, weights: [[1, 0, -1], [2, 0, -2], [1, 0, -1]] });";
  const { out } = await inPage('kw', build, `(() => { const w = document.querySelector('#kw .w'); const cs = getComputedStyle(w); const r = w.getBoundingClientRect(); return { pos: cs.position, disp: cs.display, jc: cs.justifyContent, fs: parseFloat(cs.fontSize), w: r.width, text: w.textContent }; })()`);
  assert.equal(out.pos, 'absolute'); assert.equal(out.disp, 'flex'); assert.equal(out.jc, 'center'); assert.ok(out.fs >= 28); assert.equal(out.w, 64);
  assert.equal(readFileSync(join(W.work, '_kit/components/kit.css'), 'utf8').includes('.w '), true);
});

test('M.cascade throws on a selector that matches nothing (a bare id without its #), and works with a real one', { skip: chromeSkip }, async () => {
  const mk = (sel) => `try { M.cascade([${sel}], { at: 20, gaps: 2, fn: (el, f) => M.enter(el, { at: f, frames: 6, from: { opacity: 0 } }) }); window.__t = 'ok'; } catch (e) { window.__t = e.message; }`;
  assert.equal((await inPage('casc-ok', mk("'#stride', '#weights'"), 'window.__t')).out, 'ok');
  const bare = (await inPage('casc-bare', mk("'stride'"), 'window.__t')).out;
  assert.match(bare, /no element for selector "stride"/); assert.match(bare, /did you mean "#stride"/);
  assert.match((await inPage('casc-half', mk("'#stride', 'nothing'"), 'window.__t')).out, /no element for selector "nothing"/);
});
