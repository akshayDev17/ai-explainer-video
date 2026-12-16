import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { ops, tmp, OPS } from './helpers.mjs';

const L = (args) => ops('stage-ledger.mjs', args);
const POOL = (args) => ops('pool.mjs', args);
const mkWork = () => { const w = tmp('pool-'); writeFileSync(join(w, 'RUN.json'), JSON.stringify({ name: 'pt', harness: 'other' })); return w; };
const begin = (w, n, stage = '23a') => L(['begin', '--work', w, '--agent', `seg${String(n).padStart(2, '0')}`, '--stage', stage]);
const end = (w, n, stage) => L(['end', '--work', w, '--agent', `seg${String(n).padStart(2, '0')}`, '--stage', stage]);

test('six authors start, the seventh is refused with exit 4 and nothing is written for it', () => {
  const w = mkWork();
  for (let n = 1; n <= 6; n++) assert.equal(begin(w, n).code, 0, `author ${n}`);
  const r = begin(w, 7);
  assert.equal(r.code, 4); assert.match(r.err, /POOL FULL: 6 of 6/); assert.match(r.err, /pool full, ledger-seg07 not started/);
  assert.throws(() => readFileSync(join(w, 'ledger-seg07', 'events.jsonl')));
  assert.match(POOL(['status', '--work', w]).out, /6 of 6/);
});

test('an active author moving between its stages is never refused; a slot frees only when 23c ends', () => {
  const w = mkWork();
  for (let n = 1; n <= 6; n++) begin(w, n);
  assert.equal(end(w, 1, '23a').code, 0);
  assert.equal(begin(w, 1, '23b').code, 0);                       // seg01 holds its slot between stages
  assert.equal(begin(w, 7).code, 4);
  assert.equal(end(w, 1, '23b').code, 0); assert.equal(begin(w, 1, '23c').code, 0);
  assert.equal(begin(w, 7).code, 4);                              // 23c open: still holds
  assert.equal(end(w, 1, '23c').code, 0);
  assert.equal(begin(w, 7).code, 0);                              // now the slot is free
  assert.equal(begin(w, 8).code, 4);
});

test('a redo after 23c claims a slot again, and is refused when the pool is full', () => {
  const w = mkWork();
  begin(w, 1); end(w, 1, '23a'); begin(w, 1, '23c'); end(w, 1, '23c');
  for (let n = 2; n <= 7; n++) assert.equal(begin(w, n).code, 0);
  assert.equal(begin(w, 1).code, 4);
});

test('release frees the slot of a dead author; the released author must begin again', () => {
  const w = mkWork();
  for (let n = 1; n <= 6; n++) begin(w, n);
  assert.equal(POOL(['release', '--work', w, '--agent', 'seg03']).code, 2);        // a reason is required
  assert.equal(POOL(['release', '--work', w, '--agent', 'seg03', '--reason', 'agent died']).code, 0);
  assert.equal(begin(w, 7).code, 0);
  assert.equal(begin(w, 3).code, 4);
});

test('there is no flag that skips the check, and the conductor ledger and non-scene stages are not counted', () => {
  const w = mkWork();
  for (let n = 1; n <= 6; n++) begin(w, n);
  const r = L(['begin', '--work', w, '--agent', 'seg07', '--stage', '23a', '--no-pool-check']);
  assert.equal(r.code, 4);
  assert.equal(L(['begin', '--work', w, '--stage', '22a']).code, 0);                // the conductor's own ledger
  assert.equal(L(['begin', '--work', w, '--agent', 'script', '--stage', '20a']).code, 0);
});

test('seven authors starting at the same moment: exactly six start', async () => {
  const w = mkWork();
  const run = (n) => new Promise((res) => {
    const p = spawn('node', [join(OPS, 'stage-ledger.mjs'), 'begin', '--work', w, '--agent', `seg0${n}`, '--stage', '23a']);
    p.on('close', (code) => res(code));
  });
  const codes = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(run));
  assert.equal(codes.filter((c) => c === 0).length, 6, JSON.stringify(codes));
  assert.equal(codes.filter((c) => c === 4).length, 1, JSON.stringify(codes));
});
