import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { node, ops, tmp, stubSkill, beatsFixture, writeLedger } from './helpers.mjs';

const T = Date.parse('2026-03-01T10:00:00Z'), S = 1000;

function run() {
  const stub = stubSkill(), work = join(tmp(), 'run');
  node(join(stub.ops, 'init-work.mjs'), ['--work', work, '--name', 'handoff-demo']);
  writeFileSync(join(work, 'audio', 'beats-input.json'), JSON.stringify(beatsFixture(['h-01', 'h-02'])));
  writeFileSync(join(work, 'audio', 'script.json'), '{}'); writeFileSync(join(work, 'audio', 'narration.wav'), 'x'); writeFileSync(join(work, 'audio', 'beats.js'), 'x');
  mkdirSync(join(work, 'script'), { recursive: true }); writeFileSync(join(work, 'script', 'narration.txt'), 'x'); writeFileSync(join(work, 'script', 'trace-table.md'), 'x');
  writeLedger(join(work, 'ledger-script'), {}, [{ stage: '20a', began: T, ended: T + 100 * S, note: 'script done' }]);
  writeLedger(join(work, 'ledger-audio'), {}, [{ stage: '22a', began: T + 110 * S, ended: T + 150 * S }, { stage: '22b', began: T + 151 * S, ended: T + 200 * S }]);
  // segment 1 finished, segment 2 only through its storyboard
  writeLedger(join(work, 'ledger-seg01'), { label: 'h-01' }, ['23a', '23b', '23c'].map((stage, k) => ({ stage, began: T + (210 + k * 60) * S, ended: T + (270 + k * 60) * S })));
  writeLedger(join(work, 'ledger-seg02'), { label: 'h-02' }, [{ stage: '23a', began: T + 210 * S, ended: T + 280 * S }]);
  mkdirSync(join(work, 'scenes', 'h-01'), { recursive: true });
  for (const f of ['index.html', 'storyboard.md', 'checks-output.txt', 'component-log.md', 'gate-flags.md', 'review-notes.md', 'scene-trace.md', 'metrics.md', 'review-contact-sheet.png']) writeFileSync(join(work, 'scenes', 'h-01', f), 'x');
  mkdirSync(join(work, 'scenes', 'h-02'), { recursive: true }); writeFileSync(join(work, 'scenes', 'h-02', 'storyboard.md'), 'x');
  return { stub, work };
}

test('HANDOFF.md: stages done with times, segment states, what is next, what is open, transcripts', () => {
  const { stub, work } = run();
  writeFileSync(join(work, 'ledger-seg02', 'events.jsonl'), JSON.stringify({ stage: '23b', ev: 'begin', at: new Date(T + 280 * S).toISOString(), note: 'build' }) + '\n');
  writeFileSync(join(work, 'HANDOFF-notes.md'), 'Remember: the look uses amber for the kernel only.\n');
  const r = node(join(stub.ops, 'handoff.mjs'), ['--work', work]);
  assert.equal(r.code, 0, r.err);
  const md = readFileSync(join(work, 'HANDOFF.md'), 'utf8');
  assert.match(md, /^# HANDOFF: handoff-demo/);
  assert.match(md, /\| ledger-script \| 20a \| script \| 1 \| 10:00:00 \| 10:01:40 \| 100\.0 \|/);
  assert.match(md, /\| h-01 \| 10 \| 9 \| ledger-seg01 \| 23a,23b,23c \| FINISHED \|/);
  assert.match(md, /\| h-02 \| 11 \| 1 \| ledger-seg02 \| 23a \| IN PROGRESS \| index\.html, checks-output\.txt/);
  assert.match(md, /\*\*Next: stage 23\* \(scene\)\.\*\*/);
  assert.match(md, /Segments still to author: h-02/);
  assert.match(md, /stage 23b in ledger-seg02 was begun at .* and never ended/);
  assert.match(md, /segment h-02 is in progress/);
  assert.match(md, /Remember: the look uses amber for the kernel only\./);
  assert.match(md, /None registered/);
  assert.ok(!md.includes('{{'));
});

test('next stage moves on when every segment has a finished review; a done stage whose files are gone is listed as open', () => {
  const { stub, work } = run();
  writeLedger(join(work, 'ledger-seg02'), { label: 'h-02' }, ['23a', '23b', '23c'].map((stage, k) => ({ stage, began: T + (210 + k * 60) * S, ended: T + (270 + k * 60) * S })));
  writeFileSync(join(work, 'ledger-seg02', 'events.jsonl'), '');
  for (const f of ['index.html', 'checks-output.txt', 'component-log.md', 'gate-flags.md', 'review-notes.md', 'scene-trace.md', 'metrics.md', 'review-contact-sheet.png']) writeFileSync(join(work, 'scenes', 'h-02', f), 'x');
  rmSync(join(work, 'audio', 'beats.js'));
  const md = ops('handoff.mjs', ['--work', work, '--stdout']).out;
  assert.match(md, /\*\*Next: stage 24a \(render\)\.\*\*/);
  assert.match(md, /stage 22b \(alignment\) is done in the ledger but audio\/beats\.js is missing/);
});

test('an unbegun end and a missing transcript show up as open items', () => {
  const { work } = run();
  writeLedger(join(work, 'ledger-render'), { transcripts: [join(work, 'gone.jsonl')] }, [{ stage: '24a', began: T, ended: T, flags: ['unbegun'] }]);
  const md = ops('handoff.mjs', ['--work', work, '--stdout']).out;
  assert.match(md, /stage 24a in ledger-render ended with no begin \(UNBEGUN\)/);
  assert.match(md, /registered transcript of ledger-render is missing/);
});

test('a record file that is still the new-scene stub counts as missing', () => {
  const { work } = run();
  writeFileSync(join(work, 'scenes', 'h-01', 'metrics.md'), '<!-- new-scene stub: replace this file -->\n# Metrics\n');
  const md = ops('handoff.mjs', ['--work', work, '--stdout']).out;
  assert.match(md, /\| h-01 \| 10 \| 9 \| ledger-seg01 \| 23a,23b,23c \| IN PROGRESS \| metrics\.md \(still the new-scene stub\)/);
  assert.match(md, /segment h-01 is in progress: missing metrics\.md \(still the new-scene stub\)/);
});
