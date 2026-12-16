// layout-check: a clean fixture passes; overlap, off-frame, clipped, too-small and occluded text fail; the dense default catches what the sparse sample misses.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeWork, writeScene, scene, run, chromeSkip } from './helpers.mjs';

let W;
before(() => { if (!chromeSkip) W = makeWork(); });
after(() => { if (W) W.dispose(); });
const check = (name, html, extra = []) => { writeScene(W.work, name, html); return run('layout-check.mjs', [name, '--work', W.work, ...extra], W.work); };
const fails = (name, html, kind, extra) => { const r = check(name, html, extra); assert.equal(r.code, 1, r.out); assert.match(r.out, new RegExp(`FAIL ${kind}\\b`), r.out); return r; };
const appear = (id, beat, frames = 12) => `M.enter('#${id}', { at: B.f('${beat}'), frames: ${frames}, from: { opacity: 0 } });`;

test('clean scene passes at the dense default times', { skip: chromeSkip }, () => {
  const r = check('clean', scene()); assert.equal(r.code, 0, r.out); assert.match(r.out, /LAYOUT-CHECK: PASS/);
  const n = Number(/(\d+) sample times/.exec(r.out)[1]); assert.ok(n > 40, `dense sampling should give far more than 12 times, got ${n}`);
});
test('two text boxes that overlap fail (OVERLAP)', { skip: chromeSkip }, () => {
  fails('overlap', scene({ html_extra: '<div id="clash" class="abs t-body" style="left:900px;top:430px">stride 4 pixels per step</div>', js_extra: appear('clash', 'kernel11') }), 'OVERLAP');
});
test('boxes that only graze each other are not an overlap', { skip: chromeSkip }, () => {
  // 2 px of horizontal penetration: a glyph side bearing, not a collision
  const r = check('graze', scene({ html_extra: '<div id="a2" class="abs t-body" style="left:1400px;top:1000px">abc</div><div id="b2" class="abs t-body" style="left:1463px;top:1000px">def</div>', js_extra: appear('a2', 'kernel11') + appear('b2', 'kernel11') }));
  assert.equal(r.code, 0, r.out);
});
test('text running off the frame fails (OFFFRAME)', { skip: chromeSkip }, () => {
  fails('offframe', scene({ html_extra: '<div id="runoff" class="abs t-body" style="left:1560px;top:960px">this label does not fit on the frame</div>', js_extra: appear('runoff', 'choice') }), 'OFFFRAME');
});
test('text under 28 px fails (TOOSMALL), including a scaled-down group', { skip: chromeSkip }, () => {
  fails('small', scene({ html_extra: '<div id="tiny" class="abs" style="left:860px;top:960px;font-size:20px;line-height:26px;color:var(--ink-soft)">pixels per jump</div>', js_extra: appear('tiny', 'jump') }), 'TOOSMALL');
  fails('scaled', scene({ html_extra: '<div id="grp" style="position:absolute;left:1300px;top:300px;transform:scale(0.6);transform-origin:0 0"><div class="abs t-body">forty px at 0.6 is 24</div></div>', js_extra: appear('grp', 'jump') }), 'TOOSMALL');
});
test('text clipped by its container fails (CLIPPED)', { skip: chromeSkip }, () => {
  fails('clipped', scene({ html_extra: '<div id="box" style="position:absolute;left:860px;top:960px;width:200px;height:40px;overflow:hidden"><div id="long" class="abs t-body" style="left:0;top:0">weights are learned numbers</div></div>', js_extra: appear('box', 'weights') }), 'CLIPPED');
});
const OCC = "const ph = document.createElement('div'); ph.id = 'photo'; ph.style.cssText = 'position:absolute;left:1360px;top:500px;width:360px;height:120px;background:var(--px-1)'; document.getElementById('main').appendChild(ph);\nM.enter('#photo', { at: B.f('weights'), frames: 10, ease: 'softLand', from: { opacity: 0 } });\nM.enter('#lab', { at: B.f('weights'), frames: 12, ease: 'softLand', from: { opacity: 0 } });";
test('a script-built panel painting over static text fails (OCCLUDED); z-index on the label fixes it', { skip: chromeSkip }, () => {
  fails('occluded', scene({ html_extra: '<div id="lab" class="abs t-body" style="left:1400px;top:540px">weights</div>', js_extra: OCC }), 'OCCLUDED');
  const ok = check('occfixed', scene({ html_extra: '<div id="lab" class="abs t-body" style="left:1400px;top:540px;z-index:5">weights</div>', js_extra: OCC })); assert.equal(ok.code, 0, ok.out);
});
test('a translucent plate over text is a warning, not a failure (VEILED)', { skip: chromeSkip }, () => {
  const r = check('veiled', scene({ html_extra: '<div id="lab" class="abs t-body" style="left:1400px;top:540px">weights</div>',
    js_extra: "const v = document.createElement('div'); v.id = 'veil'; v.style.cssText = 'position:absolute;left:1380px;top:520px;width:300px;height:100px;background:color-mix(in srgb, var(--accent-tint) 50%, transparent)'; document.getElementById('main').appendChild(v);\n" + appear('veil', 'weights') + appear('lab', 'weights') }));
  assert.equal(r.code, 0, r.out); assert.match(r.out, /WARN VEILED/);
});
test('an empty opening is a warning (EMPTY)', { skip: chromeSkip }, () => {
  const late = ['title', 'k11', 'stride', 'weights', 'jump', 'question', 'choice', 'grid', 'kernel'].map((id) => appear(id, 'kernel11')).join('\n');
  const r = check('empty', scene({ js: late })); assert.equal(r.code, 0, r.out); assert.match(r.out, /WARN EMPTY/);
});
test('the frame 0 rule: a first element that enters at the line start leaves frames 0 to 3 empty (WARN EMPTY); static markup, or a fade-up within 3 frames, passes', { skip: chromeSkip }, () => {
  const late = ['title', 'k11', 'stride', 'weights', 'jump', 'question', 'choice', 'grid', 'kernel'].map((id) => appear(id, 'kernel11')).join('\n');
  const first = '<div id="first" class="abs t-statement" style="left:100px;top:100px">the hook</div>';
  const blank = check('f3-blank', scene({ js: late + '\n' + appear('first', 'title'), html_extra: first }));       // enters at 0.6 s: blank until then
  assert.equal(blank.code, 0, blank.out); assert.match(blank.out, /WARN EMPTY.*frame 3 \(0\.1 s\)/);
  const stat = check('f3-static', scene({ js: late, html_extra: first }));                                           // static markup: on screen at frame 0
  assert.equal(stat.code, 0, stat.out); assert.doesNotMatch(stat.out, /EMPTY/);
  const fade = check('f3-fade', scene({ js: late + "\nM.enter('#first', { at: 0, frames: 3, from: { opacity: 0 } });", html_extra: first }));   // fades up within 3 frames
  assert.equal(fade.code, 0, fade.out); assert.doesNotMatch(fade.out, /EMPTY/);
});
test('a fault that lives only between line starts is found by the dense default, not by --sparse', { skip: chromeSkip }, () => {
  // a clashing label visible from the onset of word 5 of line 1 (7.27 s) for about 0.8 s: the sparse samples (5.6 s, 9.95 s, ...) miss it
  const html = scene({ html_extra: '<div id="clash" class="abs t-body" style="left:900px;top:430px">stride 4 pixels per step</div>',
    js_extra: "M.enter('#clash', { at: B.f('mid'), frames: 4, from: { opacity: 0 } });\nM.exit('#clash', { at: B.f('mid', 24), frames: 4, to: { opacity: 0 } });",
    beats: [['title', 0], ['kernel11', 1], ['mid', 1], ['weights', 2], ['jump', 3], ['question', 4], ['choice', 5]],
    declared: "{ segment: 'fx-01', beats: [{ id: 'title', line: 0 }, { id: 'kernel11', line: 1 }, { id: 'mid', line: 1, word: 5 }, { id: 'weights', line: 2 }, { id: 'jump', line: 3 }, { id: 'question', line: 4 }, { id: 'choice', line: 5 }], allow: [] }" });
  assert.equal(check('between', html, ['--sparse']).code, 0, 'the sparse sample should miss it');
  fails('between', html, 'OVERLAP');
});
test('a fault that appears only in the final hold is found by the default', { skip: chromeSkip }, () => {
  const html = scene({ html_extra: '<div id="clash" class="abs t-body" style="left:900px;top:430px">stride 4 pixels per step</div>', js_extra: "M.enter('#clash', { at: Math.round(B.t('choice') * 30) + 105, frames: 4, from: { opacity: 0 } });", });
  assert.equal(check('finalhold', html, ['--sparse']).code, 0, 'the sparse sample should miss it (it appears at 23.3 s; the last line ends at 23.0 s)');
  fails('finalhold', html, 'OVERLAP');
});
test('--times replaces the sample list', { skip: chromeSkip }, () => {
  const r = check('times', scene(), ['--times', '3,6']); assert.equal(r.code, 0, r.out); assert.match(r.out, /2 sample times/);
});

// ---- what is measured: ink, not bounding boxes; paint, not hit areas; held, not mid-entrance
const WORD = '<div id="w2" class="abs t-body" style="left:860px;top:950px">weights are learned</div>';
const BAR = (attr) => `<div id="bar" ${attr} style="position:absolute;left:860px;top:966px;width:420px;height:10px;background:var(--ink)"></div>`;
const showBoth = appear('w2', 'weights') + appear('bar', 'weights');
test('an intended strike-through (data-strike) over a word is not OCCLUDED; the same bar without it is', { skip: chromeSkip }, () => {
  fails('strike-no', scene({ html_extra: WORD + BAR(''), js_extra: showBoth }), 'OCCLUDED');
  const ok = check('strike-yes', scene({ html_extra: WORD + BAR('data-strike'), js_extra: showBoth })); assert.equal(ok.code, 0, ok.out);
  const decor = check('strike-decor', scene({ html_extra: WORD + BAR('data-decor'), js_extra: showBoth })); assert.equal(decor.code, 0, decor.out);
});
test('an empty or transparent svg wrapper over text, a stroke-only svg line and an element at opacity 0 do not occlude; a filled svg shape does', { skip: chromeSkip }, () => {
  const svg = (inner) => `<svg id="wrap" style="position:absolute;left:840px;top:930px;width:520px;height:100px">${inner}</svg>`;
  const ok1 = check('svg-empty', scene({ html_extra: WORD + svg(''), js_extra: appear('w2', 'weights') })); assert.equal(ok1.code, 0, ok1.out);
  const ok2 = check('svg-stroke', scene({ html_extra: WORD + svg('<line x1="0" y1="40" x2="500" y2="40" style="stroke:var(--ink);stroke-width:4"/>'), js_extra: appear('w2', 'weights') })); assert.equal(ok2.code, 0, ok2.out);
  const ok3 = check('ghost', scene({ html_extra: WORD + '<div id="ghost" style="opacity:0;position:absolute;left:840px;top:930px;width:520px;height:100px;background:var(--ground-2)"></div>', js_extra: appear('w2', 'weights') })); assert.equal(ok3.code, 0, ok3.out);
  fails('svg-fill', scene({ html_extra: WORD + svg('<rect x="0" y="0" width="520" height="120" style="fill:var(--px-3)"/>'), js_extra: appear('w2', 'weights') }), 'OCCLUDED');
});
test('a rotated data-box is measured by its rotated rectangle: no OVERLAP with text in the empty corner of its bounding box, an OVERLAP with text it crosses', { skip: chromeSkip }, () => {
  const diag = '<div id="diag" data-box="rule" style="position:absolute;left:1300px;top:300px;width:700px;height:20px;transform:rotate(45deg);transform-origin:0 0;background:var(--ink)"></div>';
  const corner = '<div id="far" class="abs t-body" style="left:1560px;top:330px">stride 4 pixels</div>';           // inside the diagonal's bounding box, 250 px from the line
  const cross = '<div id="on" class="abs t-body" style="left:1380px;top:420px">stride 4 pixels per step</div>';      // the line passes through it
  const ok = check('rot-clear', scene({ html_extra: diag + corner, js_extra: appear('diag', 'weights') + appear('far', 'weights') })); assert.equal(ok.code, 0, ok.out);
  const bad = fails('rot-cross', scene({ html_extra: diag + cross, js_extra: appear('diag', 'weights') + appear('on', 'weights') }), 'OVERLAP'); assert.match(bad.out, /ROTATED/);
});
test('a label sliding in is not flagged while it moves, only where it settles', { skip: chromeSkip }, () => {
  const slide = (left) => scene({ html_extra: `<div id="slide" class="abs t-body" style="left:${left}px;top:420px">stride 4 pixels per step</div>`, js_extra: "M.enter('#slide', { at: B.f('kernel11'), frames: 90, ease: 'linear', from: { x: -700, opacity: 1 } });" });
  const ok = check('slide-clear', slide(1400)); assert.equal(ok.code, 0, ok.out); assert.match(ok.out, /finding\(s\) skipped: an element was still moving/);      // crosses the 11 x 11 label on its way in
  fails('slide-settles-on', slide(900), 'OVERLAP');                                                                                                            // ends on top of it: held, so it fails
});
