// density-check (D55): pictures, not text. Unit tests of the word count, the runs and the narration echo; browser tests on the fixture scene. Needs system Chrome for the latter.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeWork, writeScene, scene, run, chromeSkip } from './helpers.mjs';
import { words, normWords, echoOf, toRuns, LIMITS } from '../../tools/scene/density-check.mjs';

test('a word has two or more letters and is not a hex value; digits and symbols are not words (unit)', () => {
  assert.deepEqual(words('11 × 11 kernel'), ['kernel']);
  assert.deepEqual(words('0A CE 0x32 frame-end AMQP'), ['frame-end', 'AMQP']);
  assert.deepEqual(words('basic.publish email_tasks'), ['basic.publish', 'email_tasks']);
});
test('a line of word spans is one run; separate labels far apart are separate runs (unit)', () => {
  const span = (t, x, y = 500, w = 90) => ({ text: t, box: [x, y, x + w, y + 48], h: 48, header: false });
  const sentence = ['the', 'broker', 'copies', 'the', 'order', 'into', 'three', 'queues'].map((t, i) => span(t, 200 + i * 100));
  const r = toRuns(sentence); assert.equal(r.length, 1); assert.equal(r[0].words, 8);
  const apart = toRuns([span('publisher', 100, 200), span('broker', 900, 200), span('consumer', 1600, 200)]); assert.equal(apart.length, 3);
});
test('the echo is the longest run of 5 or more consecutive narration words, whole words only (unit)', () => {
  const narr = normWords('The kernel is a small grid of learned numbers.');
  assert.deepEqual(echoOf('a small grid of learned numbers', narr), ['a', 'small', 'grid', 'of', 'learned', 'numbers']);
  assert.deepEqual(echoOf('small grid of learned', narr), []);                    // 4 words: under the limit
  assert.deepEqual(echoOf('the kernel is a smallish grid', narr), []);           // "smallish" is not "small"
  assert.equal(LIMITS.echo, 5);
});

let W;
before(() => { if (!chromeSkip) W = makeWork(); });
after(() => { if (W) W.dispose(); });
const check = (name, html) => { writeScene(W.work, name, html); return run('density-check.mjs', [name, '--work', W.work], W.work); };
const fails = (name, html, rule) => { const r = check(name, html); assert.equal(r.code, 1, r.out); assert.match(r.out, new RegExp(`FAIL ${rule}\\b`), r.out); return r; };
const extra = (html, beat = 'weights') => ({ html_extra: html, js_extra: `M.enter('#xx', { at: B.f('${beat}', 20), frames: 12, from: { opacity: 0 } });` });

test('the fixture scene (labels only) passes', { skip: chromeSkip }, () => { const r = check('clean', scene()); assert.equal(r.code, 0, r.out); assert.match(r.out, /DENSITY-CHECK: PASS/); });
test('a sentence in one element fails D1', { skip: chromeSkip }, () => {
  fails('sentence', scene(extra('<div id="xx" class="abs t-body" style="left:200px;top:960px">every weight here is learned from the training data</div>')), 'D1');
});
test('a sentence built word by word from spans is still one run and fails D1', { skip: chromeSkip }, () => {
  const spans = 'every weight here is learned from data'.split(' ').map((w) => `<span>${w}</span>`).join(' ');     // the way a word-by-word reveal builds it: inline spans
  fails('spans', scene(extra(`<div id="xx" class="abs t-body" style="left:200px;top:960px">${spans}</div>`)), 'D1');
});
test('printing the narration fails D3', { skip: chromeSkip }, () => {
  fails('echo', scene(extra('<div id="xx" class="abs t-body" style="left:200px;top:960px">a small grid of learned numbers</div>', 'title')), 'D3');
});
test('too many words across the frame fails D2', { skip: chromeSkip }, () => {
  const labels = ['input pixels', 'output map', 'shared weights', 'local window', 'receptive field'].map((t, i) => `<div class="abs t-body" style="left:${80 + i * 370}px;top:${1000 - (i % 2) * 70}px">${t}</div>`).join('');
  fails('crowded', scene(extra(`<div id="xx" class="abs" style="left:0;top:0;width:1920px;height:1080px">${labels}</div>`)), 'D2');
});
test('words inside a data-grid are the picture and are not counted', { skip: chromeSkip }, () => {
  const r = check('grid', scene(extra('<div id="xx" data-grid class="abs t-label" style="left:200px;top:960px">alpha beta gamma delta epsilon zeta eta theta iota kappa</div>')));
  assert.equal(r.code, 0, r.out);
});
test('run-checks runs density-check as its seventh check', { skip: chromeSkip }, () => {
  writeScene(W.work, 'rc', scene(extra('<div id="xx" class="abs t-body" style="left:200px;top:960px">every weight here is learned from the training data</div>')));
  const r = run('run-checks.mjs', ['rc', '--work', W.work, '--no-write'], W.work);
  assert.equal(r.code, 1, r.out); assert.match(r.out, /density-check FAIL/);
});
