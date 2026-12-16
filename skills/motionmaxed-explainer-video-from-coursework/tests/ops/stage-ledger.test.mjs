import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ops, tmp, writeTranscript, iso } from './helpers.mjs';

const L = (args, opts) => ops('stage-ledger.mjs', args, opts);
// a ledger dir the way the brief generators make one (the tool refuses a --ledger path that is neither an existing ledger dir nor inside --work)
const fresh = (dir, extra = []) => { const r = L(['init', '--ledger', dir, ...extra]); assert.equal(r.code, 0, r.err); return dir; };
const rows = (dir) => readFileSync(join(dir, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

test('round trip: begin, live revision, end writes one row with attempt, revision reason and tokens from the registered transcript', () => {
  const work = tmp(), dir = join(work, 'ledger'), tr = join(work, 'proj', 'agent-1.jsonl'), now = Date.now();
  const marker = 'mk-roundtrip-ledger-0123abcd';
  writeTranscript(tr, [
    { at: now - 28000, kind: 'prompt', text: `first command mentions ${marker}` },
    { at: now - 20000, kind: 'assistant', id: 'm1', out: 100, think: 40, cr: 5000, toolUse: ['t1'] },
    { at: now - 5000, kind: 'assistant', id: 'm2', out: 30, think: 10 },
  ]);
  fresh(dir, ['--video', 'rt', '--harness', 'claude-code']);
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
  const dir = fresh(join(tmp(), 'ledger'));
  for (let i = 0; i < 2; i++) { assert.equal(L(['begin', '--ledger', dir, '--stage', '24c']).code, 0); assert.equal(L(['end', '--ledger', dir, '--stage', '24c']).code, 0); }
  assert.deepEqual(rows(dir).map((r) => r.attempt), [1, 2]);
  const bad = L(['begin', '--ledger', dir, '--stage', '9z9']);
  assert.equal(bad.code, 1); assert.match(bad.err, /not accepted/);
  assert.equal(L(['begin', '--ledger', dir, '--stage', '112ab']).code, 0);
});

test('end without begin: clear error, exit 3, a row flagged unbegun with no time', () => {
  const dir = fresh(join(tmp(), 'ledger'));
  const r = L(['end', '--ledger', dir, '--stage', '23c', '--note', 'forgot']);
  assert.equal(r.code, 3);
  assert.match(r.err, /never begun/); assert.match(r.err, /UNBEGUN/);
  const [row] = rows(dir);
  assert.deepEqual(row.flags, ['unbegun']); assert.equal(row.seconds, null); assert.equal(row.began_at, null); assert.equal(row.attempt, null);
  assert.equal(row.tokens.available, false);
});

test('revisions are strict: rev-begin needs begin and a reason, one open at a time, rev-end needs an open one; end flags an unclosed revision', () => {
  const dir = fresh(join(tmp(), 'ledger'));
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
  const none = L(['register', '--ledger', dir, '--marker', 'mk-x-ledger-0a1b2c3d4e', '--root', work]);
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
  const r = L(['register', '--ledger', dir, '--marker', 'mk-demo-ledger-other-3fa9c21e']);
  assert.equal(r.code, 0, r.err);
  const out = JSON.parse(r.out);
  assert.equal(out.tokens, 'unavailable'); assert.equal(out.registered, null); assert.match(out.reason, /some-other-harness/);
  const cfg = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'));
  assert.equal(cfg.tokens_unavailable.available, false); assert.match(cfg.tokens_unavailable.reason, /no transcript adapter/); assert.ok(cfg.tokens_unavailable.recorded_at);
  assert.deepEqual(cfg.transcripts, []);
  assert.equal(L(['register', '--ledger', dir, '--marker', 'short']).code, 1);          // a bad marker is still refused
});

test('a --ledger path that is not an existing ledger dir and not inside --work is refused; nothing is created (the stray folder of a malformed command)', () => {
  const cwd = tmp(), work = tmp();
  const before = readdirSync(cwd);
  // a flag with no value (zsh did not split "L='node x --ledger $D'"): the tool must not fall back to ./ledger
  const novalue = L(['begin', '--ledger', '--stage', '23a'], { cwd });
  assert.equal(novalue.code, 1); assert.match(novalue.err, /--ledger was given with no value/);
  const nowhere = L(['begin', '--stage', '23a'], { cwd });
  assert.equal(nowhere.code, 1); assert.match(nowhere.err, /say where/);
  const stray = L(['begin', '--ledger', join(cwd, 'my ledger'), '--stage', '23a']);
  assert.equal(stray.code, 1); assert.match(stray.err, /not an existing ledger dir and is not inside --work/);
  assert.equal(L(['begin', '--ledger', join(cwd, 'x'), '--work', work, '--stage', '23a']).code, 1);              // outside the given work folder
  assert.equal(L(['begin', '--work', join(work, 'nope'), '--stage', '23a']).code, 1);                             // a work folder that does not exist
  assert.equal(L(['begin', '--work', work, '--agent', '--stage', '23a']).code, 1);                                // --agent with no name
  assert.equal(L(['begin', '--work', work, '--agent', 'a b', '--stage', '23a']).code, 1);                         // a name with a space
  assert.deepEqual(readdirSync(cwd), before); assert.deepEqual(readdirSync(work), []);
  // allowed: inside --work, an existing ledger dir, and an explicit init of a ledger-named dir
  assert.equal(L(['begin', '--ledger', join(work, 'ledger-x'), '--work', work, '--stage', '23a']).code, 0);
  assert.equal(L(['end', '--ledger', join(work, 'ledger-x'), '--stage', '23a']).code, 0);
});

test('rev-run wraps a command in a live revision, always closes it, returns the command exit code, and records the reason', () => {
  const work = tmp(), dir = join(work, 'ledger-seg01');
  L(['begin', '--work', work, '--agent', 'seg01', '--stage', '23b']);
  const ok = L(['rev-run', '--work', work, '--agent', 'seg01', '--stage', '23b', '--reason', 'fix overlap', '--', 'node', '-e', 'console.log("checked")']);
  assert.equal(ok.code, 0, ok.err); assert.match(ok.out, /checked/);
  const bad = L(['rev-run', '--work', work, '--agent', 'seg01', '--stage', '23b', '--reason', 'second loop', '--', 'node', '-e', 'process.exit(7)']);
  assert.equal(bad.code, 7);                                                                                        // the command's own code
  const missing = L(['rev-run', '--work', work, '--agent', 'seg01', '--stage', '23b', '--reason', 'no such tool', '--', 'no-such-command-xyz']);
  assert.equal(missing.code, 127);
  assert.equal(L(['rev-run', '--work', work, '--agent', 'seg01', '--stage', '23b', '--reason', 'x']).code, 1);       // no command after --
  assert.doesNotMatch(L(['status', '--work', work]).out, /revision open/);                                          // all closed, even after the failure
  L(['end', '--work', work, '--agent', 'seg01', '--stage', '23b']);
  const [row] = rows(dir);
  assert.deepEqual(row.revisions.map((r) => r.reason), ['fix overlap', 'second loop', 'no such tool']);
  assert.ok(!row.flags);                                                                                            // live revisions: no retroactive or unclosed flag
  // a revision already open refuses rev-run and does not run the command
  L(['begin', '--work', work, '--agent', 'seg01', '--stage', '23c']); L(['rev-begin', '--work', work, '--agent', 'seg01', '--stage', '23c', '--reason', 'open one']);
  const blocked = L(['rev-run', '--work', work, '--agent', 'seg01', '--stage', '23c', '--reason', 'nested', '--', 'node', '-e', 'console.log("ran")']);
  assert.equal(blocked.code, 1); assert.doesNotMatch(blocked.out, /ran/);
});

test('rev-begin on a stage that has already ended is recorded against its last attempt with the flag after-end-revision (not refused)', () => {
  const work = tmp(), dir = join(work, 'ledger-seg02');
  L(['begin', '--work', work, '--agent', 'seg02', '--stage', '23b']); L(['end', '--work', work, '--agent', 'seg02', '--stage', '23b']);
  const b = L(['rev-begin', '--work', work, '--agent', 'seg02', '--stage', '23b', '--reason', 'gate G2 fix after the stage closed']);
  assert.equal(b.code, 0, b.err); assert.match(b.err, /after-end-revision/);
  assert.match(L(['status', '--work', work]).out, /OPEN revision on the ended stage 23b/);
  assert.equal(L(['rev-begin', '--work', work, '--agent', 'seg02', '--stage', '23b', '--reason', 'again']).code, 1);   // one at a time
  const e = L(['rev-end', '--work', work, '--agent', 'seg02', '--stage', '23b']);
  assert.equal(e.code, 0, e.err);
  const [row] = rows(dir);
  assert.equal(rows(dir).length, 1);                                                                                  // attached to the existing row, no new row
  assert.equal(row.revisions.length, 1); assert.equal(row.revisions[0].after_end, true); assert.equal(row.revisions[0].reason, 'gate G2 fix after the stage closed');
  assert.ok(row.flags.includes('after-end-revision'));
  assert.doesNotMatch(L(['status', '--work', work]).out, /OPEN revision/);
  // a stage that never ended or began is still refused
  assert.equal(L(['rev-begin', '--work', work, '--agent', 'seg02', '--stage', '23c', '--reason', 'x']).code, 1);
  // rev-run on an ended stage works too, and a later attempt 2 is not confused by it
  assert.equal(L(['rev-run', '--work', work, '--agent', 'seg02', '--stage', '23b', '--reason', 'second', '--', 'node', '-e', '0']).code, 0);
  assert.equal(rows(dir)[0].revisions.length, 2);
  L(['begin', '--work', work, '--agent', 'seg02', '--stage', '23b']); L(['end', '--work', work, '--agent', 'seg02', '--stage', '23b']);
  assert.equal(rows(dir).length, 2); assert.equal(rows(dir)[1].revisions.length, 0);
});

test('register: the marker must hold the ledger dir name and a hex nonce; two matching transcripts are refused with a count unless --newest; the transcript that RAN the marker wins', () => {
  const work = tmp(), dir = join(work, 'ledger-seg01'), proj = join(work, 'proj'), now = Date.now();
  L(['init', '--ledger', dir, '--harness', 'claude-code', '--video', 'rg']);
  const bad1 = L(['register', '--ledger', dir, '--marker', 'mk-demo-without-a-name-0a1b2c3d', '--root', proj]);
  assert.equal(bad1.code, 1); assert.match(bad1.err, /ledger dir's name 'ledger-seg01'/);
  const bad2 = L(['register', '--ledger', dir, '--marker', 'mk-demo-ledger-seg01-notahexnonce', '--root', proj]);
  assert.equal(bad2.code, 1); assert.match(bad2.err, /hex nonce/);
  const marker = 'mk-demo-ledger-seg01-0a1b2c3d';
  // the conductor only SAW the marker (the brief generator's output); the author RAN it
  writeTranscript(join(proj, 'conductor.jsonl'), [{ at: now - 9000, kind: 'prompt', text: `generator printed ${marker}` }, { at: now - 8000, kind: 'assistant', id: 'c0', out: 3, text: `I will pass ${marker} to the author` }]);
  writeTranscript(join(proj, 'author.jsonl'), [{ at: now - 7000, kind: 'assistant', id: 'a1', out: 5, toolUse: ['t1'], toolCmd: `node stage-ledger.mjs register --ledger X --marker ${marker}` }]);
  const one = L(['register', '--ledger', dir, '--marker', marker, '--root', proj]);
  assert.equal(one.code, 0, one.err); assert.equal(JSON.parse(one.out).registered, join(proj, 'author.jsonl')); assert.equal(JSON.parse(one.out).matches, 1);
  // two transcripts that both ran it: ambiguous
  const dir2 = join(work, 'ledger-seg02'), marker2 = 'mk-demo-ledger-seg02-9f8e7d6c';
  L(['init', '--ledger', dir2, '--harness', 'claude-code', '--video', 'rg']);
  writeTranscript(join(proj, 'a.jsonl'), [{ at: now - 6000, kind: 'assistant', id: 'b1', out: 5, toolUse: ['t2'], toolCmd: `register --marker ${marker2}` }]);
  writeTranscript(join(proj, 'b.jsonl'), [{ at: now - 5000, kind: 'assistant', id: 'c1', out: 5, toolUse: ['t3'], toolCmd: `register --marker ${marker2}` }]);
  const amb = L(['register', '--ledger', dir2, '--marker', marker2, '--root', proj]);
  assert.equal(amb.code, 1); assert.match(amb.err, /2 transcripts contain the marker/); assert.match(amb.err, /--newest/);
  assert.deepEqual(JSON.parse(readFileSync(join(dir2, 'config.json'), 'utf8')).transcripts, []);                        // nothing was registered
  const nw = L(['register', '--ledger', dir2, '--marker', marker2, '--root', proj, '--newest']);
  assert.equal(nw.code, 0, nw.err); assert.equal(JSON.parse(nw.out).matches, 2);
  assert.deepEqual(JSON.parse(readFileSync(join(dir2, 'config.json'), 'utf8')).transcripts.length, 1);
});
