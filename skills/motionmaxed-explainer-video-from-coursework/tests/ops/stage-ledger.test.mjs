import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ops, tmp, writeTranscript, iso } from './helpers.mjs';

const L = (args) => ops('stage-ledger.mjs', args);
const rows = (dir) => readFileSync(join(dir, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

test('round trip: begin, live revision, end writes one row with attempt, revision reason and tokens from the registered transcript', () => {
  const work = tmp(), dir = join(work, 'ledger'), tr = join(work, 'proj', 'agent-1.jsonl'), now = Date.now();
  const marker = 'mk-roundtrip-0123456789';
  writeTranscript(tr, [
    { at: now - 28000, kind: 'prompt', text: `first command mentions ${marker}` },
    { at: now - 20000, kind: 'assistant', id: 'm1', out: 100, think: 40, cr: 5000, toolUse: ['t1'] },
    { at: now - 5000, kind: 'assistant', id: 'm2', out: 30, think: 10 },
  ]);
  assert.equal(L(['init', '--ledger', dir, '--video', 'rt', '--harness', 'claude-code']).code, 0);
  const reg = L(['register', '--ledger', dir, '--marker', marker, '--root', join(work, 'proj')]);
  assert.equal(reg.code, 0, reg.err);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')).transcripts, [tr]);
  assert.equal(L(['begin', '--ledger', dir, '--stage', '23b', '--at', iso(now - 30000), '--note', 'build']).code, 0);
  assert.equal(L(['rev-begin', '--ledger', dir, '--stage', '23b', '--reason', 'overlap in layout check', '--at', iso(now - 12000)]).code, 0);
  assert.equal(L(['rev-end', '--ledger', dir, '--stage', '23b', '--at', iso(now - 3000)]).code, 0);
  const end = L(['end', '--ledger', dir, '--stage', '23b']);
  assert.equal(end.code, 0, end.err);
  const [row] = rows(dir);
  assert.equal(row.stage, '23b'); assert.equal(row.attempt, 1);
  assert.ok(row.seconds >= 29.9 && row.seconds < 40, `seconds ${row.seconds}`);
  assert.equal(row.tokens.available, true); assert.equal(row.tokens.output_tokens, 130); assert.equal(row.tokens.cache_read_input_tokens, 5000);
  assert.equal(row.model, 'test-model');
  assert.equal(row.revisions.length, 1); assert.equal(row.revisions[0].reason, 'overlap in layout check');
  assert.equal(row.revisions[0].tokens.output_tokens, 30);          // only m2 lies in the revision window
  assert.ok(row.flags.includes('retroactive-begin')); assert.equal(row.revisions[0].retroactive, true);
});

test('a second begin/end of the same stage is attempt 2; the stage id is accepted by pattern and a bad id is refused', () => {
  const dir = join(tmp(), 'ledger');
  for (let i = 0; i < 2; i++) { assert.equal(L(['begin', '--ledger', dir, '--stage', '24c']).code, 0); assert.equal(L(['end', '--ledger', dir, '--stage', '24c']).code, 0); }
  assert.deepEqual(rows(dir).map((r) => r.attempt), [1, 2]);
  const bad = L(['begin', '--ledger', dir, '--stage', '9z9']);
  assert.equal(bad.code, 1); assert.match(bad.err, /not accepted/);
  assert.equal(L(['begin', '--ledger', dir, '--stage', '112ab']).code, 0);
});

test('end without begin: clear error, exit 3, a row flagged unbegun with no time', () => {
  const dir = join(tmp(), 'ledger');
  const r = L(['end', '--ledger', dir, '--stage', '23c', '--note', 'forgot']);
  assert.equal(r.code, 3);
  assert.match(r.err, /never begun/); assert.match(r.err, /UNBEGUN/);
  const [row] = rows(dir);
  assert.deepEqual(row.flags, ['unbegun']); assert.equal(row.seconds, null); assert.equal(row.began_at, null); assert.equal(row.attempt, null);
  assert.equal(row.tokens.available, false);
});

test('revisions are strict: rev-begin needs begin and a reason, one open at a time, rev-end needs an open one; end flags an unclosed revision', () => {
  const dir = join(tmp(), 'ledger');
  assert.equal(L(['rev-begin', '--ledger', dir, '--stage', '23b', '--reason', 'x']).code, 1);             // not begun
  L(['begin', '--ledger', dir, '--stage', '23b']);
  assert.equal(L(['rev-begin', '--ledger', dir, '--stage', '23b']).code, 1);                                // no reason
  assert.equal(L(['rev-end', '--ledger', dir, '--stage', '23b']).code, 1);                                  // none open
  assert.equal(L(['rev-begin', '--ledger', dir, '--stage', '23b', '--reason', 'first']).code, 0);
  const again = L(['rev-begin', '--ledger', dir, '--stage', '23b', '--reason', 'second']);
  assert.equal(again.code, 1); assert.match(again.err, /already open/);
  L(['end', '--ledger', dir, '--stage', '23b']);
  const [row] = rows(dir);
  assert.equal(row.revisions.length, 1); assert.equal(row.revisions[0].unclosed, true); assert.ok(row.flags.includes('unclosed-revision'));
});

test('begin on an open stage flags the new attempt restarted; status lists open stages and unbegun rows', () => {
  const work = tmp(), dir = join(work, 'ledger-seg01');
  L(['begin', '--work', work, '--agent', 'seg01', '--stage', '23a']);
  const second = L(['begin', '--work', work, '--agent', 'seg01', '--stage', '23a']);
  assert.match(second.err, /abandoned/);
  const st = L(['status', '--work', work]);
  assert.match(st.out, /OPEN stage 23a/);
  L(['end', '--work', work, '--agent', 'seg01', '--stage', '23a']);
  assert.ok(rows(dir)[0].flags.includes('restarted'));
  L(['end', '--work', work, '--agent', 'seg01', '--stage', '23b']);
  assert.match(L(['status', '--ledger', dir]).out, /UNBEGUN stage 23b/);
});

test('--ledger, --dir and --work/--agent address the same directory; config.json is created on first use', () => {
  const work = tmp();
  L(['begin', '--work', work, '--agent', 'audio', '--stage', '22a']);
  assert.ok(existsSync(join(work, 'ledger-audio', 'config.json')));
  L(['end', '--dir', join(work, 'ledger-audio'), '--stage', '22a']);
  assert.equal(rows(join(work, 'ledger-audio')).length, 1);
  L(['begin', '--work', work, '--stage', '20a']); L(['end', '--ledger', join(work, 'ledger'), '--stage', '20a']);
  assert.equal(rows(join(work, 'ledger')).length, 1);
});

test('register refuses a short marker and one that is in no transcript; a non claude-code harness records tokens unavailable', () => {
  const work = tmp(), dir = join(work, 'ledger');
  L(['init', '--ledger', dir]);
  assert.equal(L(['register', '--ledger', dir, '--marker', 'short']).code, 1);
  const none = L(['register', '--ledger', dir, '--marker', 'a-marker-in-no-file-1', '--root', work]);
  assert.equal(none.code, 1); assert.match(none.err, /no transcript contains/);
  const other = join(work, 'ledger-other');
  L(['init', '--ledger', other, '--harness', 'some-other-harness']);
  L(['begin', '--ledger', other, '--stage', '20a']); L(['end', '--ledger', other, '--stage', '20a']);
  const [row] = rows(other);
  assert.equal(row.tokens.available, false); assert.match(row.tokens.reason, /no token adapter/); assert.equal(row.model, 'unavailable');
});

test('register on a harness with no transcript adapter records tokens unavailable explicitly and exits 0', () => {
  const dir = join(tmp(), 'ledger-other');
  L(['init', '--ledger', dir, '--harness', 'some-other-harness']);
  const r = L(['register', '--ledger', dir, '--marker', 'a-marker-of-12-chars']);
  assert.equal(r.code, 0, r.err);
  const out = JSON.parse(r.out);
  assert.equal(out.tokens, 'unavailable'); assert.equal(out.registered, null); assert.match(out.reason, /some-other-harness/);
  const cfg = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'));
  assert.equal(cfg.tokens_unavailable.available, false); assert.match(cfg.tokens_unavailable.reason, /no transcript adapter/); assert.ok(cfg.tokens_unavailable.recorded_at);
  assert.deepEqual(cfg.transcripts, []);
  assert.equal(L(['register', '--ledger', dir, '--marker', 'short']).code, 1);          // a bad marker is still refused
});
