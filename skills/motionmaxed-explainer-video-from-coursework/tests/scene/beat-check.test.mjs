// beat-check: a clean fixture passes; each seeded fault makes it fail with the rule that names it. Needs system Chrome (skipped with a message otherwise).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeWork, writeScene, scene, run, chromeSkip } from './helpers.mjs';

let W;
before(() => { if (!chromeSkip) W = makeWork(); });
after(() => { if (W) W.dispose(); });
const check = (name, html, extra = []) => { writeScene(W.work, name, html); return run('beat-check.mjs', [name, '--work', W.work, ...extra], W.work); };
const fails = (name, html, rule, extra) => { const r = check(name, html, extra); assert.equal(r.code, 1, r.out); assert.match(r.out, new RegExp(`FAIL ${rule}\\b`), r.out); return r; };

test('clean scene passes (declarations, every beat used, shift test)', { skip: chromeSkip }, () => {
  const r = check('clean', scene()); assert.equal(r.code, 0, r.out); assert.match(r.out, /BEAT-CHECK: PASS/); assert.match(r.out, /shift test: \d+ sample times x 2 runs/);
});
test('a bare second instead of a line is refused (B2)', { skip: chromeSkip }, () => {
  fails('bare', scene({ declared: `{ segment: 'fx-01', beats: [{ id: 'title', at: 3.2 }, { id: 'kernel11', line: 1 }, { id: 'weights', line: 2 }, { id: 'jump', line: 3 }, { id: 'question', line: 4 }, { id: 'choice', line: 5 }], allow: [] }` }), 'B2');
});
test('a line that does not exist is refused (B2)', { skip: chromeSkip }, () => {
  fails('line9', scene({ beats: [['title', 0], ['kernel11', 1], ['weights', 2], ['jump', 3], ['question', 4], ['choice', 9]] }), 'B2');
});
test('beats out of line order are refused (B3)', { skip: chromeSkip }, () => {
  fails('order', scene({ beats: [['title', 0], ['kernel11', 1], ['jump', 3], ['weights', 2], ['question', 4], ['choice', 5]] }), 'B3');
});
test('a narration line with no beat is refused (B4), and --allow-uncovered lets it through', { skip: chromeSkip }, () => {
  fails('uncovered', scene({ drop: ['choice'] }), 'B4');
  const r = check('uncovered2', scene({ drop: ['choice'] }), ['--allow-uncovered']); assert.equal(r.code, 0, r.out);
});
test('a declared beat the scene never uses is refused (B6)', { skip: chromeSkip }, () => {
  fails('unused', scene({ beats: [['title', 0], ['kernel11', 1], ['weights', 2], ['jump', 3], ['question', 4], ['choice', 5], ['dead', 5]] }), 'B6');
});
test('a duplicate beat id is refused (B2)', { skip: chromeSkip }, () => {
  fails('dup', scene({ beats: [['title', 0], ['kernel11', 1], ['weights', 2], ['jump', 3], ['question', 4], ['choice', 5], ['title', 5]] }), 'B2');
});
test('a bare number in the script (an element timed by a frame, not a beat) fails the shift test (B7)', { skip: chromeSkip }, () => {
  fails('hardcoded', scene({ js_extra: "M.enter('#stride', { at: 150, frames: 12, ease: 'softLand', from: { opacity: 0 } });" }), 'B7');
});
test('a sub-beat on a timed word of its own line passes', { skip: chromeSkip }, () => {
  // the stride text enters twice (line beat and word beat): keep one tween by overriding the script
  const html = scene({ declared: `{ segment: 'fx-01', beats: [{ id: 'title', line: 0 }, { id: 'kernel11', line: 1 }, { id: 'eleven', line: 1, word: 5 }, { id: 'weights', line: 2 }, { id: 'jump', line: 3 }, { id: 'question', line: 4 }, { id: 'choice', line: 5 }], allow: [] }`,
    js: ["M.enter('#title', { at: B.f('title'), frames: 12, from: { opacity: 0 } });", "M.enter('#k11', { at: B.f('kernel11'), frames: 12, from: { opacity: 0 } });", "M.enter('#stride', { at: B.f('eleven', 4), frames: 12, from: { opacity: 0 } });",
      "M.enter('#weights', { at: B.f('weights'), frames: 12, from: { opacity: 0 } });", "M.enter('#jump', { at: B.f('jump'), frames: 12, from: { opacity: 0 } });", "M.enter('#question', { at: B.f('question'), frames: 12, from: { opacity: 0 } });", "M.enter('#choice', { at: B.f('choice'), frames: 12, from: { opacity: 0 } });"].join('\n') });
  const r = check('wordok', html); assert.equal(r.code, 0, r.out); assert.match(r.out, /eleven \(word\)/);
});
const wordScene = (decl) => scene({ declared: `{ segment: 'fx-01', beats: [${decl}, { id: 'title', line: 0 }, { id: 'weights', line: 2 }, { id: 'jump', line: 3 }, { id: 'question', line: 4 }, { id: 'choice', line: 5 }], allow: [] }`,
  js: ["M.enter('#title', { at: B.f('title'), frames: 12, from: { opacity: 0 } });", "M.enter('#weights', { at: B.f('weights'), frames: 12, from: { opacity: 0 } });", "M.enter('#jump', { at: B.f('jump'), frames: 12, from: { opacity: 0 } });", "M.enter('#question', { at: B.f('question'), frames: 12, from: { opacity: 0 } });", "M.enter('#choice', { at: B.f('choice'), frames: 12, from: { opacity: 0 } });"].join('\n') });
test('a beat on a word outside its line is refused (B8)', { skip: chromeSkip }, () => {
  fails('wordout', wordScene("{ id: 'far', line: 1, word: 40 }"), 'B8');   // line 1 has words 0..10
  fails('wordother', wordScene("{ id: 'far', line: 4, word: 7 }"), 'B8');  // line 4 ("Now the question.") has words 0..2
  fails('wordneg', wordScene("{ id: 'far', line: 1, word: -1 }"), 'B8');
});
test('a beat on a word the aligner could not time is refused (B8) unless it is declared est: true, and the message says how', { skip: chromeSkip }, () => {
  const r = fails('untimed', wordScene("{ id: 'far', line: 1, word: 7 }"), 'B8'); assert.match(r.out, /est: true/); assert.match(r.out, /B\.fEst/);
});
const estScene = (decl, call) => scene({ declared: `{ segment: 'fx-01', beats: [{ id: 'title', line: 0 }, { id: 'k', line: 1 }, ${decl}, { id: 'weights', line: 2 }, { id: 'jump', line: 3 }, { id: 'question', line: 4 }, { id: 'choice', line: 5 }], allow: [] }`,
  js: ["M.enter('#title', { at: B.f('title'), frames: 12, from: { opacity: 0 } });", "M.enter('#k11', { at: B.f('k'), frames: 12, from: { opacity: 0 } });", `M.enter('#stride', { at: ${call}, frames: 12, from: { opacity: 0 } });`,
    "M.enter('#weights', { at: B.f('weights'), frames: 12, from: { opacity: 0 } });", "M.enter('#jump', { at: B.f('jump'), frames: 12, from: { opacity: 0 } });", "M.enter('#question', { at: B.f('question'), frames: 12, from: { opacity: 0 } });", "M.enter('#choice', { at: B.f('choice'), frames: 12, from: { opacity: 0 } });"].join('\n') });
test('an est: true sub-beat on an untimed word is accepted when read with B.fEst, and reported as a count; the shift test moves the estimate too', { skip: chromeSkip }, () => {
  const r = check('estok', estScene("{ id: 'eleven', line: 1, word: 7, est: true }", "B.fEst('eleven', 4)"));
  assert.equal(r.code, 0, r.out); assert.match(r.out, /eleven \(word~est\)/); assert.match(r.out, /note: 1 estimated sub-beat\(s\).*: eleven/); assert.match(r.out, /BEAT-CHECK: PASS/);
  assert.match(r.out, /shift test: .* 0 element\(s\) moved differently/);
  const j = check('estok', estScene("{ id: 'eleven', line: 1, word: 7, est: true }", "B.fEst('eleven', 4)"), ['--json']); assert.deepEqual(JSON.parse(j.out).estimated, ['eleven']);
});
test('the estimate cannot be used by accident: B.f on an est: true beat, B.fEst on a timed beat, est: true on a timed word and est: true with no word all fail', { skip: chromeSkip }, () => {
  assert.match(fails('estplain', estScene("{ id: 'eleven', line: 1, word: 7, est: true }", "B.f('eleven', 4)"), 'B0').out, /ESTIMATED sub-beat/);
  assert.match(fails('esttimed', estScene("{ id: 'eleven', line: 1, word: 5 }", "B.fEst('eleven', 4)"), 'B0').out, /not an estimated sub-beat/);
  assert.match(fails('estontimed', estScene("{ id: 'eleven', line: 1, word: 5, est: true }", "B.f('eleven', 4)"), 'B8').out, /HAS an aligned time/);
  assert.match(fails('estnoword', estScene("{ id: 'eleven', line: 1, est: true }", "B.f('eleven', 4)"), 'B0').out, /has no word/);
});
test('sub-beats of one line declared out of word order are refused (B9)', { skip: chromeSkip }, () => {
  fails('wordorder', wordScene("{ id: 'late', line: 1, word: 9 }, { id: 'early', line: 1, word: 5 }"), 'B9');
});
