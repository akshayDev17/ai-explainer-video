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
