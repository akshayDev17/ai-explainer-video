import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { buildReport, renderMarkdown, criticalPath } from '../../tools/ops/run-report.mjs';
import { listLedgerDirs } from '../../tools/ops/ops-lib.mjs';
import { tmp, writeTranscript, writeLedger, ops } from './helpers.mjs';

const T = Date.parse('2026-03-01T10:00:00Z'), S = 1000;
// six parallel scene authors of different lengths (100 .. 600 s), each with three consecutive stages, preceded by a script stage and a gap
function parallelRun() {
  const work = tmp();
  writeLedger(join(work, 'ledger'), {}, [{ stage: '20a', began: T - 300 * S, ended: T - 100 * S }]);        // 200 s, then a 100 s gap
  [100, 200, 300, 400, 500, 600].forEach((len, i) => {
    const third = (len * S) / 3, nn = String(i + 1).padStart(2, '0');
    writeLedger(join(work, `ledger-seg${nn}`), { label: `v-${nn}` }, ['23a', '23b', '23c'].map((stage, k) => ({ stage, began: T + k * third, ended: T + (k + 1) * third })));
  });
  return work;
}
const report = (work, extra = {}) => buildReport({ work, runJson: {}, dirs: listLedgerDirs(work), ...extra });

test('six parallel stages of different lengths: elapsed is the longest, summed is the sum, span includes the gap', () => {
  const rep = report(parallelRun()), t = rep.totals;
  assert.equal(t.summed, 200 + 2100);                 // 20a + 100+200+300+400+500+600
  assert.equal(t.elapsed, 200 + 600);                 // the script, then the scenes counted once: the longest is 600
  assert.equal(t.span, 300 + 600);                    // first begin (script) to last end (the 600 s author)
  assert.equal(t.span - t.elapsed, 100);              // the gap nobody recorded
  assert.equal(t.critical.seconds, 200 + 600);        // the busiest agent of the parallel stretch
});

test('rows: one per stage group, each scene segment merges its 23a, 23b and 23c, in order of start', () => {
  const rep = report(parallelRun());
  assert.deepEqual(rep.groups.map((g) => g.group), ['script', ...[1, 2, 3, 4, 5, 6].map((i) => `scene v-0${i}`)]);
  const seg4 = rep.groups.find((g) => g.group === 'scene v-04');
  assert.equal(seg4.stages, 3); assert.equal(seg4.agentS, 400); assert.equal(seg4.startS, 300); assert.equal(seg4.endS, 700);
  assert.equal(rep.groups.reduce((s, g) => s + g.agentS, 0), rep.totals.summed);
});

test('groups from RUN.json override the inferred rows (a matcher is a stage glob or "<dir glob>:<stage glob>")', () => {
  const work = parallelRun();
  const groups = { planning: ['20a'], 'authors A': ['ledger-seg01:23*', 'ledger-seg02:23*', 'ledger-seg03:23*'], 'authors B': ['ledger-seg04:*', 'ledger-seg05:*', 'ledger-seg06:*'] };
  const rep = buildReport({ work, runJson: { groups }, dirs: listLedgerDirs(work) });
  assert.deepEqual(rep.groups.map((g) => [g.group, g.stages, g.agentS]), [['planning', 1, 200], ['authors A', 9, 600], ['authors B', 9, 1500]]);
});

test('overlapping windows inside one agent are counted once in the union; touching stages of one agent form one lane in the critical path', () => {
  const rows = [
    { dirName: 'a', beganMs: 0, endedMs: 10000 }, { dirName: 'a', beganMs: 10100, endedMs: 20000 },      // 0.1 s apart: contiguous
    { dirName: 'b', beganMs: 5000, endedMs: 12000 },
  ];
  const c = criticalPath(rows);
  assert.equal(c.parts.length, 1); assert.equal(c.parts[0].lane, 'a'); assert.equal(Math.round(c.seconds * 10) / 10, 19.9);
});

test('all-in tokens: whole life of every registered transcript, including messages before the first stage', () => {
  const work = tmp(), tr = join(work, 't.jsonl');
  writeTranscript(tr, [
    { at: T - 50 * S, kind: 'assistant', id: 'read', in: 1, out: 11, cw: 100, cr: 1000 },      // reading before the stage
    { at: T + 5 * S, kind: 'assistant', id: 'in-stage', in: 2, out: 22, cw: 200, cr: 2000 },
  ]);
  writeLedger(join(work, 'ledger'), { transcripts: [tr] }, [{ stage: '20a', began: T, ended: T + 10 * S }]);
  const rep = report(work), t = rep.totals;
  assert.equal(t.allIn.messages, 2); assert.equal(t.allIn.output_tokens, 33); assert.equal(t.allInTotal, 3 + 33 + 300 + 3000);
  assert.equal(rep.groups[0].output, 22);                                                    // the stage row counts only its own window
  assert.equal(report(work, { tokensSince: new Date(T).toISOString() }).totals.allIn.output_tokens, 22);
});

test('wall clock from invocation to the finished video is its own number, and the report labels all of them', () => {
  const work = parallelRun();
  const start = new Date(T - 400 * S).toISOString(), end = new Date(T + 700 * S).toISOString();
  const rep = report(work, { started: start, ended: end, videoSeconds: 120 }), t = rep.totals;
  assert.equal(t.wall, 1100);
  const md = renderMarkdown(rep);
  for (const label of ['(a) Agent work summed', '(b) Elapsed, all stage windows counted once', '(c) Clock span', '(d) Critical path', '(e) All-in tokens', '(f) Wall clock from invocation to finished video']) assert.ok(md.includes(label), label);
  assert.match(md, /DOUBLE COUNTS parallel work/);
  assert.match(md, /6\.5 s of finished video per wall-clock minute/);          // 120 s / (1100 s / 60)
  const noEnd = renderMarkdown(report(work));
  assert.match(noEnd, /\(f\) Wall clock from invocation to finished video: not computed/);
});

test('flags: an unbegun row, a restarted stage and an open stage are listed and not counted as work', () => {
  const work = tmp();
  writeLedger(join(work, 'ledger'), {}, [{ stage: '20a', began: T, ended: T + 10 * S, flags: ['restarted'] }, { stage: '22a', began: T, ended: T, flags: ['unbegun'] }]);
  const rep = report(work);
  assert.equal(rep.totals.summed, 10);
  const text = rep.flags.join('\n');
  assert.match(text, /UNBEGUN: ledger stage 22a/); assert.match(text, /RESTARTED: ledger stage 20a/);
});

test('the CLI prints the table and --json the numbers', () => {
  const work = parallelRun();
  const md = ops('run-report.mjs', ['--work', work, '--started', new Date(T - 400 * S).toISOString(), '--ended', new Date(T + 700 * S).toISOString()]);
  assert.equal(md.code, 0, md.err); assert.match(md.out, /\| scene v-06 \|/); assert.match(md.out, /1,100\.0 s/);
  const js = JSON.parse(ops('run-report.mjs', ['--work', work, '--json']).out);
  assert.equal(js.totals.summed, 2300);
});
