import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { loadLedgers, measureLedgers } from '../../tools/ops/stage-report.mjs';
import { tmp, writeTranscript, writeLedger, ops } from './helpers.mjs';

const T = Date.parse('2026-03-01T10:00:00Z');
// A stage window of 60 s with hand-computable parts:
//   m1 is written as two lines (a thinking block at +8, the tool_use at +10): model 8 + 2 = 10
//   tool_result at +25: tool 15
//   m2 at +30: model 5;  a typed prompt at +32: other 2;  m3 at +40 with a tool_use: model 8
//   the window ends at +60 while that tool call runs: tool tail 20
// so model 23, tool 35, other 2 = 60; output tokens 100 + 50 + 25 = 175, thinking 40 + 10 + 5 = 55, 2 tool calls.
const lines = (off, prefix = '') => [
  { at: T + off + 8000, kind: 'assistant', id: prefix + 'm1', out: 100, think: 40 },
  { at: T + off + 10000, kind: 'assistant', id: prefix + 'm1', out: 100, think: 40, toolUse: [prefix + 'A'] },
  { at: T + off + 25000, kind: 'tool_result', resultFor: [prefix + 'A'] },
  { at: T + off + 30000, kind: 'assistant', id: prefix + 'm2', out: 50, think: 10 },
  { at: T + off + 32000, kind: 'prompt' },
  { at: T + off + 40000, kind: 'assistant', id: prefix + 'm3', out: 25, think: 5, toolUse: [prefix + 'B'] },
];

test('model, tool and other seconds and thinking tokens match the hand computation, and partition the window', () => {
  const work = tmp(), tr = join(work, 't.jsonl');
  writeTranscript(tr, lines(0));
  writeLedger(join(work, 'ledger'), { transcripts: [tr] }, [{ stage: '20a', began: T, ended: T + 60000 }]);
  const [r] = measureLedgers(loadLedgers([join(work, 'ledger')]));
  assert.equal(r.available, true);
  assert.equal(r.wall, 60); assert.equal(r.model, 23); assert.equal(r.tool, 35); assert.equal(r.other, 2);
  assert.equal(r.balanced, true);
  assert.equal(r.output, 175); assert.equal(r.thinking, 55); assert.equal(r.toolCalls, 2); assert.equal(r.messages, 3);
});

test('many ledger dirs merge, each measured against its OWN transcripts; a dir with none is unavailable, not borrowed from a neighbour', () => {
  const work = tmp(), a = join(work, 'a.jsonl'), b = join(work, 'b.jsonl');
  writeTranscript(a, lines(0, 'a'));
  writeTranscript(b, lines(0, 'b').map((l) => (l.out ? { ...l, out: l.out * 2 } : l)));     // same window, different agent
  writeLedger(join(work, 'ledger-seg01'), { transcripts: [a] }, [{ stage: '23a', began: T, ended: T + 60000 }]);
  writeLedger(join(work, 'ledger-seg02'), { transcripts: [b] }, [{ stage: '23a', began: T, ended: T + 60000 }]);
  writeLedger(join(work, 'ledger-seg03'), { transcripts: [] }, [{ stage: '23a', began: T, ended: T + 60000 }]);
  const rows = measureLedgers(loadLedgers([join(work, 'ledger-seg01'), join(work, 'ledger-seg02'), join(work, 'ledger-seg03')]));
  const by = Object.fromEntries(rows.map((r) => [r.dirName, r]));
  assert.equal(by['ledger-seg01'].output, 175); assert.equal(by['ledger-seg02'].output, 350);
  assert.equal(by['ledger-seg03'].available, false); assert.match(by['ledger-seg03'].reason, /no assistant\/user message/);
});

test('an unbegun row and a row of a harness with no adapter are unavailable and say why; the CLI prints one table over several dirs', () => {
  const work = tmp(), tr = join(work, 't.jsonl');
  writeTranscript(tr, lines(0));
  writeLedger(join(work, 'ledger'), { transcripts: [tr] }, [{ stage: '20a', began: T, ended: T + 60000 }, { stage: '23c', began: T, ended: T, flags: ['unbegun'] }]);
  writeLedger(join(work, 'ledger-x'), { harness: 'other', transcripts: [tr] }, [{ stage: '22a', began: T, ended: T + 60000 }]);
  const rows = measureLedgers(loadLedgers([join(work, 'ledger'), join(work, 'ledger-x')]));
  assert.equal(rows.find((r) => r.stage === '23c').unbegun, true);
  assert.match(rows.find((r) => r.dirName === 'ledger-x').reason, /no transcript adapter for harness 'other'/);
  const cli = ops('stage-report.mjs', ['--work', work]);
  assert.equal(cli.code, 0, cli.err);
  assert.match(cli.out, /\| ledger \| 20a \| 1 \| 60\.0 \| 23\.0 \| 35\.0 \| 2\.0 \|/);
  assert.match(cli.out, /ledger-x \| 22a/); assert.match(cli.out, /UNBEGUN/);
});
