// text-check: every number, dimension and formula on screen is narrated or allow-listed with a source. Needs system Chrome.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeWork, writeScene, scene, run, chromeSkip } from './helpers.mjs';
import { spokenNumbers, screenNumbers } from '../../tools/scene/spoken.mjs';

let W;
before(() => { if (!chromeSkip) W = makeWork(); });
after(() => { if (W) W.dispose(); });
const check = (name, html) => { writeScene(W.work, name, html); return run('text-check.mjs', [name, '--work', W.work], W.work); };
const fails = (name, html, rule) => { const r = check(name, html); assert.equal(r.code, 1, r.out); assert.match(r.out, new RegExp(`FAIL ${rule}\\b`), r.out); return r; };
const extra = (txt, beat, id = 'area') => ({ html_extra: `<div id="${id}" class="abs t-body" style="left:860px;top:960px">${txt}</div>`, js_extra: `M.enter('#${id}', { at: B.f('${beat}', 20), frames: 12, from: { opacity: 0 } });` });

test('spoken numbers become digits (unit test, no browser)', () => {
  const r = spokenNumbers('It is eleven by eleven pixels, a stride of four, thirty-six thousand eight hundred sixty-four weights, ten point five percent.');
  assert.deepEqual([...r.nums].sort(), ['10.5', '11', '36864', '4']); assert.ok(r.dims.has('11 × 11'));
  assert.deepEqual([...spokenNumbers('Pick one, two, three.').nums].sort(), ['1', '2', '3']);                                    // a comma ends a number: not 6
  const b = spokenNumbers('A stride of four. Eleven by eleven pixels.'); assert.deepEqual([...b.nums].sort(), ['11', '4']); assert.ok(b.dims.has('11 × 11'));   // not 15
  assert.deepEqual(screenNumbers('36,864 weights, 11 × 11').nums.map((n) => n.v), ['36864', '11', '11']);
});
test('spoken hundreds, thousands and articles become digits: one hundred ten, a hundred and ten, a thousand (unit test)', () => {
  const nums = (t) => [...spokenNumbers(t).nums].sort((a, b) => a - b);
  assert.deepEqual(nums('plain networks of twenty to one hundred ten layers, shown only as curves'), ['20', '110']);
  assert.deepEqual(nums('a hundred and ten layers'), ['110']);                         // used to read as 10
  assert.deepEqual(nums('one hundred and ten, one hundred ten, a hundred ten'), ['110']);
  assert.deepEqual(nums('a thousand layers and two hundred forty-one weights'), ['241', '1000']);
  assert.deepEqual(nums('three thousand two hundred five, and eleven hundred'), ['1100', '3205']);
  assert.deepEqual(nums('a hundred thousand images'), ['100000']);
  assert.deepEqual(nums('a nice day, a lot'), []);                                     // the article alone is not a number
  assert.deepEqual(nums('one hundred. Ten layers'), ['10', '100']);                    // a full stop ends the number: not 110
});
test('clean scene passes: 11 × 11 and 4 are narrated', { skip: chromeSkip }, () => { const r = check('clean', scene()); assert.equal(r.code, 0, r.out); assert.match(r.out, /TEXT-CHECK: PASS/); });
test('a wrong number fails (N2: 11 × 12 is not said)', { skip: chromeSkip }, () => { fails('wrong', scene({ kernel_text: '11 × 12 kernel' }), 'N2'); });
test('a wrong stride fails (N1)', { skip: chromeSkip }, () => { fails('stride', scene({ stride_text: 'stride 5' }), 'N1'); });
test('a derived number that is neither narrated nor allow-listed fails (N1)', { skip: chromeSkip }, () => { fails('unlisted', scene(extra('121 pixels under the kernel', 'kernel11')), 'N1'); });
test('an allow-listed derived number with a real source passes', { skip: chromeSkip }, () => {
  const r = check('derived', scene({ ...extra('36,864 weights', 'weights'), allow: '[{ text: "36,864", line: 2, source: "A20", why: "9 x 64 x 64" }]' })); assert.equal(r.code, 0, r.out);
});
test('the same number with two digits swapped fails against the source (N4 and N1)', { skip: chromeSkip }, () => {
  const r = fails('swapped', scene({ ...extra('36,684 weights', 'weights'), allow: '[{ text: "36,684", line: 2, source: "A20", why: "9 x 64 x 64" }]' }), 'N4'); assert.match(r.out, /36684 is not among source A20/);
});
test('an allow-list entry with no source, or a source that does not exist, fails (N4)', { skip: chromeSkip }, () => {
  fails('nosrc', scene({ kernel_text: '3 × 3 kernel', allow: '[{ text: "3 × 3", line: 1 }]' }), 'N4');
  fails('badsrc', scene({ kernel_text: '3 × 3 kernel', allow: '[{ text: "3 × 3", line: 1, source: "Z99", why: "invented" }]' }), 'N4');
});
test('a trace-table source licenses its numbers (T03 holds 3)', { skip: chromeSkip }, () => {
  const r = check('trace', scene({ kernel_text: '3 × 3 kernel', allow: '[{ text: "3 × 3", line: 1, source: "T03", why: "the stack kernel size" }]' })); assert.equal(r.code, 0, r.out);
});
test('a formula that is not allow-listed fails (N3); allow-listed it passes', { skip: chromeSkip }, () => {
  const f = { html_extra: '<span id="eqn" data-eq class="abs eq" style="left:860px;top:960px">y = w x + b</span>', js_extra: "M.enter('#eqn', { at: B.f('weights', 20), frames: 12, from: { opacity: 0 } });" };
  fails('formula', scene(f), 'N3');
  const ok = check('formula2', scene({ ...f, allow: '[{ text: "y = w x + b", line: 2, source: "A20", why: "the unit of the kernel sum" }]' })); assert.equal(ok.code, 0, ok.out);
});
test('numbers inside a data-grid are the picture, not claims', { skip: chromeSkip }, () => {
  const r = check('grid', scene({ html_extra: '<div data-grid id="coords" class="abs t-label" style="left:1500px;top:300px">17 23 42</div>', js_extra: "M.enter('#coords', { at: B.f('kernel11'), frames: 12, from: { opacity: 0 } });" })); assert.equal(r.code, 0, r.out);
});

test('a formula written with the true minus (U+2212) on screen passes against an allow-list entry written with U+2212 or with a hyphen-minus, in either direction; the failure message says how texts are compared', { skip: chromeSkip }, () => {
  const f = (txt) => ({ html_extra: `<span id="eqn" data-eq class="abs eq" style="left:860px;top:960px">${txt}</span>`, js_extra: "M.enter('#eqn', { at: B.f('weights', 20), frames: 12, from: { opacity: 0 } });" });
  const entry = (txt) => `[{ text: ${JSON.stringify(txt)}, line: 2, source: "A20", why: "the unit of the kernel sum" }]`;
  for (const [name, screen, allowed] of [['m-both', 'y = w x \u2212 b', 'y = w x \u2212 b'], ['m-allow-ascii', 'y = w x \u2212 b', 'y = w x - b'], ['m-screen-ascii', 'y = w x - b', 'y = w x \u2212 b']]) {
    const r = check(name, scene({ ...f(screen), allow: entry(allowed) })); assert.equal(r.code, 0, `${name}: ${r.out}`);
  }
  const bad = fails('m-missing', scene(f('y = w x \u2212 b')), 'N3'); assert.match(bad.out, /U\+2212 and the hyphen-minus as the same sign, on the screen text and in allow\[\]\.text alike/);
});
