// tools/build-audio.mjs, concurrent direct TTS (D50): --concurrent N, the quota fallback to one batch job, the
// usage errors, and proof that the default (one batch job) and --interactive (sequential direct calls) routes are
// unchanged. Fully offline: build-audio.mjs runs as a child process with a node --import resolve hook that swaps
// tts-gemini.mjs and key-source.mjs for stubs (test/fixtures/tts-stub/), so no network call is made and no key is read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, scratch, cleanup } from './helpers.mjs';

const TOOLS = join(ROOT, 'skills', 'explainer-video-from-coursework', 'tools');
const STUB = join(ROOT, 'test', 'fixtures', 'tts-stub');
const hasFfmpeg = ['ffmpeg', 'ffprobe'].every(c => spawnSync(c, ['-version']).status === 0);
const opts = { skip: !hasFfmpeg && 'ffmpeg/ffprobe not installed' };

const KEYS = ['s1', 's2', 's3', 's4', 's5'];
const durOf = key => +(0.2 + 0.1 * Number(key.slice(1))).toFixed(2);   // the stub's audio length for a key

/* run build-audio.mjs against the stubs; returns the exit status, output, the stub's event log and the out dir */
function build(args, { plan = {}, keys = KEYS, dir = scratch(), keepDir = false } = {}) {
  const out = join(dir, 'out');
  const scriptPath = join(dir, 'script.json');
  const planPath = join(dir, 'plan.json');
  const logPath = join(dir, 'stub.log');
  writeFileSync(scriptPath, JSON.stringify({ title: 'concurrent tts test', segments: keys.map(k => ({ key: k, text: `text for ${k}`, style: 'plain' })) }));
  writeFileSync(planPath, JSON.stringify(plan));
  const r = spawnSync(process.execPath,
    ['--import', pathToFileURL(join(STUB, 'register.mjs')).href, join(TOOLS, 'build-audio.mjs'), '--script', scriptPath, '--out', out, ...args],
    { encoding: 'utf8', env: { ...process.env, STUB_PLAN: planPath, STUB_LOG: logPath } });
  const events = existsSync(logPath) ? readFileSync(logPath, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
  const timeline = existsSync(join(out, 'timeline.json')) ? JSON.parse(readFileSync(join(out, 'timeline.json'), 'utf8')) : null;
  if (!keepDir) cleanup(dir);
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, events, timeline, out, dir };
}

const direct = ev => ev.filter(e => e.ev === 'start').map(e => e.key);
const batches = ev => ev.filter(e => e.ev === 'batch').map(e => e.keys);
const maxInFlight = ev => {
  let now = 0, max = 0;
  for (const e of ev) {
    if (e.ev === 'start') max = Math.max(max, ++now);
    if (e.ev === 'end') now--;
  }
  return max;
};
const slow = ms => Object.fromEntries(KEYS.map(k => [k, ms]));

test('--concurrent 2 with 5 segments never has more than 2 direct calls in flight, and does use both slots', opts, () => {
  const r = build(['--concurrent', '2'], { plan: { delayMs: slow(80) } });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(direct(r.events).sort(), KEYS);
  assert.equal(maxInFlight(r.events), 2);
  assert.deepEqual(batches(r.events), []);
  assert.equal(r.timeline.calls, 5);
});

test('--concurrent writes every segment under its own key, in segment order, when calls finish in reverse order', opts, () => {
  const delays = { s1: 400, s2: 300, s3: 200, s4: 100, s5: 0 };      // the last segment finishes first
  const r = build(['--concurrent', '5'], { plan: { delayMs: delays }, keepDir: true });
  try {
    assert.equal(r.status, 0, r.stderr);
    const ends = r.events.filter(e => e.ev === 'end').map(e => e.key);
    assert.deepEqual(ends, ['s5', 's4', 's3', 's2', 's1'], 'the stub did resolve in reverse order');
    assert.deepEqual(r.timeline.segments.map(s => s.key), KEYS);
    assert.deepEqual(r.timeline.segments.map(s => s.duration), KEYS.map(durOf), 'each key holds the audio synthesised for it');
    for (const k of KEYS) assert.equal(readFileSync(join(r.out, 'narration', `${k}.src`), 'utf8'), `text for ${k}`);
    const logged = [...r.stdout.matchAll(/^ {2}\[tts\] (s\d) +\d/gm)].map(m => m[1]);
    assert.deepEqual(logged, KEYS, 'the per-segment log lines are in segment order');
    assert.ok(!existsSync(join(r.out, 'narration', 's1.raw.wav')), 'raw wavs are cleaned up');
  } finally { cleanup(r.dir); }
});

test('--concurrent gives the same timeline as the default batch route, and a second run reuses the cache without calling anything', opts, () => {
  const a = build([]);
  const b = build(['--concurrent', '3'], { keepDir: true });
  try {
    assert.equal(a.status, 0, a.stderr);
    assert.equal(b.status, 0, b.stderr);
    const strip = t => JSON.stringify({ ...t, script: undefined });
    assert.equal(strip(b.timeline), strip(a.timeline), 'same timeline shape, values and call count');
    // second run in the same work dir: text unchanged, so every segment is reused and nothing is synthesised
    const again = build(['--concurrent', '3'], { dir: b.dir });
    assert.equal(again.status, 0, again.stderr);
    assert.equal((again.stdout.match(/reused \(text unchanged\)/g) || []).length, 5);
    assert.equal(again.events.length, b.events.length, 'the stub log (shared by both runs) gained no event');
  } finally { cleanup(b.dir); }
});

test('a daily-quota error on one direct call: the other segments stay direct and exactly that segment goes through one batch call', opts, () => {
  const r = build(['--concurrent', '2'], { plan: { delayMs: slow(20), errors: { s3: 'daily' } } });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(direct(r.events).sort(), KEYS, 'every segment was tried directly first');
  assert.deepEqual(batches(r.events), [['s3']], 'one batch call holding only the quota-hit segment');
  assert.match(r.stdout, /\[tts\] 1 segment\(s\) hit a quota limit on direct calls; falling back to one batch job/);
  assert.deepEqual(r.timeline.segments.map(s => s.key), KEYS);
  assert.deepEqual(r.timeline.segments.map(s => s.duration), KEYS.map(durOf));
  assert.equal(r.timeline.calls, 5);
  assert.match(r.stdout, /1 fallback batch job\(s\)/);
});

test('a per-minute 429 that survived the retries is treated as quota: two such segments share one batch call', opts, () => {
  const r = build(['--concurrent', '3'], { plan: { errors: { s2: 'rate429', s4: 'daily' } } });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(batches(r.events), [['s2', 's4']]);
  assert.match(r.stdout, /2 segment\(s\) hit a quota limit/);
  assert.deepEqual(r.timeline.segments.map(s => s.duration), KEYS.map(durOf));
});

test('a non-quota error fails the run with the sequential route\'s message, never reaches the batch route, and keeps the audio already paid for', opts, () => {
  const r = build(['--concurrent', '2'], { plan: { delayMs: slow(20), errors: { s2: 'bad', s4: 'daily' } }, keepDir: true });
  try {
    assert.equal(r.status, 1);
    assert.match(r.stderr, /\[error\] Gemini TTS 400: invalid argument\s*$/);
    assert.doesNotMatch(r.stderr, /second line/, 'only the first line of the message, as today');
    assert.deepEqual(batches(r.events), [], 'a hard error does not trigger the fallback');
    assert.equal(r.timeline, null, 'no timeline from a failed run');
    assert.ok(existsSync(join(r.out, 'narration', 's1.wav')), 'a segment that succeeded is cached for the re-run');
    assert.match(r.stdout, /\[tts\] s2 +FAILED/);
  } finally { cleanup(r.dir); }
});

test('without --concurrent the routes are unchanged: batch by default, sequential direct calls with --interactive', opts, () => {
  const def = build([], { plan: { delayMs: slow(20) } });
  assert.equal(def.status, 0, def.stderr);
  assert.deepEqual(direct(def.events), [], 'default makes no direct call');
  assert.deepEqual(batches(def.events), [KEYS], 'default is one batch job for all pending segments');
  assert.match(def.stdout, /\[audio\] 5 segment\(s\) synthesized via 1 batch job\(s\)/);
  assert.doesNotMatch(def.stdout, /concurrent direct/);

  const seq = build(['--interactive'], { plan: { delayMs: slow(20) } });
  assert.equal(seq.status, 0, seq.stderr);
  assert.deepEqual(direct(seq.events), KEYS, 'interactive calls the segments in order');
  assert.equal(maxInFlight(seq.events), 1, 'one at a time');
  assert.deepEqual(batches(seq.events), []);
  assert.doesNotMatch(seq.stdout, /concurrent direct/);

  const seqFail = build(['--interactive'], { plan: { errors: { s2: 'daily' } } });
  assert.equal(seqFail.status, 1, 'interactive has no fallback: a quota error still fails the run');
  assert.deepEqual(batches(seqFail.events), []);
});

test('usage errors: --concurrent with --interactive or --batch, and a missing or invalid N, exit 1 before any synthesis', opts, () => {
  for (const [args, pattern] of [
    [['--concurrent', '2', '--interactive'], /--concurrent cannot be combined with --interactive/],
    [['--interactive', '--concurrent', '2'], /--concurrent cannot be combined with --interactive/],
    [['--concurrent', '2', '--batch'], /--concurrent cannot be combined with --batch/],
    [['--concurrent', '--interactive'], /--concurrent cannot be combined with --interactive/],
    [['--concurrent'], /needs a whole number N >= 1.*no value/],
    [['--concurrent', '0'], /needs a whole number N >= 1.*"0"/],
    [['--concurrent', '-2'], /needs a whole number N >= 1/],
    [['--concurrent', '2.5'], /needs a whole number N >= 1/],
    [['--concurrent', 'many'], /needs a whole number N >= 1.*"many"/],
  ]) {
    const r = build(args);
    assert.equal(r.status, 1, args.join(' '));
    assert.match(r.stderr, /usage error/);
    assert.match(r.stderr, pattern, args.join(' '));
    assert.deepEqual(r.events, [], `${args.join(' ')}: nothing was synthesised`);
  }
});

test('the 429 detection leans on the message prefix tts-gemini.mjs gives a failed direct call', () => {
  const src = readFileSync(join(TOOLS, 'tts-gemini.mjs'), 'utf8');
  assert.match(src, /throw new Error\(`Gemini TTS \$\{r\.status\}: \$\{msg\}`\)/);
  assert.match(readFileSync(join(TOOLS, 'build-audio.mjs'), 'utf8'), /\^Gemini TTS 429/);
});
