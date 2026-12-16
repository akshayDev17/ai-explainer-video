import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { node, PUBLISH, makeWork, GOOD_SRT } from './helpers.mjs';

const check = (work, ...a) => node(join(PUBLISH, 'caption-check.mjs'), ['--work', work, ...a]);
const withSrt = (srt) => makeWork({ srt });

test('a good SRT passes; reading speed over 22 characters per second is a warning, not an error', () => {
  let r = check(makeWork());
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /PASS/);
  assert.doesNotMatch(r.out, /reading-speed/);
  const fast = GOOD_SRT.replace('00:00:30,100 --> 00:00:38,500', '00:00:30,100 --> 00:00:31,500');   // 58 characters in 1.4 s
  r = check(withSrt(fast));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /1 reading-speed warning\(s\)/);
  assert.match(r.out, /cue 6 .*41\.4 characters per second/);
});

test('a zero-length cue is an error', () => {
  const r = check(withSrt(GOOD_SRT.replace('00:00:04,200 --> 00:00:10,000', '00:00:04,200 --> 00:00:04,200')));
  assert.equal(r.code, 2);
  assert.match(r.out, /cue 2 .*zero length \(4\.200 --> 4\.200\)/);
});

test('a negative-length cue is an error', () => {
  const r = check(withSrt(GOOD_SRT.replace('00:00:04,200 --> 00:00:10,000', '00:00:04,200 --> 00:00:04,000')));
  assert.equal(r.code, 2);
  assert.match(r.out, /cue 2 .*negative or zero length/);
});

test('overlapping cues are an error', () => {
  const r = check(withSrt(GOOD_SRT.replace('00:00:00,600 --> 00:00:04,000', '00:00:00,600 --> 00:00:04,500')));
  assert.equal(r.code, 2);
  assert.match(r.out, /cue 2 .*overlaps cue 1, which ends at 4\.500/);
});

test('an altered word is an error that names the word', () => {
  const r = check(withSrt(GOOD_SRT.replace('identity layers', 'identical layers')));
  assert.equal(r.code, 2);
  assert.match(r.out, /segment v-03: cue text differs from the script at word 7: captions say "identical layers/);
});

test('a missing word is an error', () => {
  const r = check(withSrt(GOOD_SRT.replace('and that is not overfitting.', 'and that is overfitting.')));
  assert.equal(r.code, 2);
  assert.match(r.out, /segment v-01: cue text differs from the script at word 10: captions say "overfitting.", script says "not overfitting."/);
});

test('a cue that runs past its segment window is an error', () => {
  const r = check(withSrt(GOOD_SRT.replace('00:00:04,200 --> 00:00:10,000', '00:00:04,200 --> 00:00:11,700')));
  assert.equal(r.code, 2);
  assert.match(r.out, /cue 2 .*ends at 11\.700, past its segment v-01's window end 11\.45/);
});

test('a cue more than 0.15 s from the speech of its segment is an error, within 0.15 s it is fine', () => {
  let r = check(withSrt(GOOD_SRT.replace('00:00:12,050 --> 00:00:16,000', '00:00:11,500 --> 00:00:16,000')));   // speech starts at 12.05: 0.55 s early
  assert.equal(r.code, 2);
  assert.match(r.out, /cue 3 .*starts 0\.55 s before the speech of v-02/);
  r = check(withSrt(GOOD_SRT.replace('00:00:12,050 --> 00:00:16,000', '00:00:11,950 --> 00:00:16,000')));
  assert.equal(r.code, 0, r.out);
});

test('the last cue must end inside the timeline', () => {
  const r = check(withSrt(GOOD_SRT.replace('00:00:38,500', '00:00:40,200')));
  assert.equal(r.code, 2);
  assert.match(r.out, /the last cue ends at 40\.200, past the end of the timeline \(40\.000\)/);
});

test('a malformed SRT: a wrong index, a bad time line, an empty text', () => {
  let r = check(withSrt(GOOD_SRT.replace('\n3\n', '\n7\n')));
  assert.equal(r.code, 2);
  assert.match(r.out, /block 3: index is 7, expected 3/);
  r = check(withSrt(GOOD_SRT.replace('00:00:16,100 --> 00:00:20,500', '16.1 --> 20.5')));
  assert.equal(r.code, 2);
  assert.match(r.out, /block 4: the time line must read/);
  r = check(withSrt(GOOD_SRT.replace('A deeper network can fit worse,\n', '')));
  assert.equal(r.code, 2);
  assert.match(r.out, /block 1: no text|block 1: the time line/);
});

test('a missing input exits 1; --srt checks another file', () => {
  const work = makeWork();
  assert.equal(check(work, '--srt', join(work, 'nope.srt')).code, 1);
  const other = join(work, 'final', 'other.srt');
  writeFileSync(other, GOOD_SRT.replace('00:00:04,200 --> 00:00:10,000', '00:00:04,200 --> 00:00:04,200'));
  assert.equal(check(work, '--srt', other).code, 2);
  assert.equal(check(work).code, 0);
});
