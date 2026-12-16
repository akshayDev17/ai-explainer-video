import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { node, PUBLISH, SHARED_PUBLISH, SEGS, makeWork } from './helpers.mjs';

const make = (work, titles, ...a) => {
  const f = join(work, 'titles.json'); writeFileSync(f, JSON.stringify(titles));
  return node(join(PUBLISH, 'make-chapters.mjs'), ['--work', work, '--titles', f, ...a]);
};
const THREE = [{ title: 'The puzzle', segments: ['v-01'] }, { title: 'The test', segments: ['v-02'] }, { title: 'The fix', segments: ['v-03'] }];
const chaptersJson = (work) => JSON.parse(readFileSync(join(work, 'final', 'chapters.json'), 'utf8'));

test('chapters.json: start seconds, timecode, title, segments, end, duration; the first chapter is 0:00', () => {
  const work = makeWork();
  const r = make(work, THREE);
  assert.equal(r.code, 0, r.out);
  const c = chaptersJson(work);
  assert.equal(c.video, 'v');
  assert.deepEqual(c.chapters.map((x) => [x.start, x.timecode, x.title, x.segments, x.end, x.duration]), [
    [0, '0:00', 'The puzzle', ['v-01'], 11, 11],
    [11, '0:11', 'The test', ['v-02'], 24, 13],
    [24, '0:24', 'The fix', ['v-03'], 40, 16],
  ]);
  assert.equal(c.description, '0:00 The puzzle\n0:11 The test\n0:24 The fix');
  assert.match(r.out, /0:11 The test/);
});

test('segments group per chapter; a chapter starts at its first segment and ends at the next chapter', () => {
  const segs = [...SEGS, { key: 'v-04', t0: 40, t1: 55.5, text: 'And that is the whole argument.' }];
  const work = makeWork({ segs });
  const r = make(work, [{ title: 'One', segments: ['v-01'] }, { title: 'Two', segments: ['v-02', 'v-03'] }, { title: 'Three', segments: ['v-04'] }]);
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(chaptersJson(work).chapters.map((x) => [x.start, x.segments, x.end, x.duration]), [[0, ['v-01'], 11, 11], [11, ['v-02', 'v-03'], 40, 29], [40, ['v-04'], 55.5, 15.5]]);
});

test('fewer than three chapters is an error', () => {
  const work = makeWork();
  const r = make(work, [{ title: 'One', segments: ['v-01', 'v-02'] }, { title: 'Two', segments: ['v-03'] }]);
  assert.equal(r.code, 2);
  assert.match(r.out, /need at least 3 chapters \(got 2\)/);
});

test('the start rule is the one publish.mjs uses: the window start rounded to the nearest second (not the floor of the speech start)', () => {
  // window 11.45 -> 11 (speech starts at 12.05, whose floor would be 12); window 24.3 -> 24 (speech 24.9, floor 24)
  const work = makeWork();
  assert.equal(make(work, THREE).code, 0);
  const mine = chaptersJson(work).chapters.map((x) => x.timecode + ' ' + x.title);
  writeFileSync(join(work, 'audio', 'publish.json'), JSON.stringify({ youtubeTitle: 'A deeper network fits worse', blurb: 'b', chapters: THREE }));
  mkdirSync(join(work, 'audio', 'narration'));
  for (const g of SEGS) writeFileSync(join(work, 'audio', 'narration', `${g.key}.src`), g.text + '\n');
  const shared = node(SHARED_PUBLISH, ['--work', join(work, 'audio')]);
  assert.equal(shared.code, 0, shared.out + shared.err);
  const desc = readFileSync(join(work, 'audio', 'description.md'), 'utf8').trim().split('\n').slice(-3);
  assert.deepEqual(mine, desc);
  assert.equal(chaptersJson(work).chapters[1].start, 11);
});

test('a chapter under 10 s is an error and nothing is written', () => {
  const work = makeWork();
  // v-01 is 11.45 s; shrink its window so the first chapter is 8 s
  const bi = JSON.parse(readFileSync(join(work, 'audio', 'beats-input.json'), 'utf8'));
  bi.segments[1].t0 = 8; writeFileSync(join(work, 'audio', 'beats-input.json'), JSON.stringify(bi));
  const r = make(work, THREE);
  assert.equal(r.code, 2);
  assert.match(r.out, /chapter 1 \("The puzzle"\) is 8\.0 s; each chapter must be at least 10 s/);
  assert.equal(existsSync(join(work, 'final', 'chapters.json')), false);
});

test('every segment in exactly one chapter, in order, first chapter on the first segment', () => {
  const work = makeWork();
  let r = make(work, [{ title: 'A', segments: ['v-01'] }, { title: 'B', segments: ['v-02'] }, { title: 'C', segments: ['v-02'] }]);
  assert.equal(r.code, 2);
  assert.match(r.out, /segments in no chapter: v-03/);
  assert.match(r.out, /segments in more than one chapter: v-02/);
  r = make(work, [{ title: 'A', segments: ['v-02'] }, { title: 'B', segments: ['v-03'] }, { title: 'C', segments: ['v-01'] }]);
  assert.equal(r.code, 2);
  assert.match(r.out, /the first chapter must begin with the film's first segment "v-01"/);
  r = make(work, [{ title: 'A', segments: ['v-01'] }, { title: 'B', segments: ['v-99'] }, { title: 'C', segments: ['v-03'] }]);
  assert.match(r.out, /segment "v-99" is not in beats-input\.json/);
});

test('titles: 1 to 40 characters, distinct; a { chapters: [...] } file (a publish.json) is accepted', () => {
  const work = makeWork();
  let r = make(work, [{ title: 'The puzzle', segments: ['v-01'] }, { title: 'x'.repeat(41), segments: ['v-02'] }, { title: 'A puzzle', segments: ['v-03'] }]);
  assert.equal(r.code, 2);
  assert.match(r.out, /chapter 2: title is 41 characters \(max 40\)/);
  assert.match(r.out, /chapters 1 and 3 have the same title/);
  r = make(work, { youtubeTitle: 'x', blurb: 'y', chapters: THREE });
  assert.equal(r.code, 0, r.out);
});

test('a missing input exits 1', () => {
  const work = makeWork();
  assert.equal(node(join(PUBLISH, 'make-chapters.mjs'), ['--work', work, '--titles', join(work, 'none.json')]).code, 1);
  assert.equal(node(join(PUBLISH, 'make-chapters.mjs'), ['--work', work]).code, 1);
});
