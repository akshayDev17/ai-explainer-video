// PROTOTYPE - throwaway (spike/tracer-1). Never merged.
// Stage ledger (D11, D12, D13): wraps tools/stamp.mjs and adds tokens, harness, model,
// per stage attempt and per in-stage revision (with a reason).
//
//   node stage-ledger.mjs begin    --dir <ledgerDir> --stage <id> [--note s]
//   node stage-ledger.mjs rev-begin --dir <ledgerDir> --stage <id> --reason "<why>"
//   node stage-ledger.mjs rev-end   --dir <ledgerDir> --stage <id>
//   node stage-ledger.mjs begin --at <iso> ...   (SPIKE CHANGE 8a: begin at an earlier time; the begin event is flagged retroactive)
//   node stage-ledger.mjs register --dir <ledgerDir> --stage <id> --marker <string>   (SPIKE CHANGE 8a: find THIS agent's
//        transcript by the marker string it put in its first ledger call, and append it to config.json transcripts)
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
import { readTokens, findTranscriptsByMarker } from './token-reader.mjs';
import { homedir } from 'node:os';
import { writeFileSync } from 'node:fs';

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

if (cmd === 'begin') {
  process.stdout.write(stamp('begin'));
  // --at: the stamp marker (read by stamp.mjs `end`) is rewritten to the earlier time
  if (g('at')) writeFileSync(join(dir, '.stamps', `${cfg.video}.${stage}.start`), String(Date.parse(g('at'))));
  log({ ev: 'begin', at: g('at') ? g('at') : isoReal(), note: g('note') ?? null });
}
else if (cmd === 'register') {
  const marker = g('marker');
  if (!marker || marker.length < 12) { console.error('--marker <fresh string of 12+ chars> required'); process.exit(1); }
  const roots = [...new Set(cfg.transcripts.map((f) => dirname(dirname(f))))].concat(join(homedir(), '.claude/projects'));
  const hits = findTranscriptsByMarker(marker, roots);
  if (hits.length === 0) { console.error('no transcript contains the marker; put it in the text of a ledger call first'); process.exit(1); }
  if (hits.length > 1) console.error(`WARNING: ${hits.length} transcripts contain the marker; using the most recently written one:\n  ` + hits.join('\n  '));
  if (!cfg.transcripts.includes(hits[0])) { cfg.transcripts.push(hits[0]); writeFileSync(join(dir, 'config.json'), JSON.stringify(cfg, null, 1)); }
  console.log(JSON.stringify({ registered: hits[0], matches: hits.length }));
}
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
