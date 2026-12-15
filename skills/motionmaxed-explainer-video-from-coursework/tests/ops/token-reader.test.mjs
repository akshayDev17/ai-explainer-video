import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readTokens, readAllTokens, tokensFor, findTranscriptsByMarker } from '../../tools/ops/token-reader.mjs';
import { tmp, writeTranscript } from './helpers.mjs';

const T0 = Date.parse('2026-01-01T00:00:00Z');
const fixture = (dir) => {
  const f = join(dir, 'a.jsonl');
  writeTranscript(f, [
    { at: T0 + 1000, kind: 'assistant', id: 'm1', in: 1, out: 10, cw: 100, cr: 1000, model: 'm1' },
    { at: T0 + 1500, kind: 'assistant', id: 'm1', in: 1, out: 10, cw: 100, cr: 1000, model: 'm1' },   // second content-block line of the same message
    { at: T0 + 2000, kind: 'assistant', id: 'm2', in: 2, out: 20, cw: 200, cr: 2000, model: 'm2' },
    { at: T0 + 3000, kind: 'assistant', id: 'm3', in: 3, out: 30, cw: 300, cr: 3000, model: 'm1' },
    { at: T0 + 9000, kind: 'assistant', id: 'm4', in: 4, out: 40, cw: 400, cr: 4000, model: 'm2' },
  ]);
  return f;
};

test('window sums dedupe a message written as several lines, exclude the lower bound and include the upper', () => {
  const f = fixture(tmp());
  const r = readTokens({ files: [f], fromIso: '2026-01-01T00:00:00Z', toIso: '2026-01-01T00:00:03Z' });
  assert.deepEqual(r, { available: true, messages: 3, input_tokens: 6, output_tokens: 60, cache_creation_input_tokens: 600, cache_read_input_tokens: 6000, models: ['m1', 'm2'] });
  // (1.5 s, 3 s]: the lower bound is excluded (m1's second line sits exactly on it), the upper is included (m3 at 3 s)
  const w = readTokens({ files: [f], fromIso: '2026-01-01T00:00:01.5Z', toIso: '2026-01-01T00:00:03Z' });
  assert.equal(w.messages, 2); assert.equal(w.output_tokens, 50);
});

test('unavailable, never estimated: missing file, empty window, bad window', () => {
  const f = fixture(tmp());
  assert.equal(readTokens({ files: ['/nonexistent/x.jsonl'], fromIso: '2026-01-01T00:00:00Z', toIso: '2026-01-01T00:00:03Z' }).available, false);
  assert.match(readTokens({ files: [f], fromIso: '2026-02-01T00:00:00Z', toIso: '2026-02-01T00:00:03Z' }).reason, /no assistant messages/);
  assert.match(readTokens({ files: [f], fromIso: '2026-01-02T00:00:00Z', toIso: '2026-01-01T00:00:03Z' }).reason, /bad window/);
});

test('whole-life tokens: every message counted once, a missing file listed not fatal, --since restricts', () => {
  const dir = tmp(), f = fixture(dir);
  const r = readAllTokens({ files: [f, f, join(dir, 'gone.jsonl')] });
  assert.equal(r.total.messages, 4); assert.equal(r.total.output_tokens, 100); assert.equal(r.total.cache_read_input_tokens, 10000);
  assert.deepEqual(r.files.map((x) => x.exists), [true, false]);
  assert.equal(readAllTokens({ files: [f], sinceIso: '2026-01-01T00:00:05Z' }).total.messages, 1);
});

test('harness adapter table: only claude-code reads; an empty transcript list says to register', () => {
  const f = fixture(tmp());
  assert.match(tokensFor({ harness: 'codex', files: [f], fromIso: '2026-01-01T00:00:00Z', toIso: '2026-01-01T00:00:03Z' }).reason, /no token adapter for harness 'codex'/);
  assert.match(tokensFor({ harness: 'claude-code', files: [], fromIso: 'a', toIso: 'b' }).reason, /register/);
  assert.equal(tokensFor({ harness: 'claude-code', files: [f], fromIso: '2026-01-01T00:00:00Z', toIso: '2026-01-01T00:00:03Z' }).available, true);
});

test('find-marker returns only transcripts containing the marker', () => {
  const dir = tmp();
  writeTranscript(join(dir, 'a', 'one.jsonl'), [{ at: T0, kind: 'prompt', text: 'hello mk-find-me-12345678 there' }]);
  writeTranscript(join(dir, 'a', 'two.jsonl'), [{ at: T0, kind: 'prompt', text: 'nothing' }]);
  assert.deepEqual(findTranscriptsByMarker('mk-find-me-12345678', [dir]), [join(dir, 'a', 'one.jsonl')]);
});
