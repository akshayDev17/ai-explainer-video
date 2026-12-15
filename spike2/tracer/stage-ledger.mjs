// PROTOTYPE - throwaway (spike/tracer-1). Never merged.
// Stage ledger (D11, D12, D13): wraps tools/stamp.mjs and adds tokens, harness, model,
// per stage attempt and per in-stage revision (with a reason).
//
//   node stage-ledger.mjs begin    --dir <ledgerDir> --stage <id> [--note s]
//   node stage-ledger.mjs rev-begin --dir <ledgerDir> --stage <id> --reason "<why>"
//   node stage-ledger.mjs rev-end   --dir <ledgerDir> --stage <id>
//   (rev-begin/rev-end accept --at <iso> to record a revision after the fact; the entry is flagged retroactive)
//   node stage-ledger.mjs end      --dir <ledgerDir> --stage <id> [--note s]
//
// <ledgerDir>/config.json: { video, harness, transcripts:[...] }
// Files: timing.jsonl (written by stamp.mjs), events.jsonl (begin/rev/end timestamps),
//        ledger.jsonl (one row per stage attempt: time, tokens, harness, model, revisions).
import { appendFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readTokens } from './token-reader.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const STAMP = join(here, '../../skills/explainer-video-from-coursework/tools/stamp.mjs');
const a = process.argv.slice(2), cmd = a[0];
const g = (n, d) => { const i = a.indexOf('--' + n); return i === -1 ? d : a[i + 1]; };
const dir = g('dir'), stage = g('stage');
if (!cmd || !dir || !stage) { console.error('usage: stage-ledger.mjs <begin|rev-begin|rev-end|end> --dir D --stage S'); process.exit(1); }
const cfg = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'));
const events = join(dir, 'events.jsonl');
const nowIso = () => g('at') ?? new Date().toISOString();   // --at only for retroactive revision entries (flagged)
const isoReal = () => new Date().toISOString();
const log = (e) => appendFileSync(events, JSON.stringify({ stage, ...e, ...(g('at') ? { retroactive: true } : {}) }) + '\n');
const stamp = (c) => execFileSync('node', [STAMP, c, '--out', dir, '--video', cfg.video, '--stage', stage, ...(g('note') ? ['--note', g('note')] : [])], { encoding: 'utf8' });
const tokensFor = (fromIso, toIso) => readTokens({ files: cfg.transcripts, fromIso, toIso });

if (cmd === 'begin') { process.stdout.write(stamp('begin')); log({ ev: 'begin', at: isoReal(), note: g('note') ?? null }); }
else if (cmd === 'rev-begin') { if (!g('reason')) { console.error('--reason required'); process.exit(1); } log({ ev: 'rev-begin', at: nowIso(), reason: g('reason') }); }
else if (cmd === 'rev-end') log({ ev: 'rev-end', at: nowIso() });
else if (cmd === 'end') {
  const endAt = isoReal();
  process.stdout.write(stamp('end'));
  log({ ev: 'end', at: endAt });
  const stampRows = readFileSync(join(dir, 'timing.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
    .filter((r) => r.video === cfg.video && r.stage === stage);
  const row = stampRows[stampRows.length - 1];
  // this attempt's events: from the last `begin` for this stage onward
  const ev = readFileSync(events, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.stage === stage);
  const lastBegin = ev.map((e) => e.ev).lastIndexOf('begin');
  const mine = ev.slice(lastBegin);
  const beginAt = mine[0].at;
  const revisions = [];
  for (let i = 0; i < mine.length; i++) {
    if (mine[i].ev !== 'rev-begin') continue;
    const close = mine.slice(i + 1).find((e) => e.ev === 'rev-end' || e.ev === 'end');
    const t = tokensFor(mine[i].at, close.at);
    revisions.push({ n: revisions.length + 1, reason: mine[i].reason, from: mine[i].at, to: close.at, ...(mine[i].retroactive ? { retroactive: true } : {}), tokens: t });
  }
  const tokens = tokensFor(beginAt, endAt);
  const out = {
    stage, attempt: row.attempt, seconds: row.seconds, began_at: beginAt, ended_at: endAt, note: g('note') ?? mine[0].note ?? row.note,
    harness: cfg.harness, model: tokens.available ? tokens.models.join('+') : 'unavailable',
    tokens, revisions,
  };
  appendFileSync(join(dir, 'ledger.jsonl'), JSON.stringify(out) + '\n');
  console.log(JSON.stringify(out));
} else { console.error('unknown command ' + cmd); process.exit(1); }
