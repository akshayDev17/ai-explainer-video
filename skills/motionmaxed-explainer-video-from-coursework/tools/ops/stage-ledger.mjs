#!/usr/bin/env node
// stage-ledger.mjs: the per-stage record of a run (D7, D8): time, tokens, attempts, in-stage revisions with a reason,
// harness and model. Wraps the shared stamp tool (timing) and adds tokens, revisions and flags.
//
//   node stage-ledger.mjs begin     <where> --stage <id> [--note s] [--at <iso>] [--group <row name>]
//   node stage-ledger.mjs rev-begin <where> --stage <id> --reason "<why>" [--at <iso>]
//   node stage-ledger.mjs rev-end   <where> --stage <id> [--at <iso>]
//   node stage-ledger.mjs end       <where> --stage <id> [--note s]
//   node stage-ledger.mjs register  <where> --marker <fresh string, 12+ chars> [--root <dir> ...]   (--root: search only there; default: the registered transcripts' folders, then the harness's transcript folder;
//                                    on a harness with no transcript adapter it records tokens_unavailable in config.json and exits 0)
//   node stage-ledger.mjs status    [<where> | --work <W>]        stages begun and not ended, open revisions
//   node stage-ledger.mjs init      <where> [--label s] [--video s] [--harness s] [--model s]
//
// <where> is one of:   --ledger <dir> (also --dir)   |   --work <W> [--agent <name>]   (W/ledger, or W/ledger-<name>)
//
// Rules the tool enforces so a ledger cannot go quietly wrong:
//  - a stage id is digits then up to two lowercase letters (23b); the shared stamp tool is called with --any-stage-id.
//  - `end` without a `begin` prints an error, records the stage as UNBEGUN (flag 'unbegun', time unknown) and exits 3.
//  - `begin` on a stage that is already open records the earlier attempt as abandoned (flag 'restarted').
//  - a revision is recorded LIVE: rev-begin when the fix loop starts, rev-end when it ends. `--at` records one after
//    the fact and is flagged 'retroactive' everywhere it is reported. `begin --at` likewise flags the stage.
//  - one revision may be open at a time; `end` closes an open revision and flags it 'unclosed'.
//  - the ledger dir's config.json is created on first use: { video, harness, model, label?, transcripts:[] }.
//
// Files in the ledger dir: timing.jsonl and .stamps/ (stamp tool), events.jsonl (begin/rev/end timestamps),
// ledger.jsonl (one row per finished stage attempt), config.json.
import { appendFileSync, readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tokensFor, findTranscriptsByMarker, defaultTranscriptRoots } from './token-reader.mjs';
import { parseArgs, ledgerDirFromArgs, listLedgerDirs, openStages, readJsonl, readJson, readRunJson, workDir, STAMP, STAGE_ID, agentLabel, isMain } from './ops-lib.mjs';

const die = (msg, code = 1) => { console.error('[ledger] ' + msg); process.exit(code); };
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'run';

function loadConfig(dir, a) {
  const f = join(dir, 'config.json');
  const have = readJson(f);
  if (have) return have;
  const runJson = readRunJson(dirname(dir));
  const cfg = {
    video: slug(a.video ?? runJson.name ?? basename(dirname(dir))),
    harness: a.harness ?? runJson.harness ?? (process.env.CLAUDECODE ? 'claude-code' : 'unknown'),
    model: a.model ?? runJson.model ?? null,
    ...(a.label ? { label: String(a.label) } : {}),
    transcripts: [],
  };
  mkdirSync(dir, { recursive: true });
  writeFileSync(f, JSON.stringify(cfg, null, 1) + '\n');
  return cfg;
}

const stampCall = (dir, cfg, cmd, stage, note) =>
  execFileSync('node', [STAMP, cmd, '--out', dir, '--video', cfg.video, '--stage', stage, '--any-stage-id', ...(note ? ['--note', note] : [])], { encoding: 'utf8' });

function parseAt(a) {
  if (a.at === undefined) return null;
  const t = Date.parse(a.at);
  if (!Number.isFinite(t)) die(`--at '${a.at}' is not an ISO time (example 2026-01-31T14:05:00Z)`);
  if (t > Date.now() + 1000) die(`--at ${a.at} is in the future`);
  return t;
}

export function run(argv) {
  const a = parseArgs(argv), cmd = a._[0];
  const usage = 'usage: stage-ledger.mjs <begin|rev-begin|rev-end|end|register|status|init> (--ledger <dir> | --work <W> [--agent <name>]) [--stage <id>] ...';
  if (!cmd) die(usage);
  if (cmd === 'status' && !a.ledger && !a.dir && !a.agent) {
    const dirs = listLedgerDirs(workDir(a));
    if (!dirs.length) die(`no ledger dirs under ${workDir(a)}`);
    for (const d of dirs) statusOf(d);
    return 0;
  }
  const dir = ledgerDirFromArgs(a);
  if (cmd === 'status') { statusOf(dir); return 0; }
  const cfg = loadConfig(dir, a);
  if (cmd === 'init') { console.log(JSON.stringify({ ledger: dir, ...cfg })); return 0; }
  const events = join(dir, 'events.jsonl');
  const nowIso = () => new Date().toISOString();

  if (cmd === 'register') {
    const marker = a.marker;
    if (typeof marker !== 'string' || marker.length < 12) die('--marker <fresh string of 12+ chars> required: put it in the text of this very command (it is recorded in your own transcript), then register');
    if (cfg.harness !== 'claude-code') {                       // no adapter: record that explicitly, exit 0 (this is the normal case on such a harness, not a failure)
      const record = { available: false, reason: `harness '${cfg.harness}' has no transcript adapter`, recorded_at: nowIso() };
      cfg.tokens_unavailable = record;
      writeFileSync(join(dir, 'config.json'), JSON.stringify(cfg, null, 1) + '\n');
      console.log(JSON.stringify({ registered: null, tokens: 'unavailable', reason: record.reason, ledger: dir }));
      return 0;
    }
    const roots = a.multi.root?.length ? a.multi.root.map((r) => resolve(r)) : [...new Set(cfg.transcripts.map((f) => dirname(dirname(f))))].concat(defaultTranscriptRoots());
    const hits = findTranscriptsByMarker(marker, roots);
    if (hits.length === 0) die('no transcript contains the marker; the marker must be in the text of a command you have already run (use this same command once more)');
    if (hits.length > 1) console.error(`[ledger] WARNING: ${hits.length} transcripts contain the marker; using the most recently written one:\n  ` + hits.join('\n  '));
    if (!cfg.transcripts.includes(hits[0])) { cfg.transcripts.push(hits[0]); writeFileSync(join(dir, 'config.json'), JSON.stringify(cfg, null, 1) + '\n'); }
    console.log(JSON.stringify({ registered: hits[0], matches: hits.length, ledger: dir }));
    return 0;
  }

  const stage = a.stage;
  if (typeof stage !== 'string') die(`--stage <id> required. ${usage}`);
  if (!STAGE_ID.test(stage)) die(`stage id '${stage}' is not accepted: use digits then up to two lowercase letters, e.g. 23b (the id table is tools/ops/stages.json)`);
  const mine = () => readJsonl(events).filter((e) => e.stage === stage);
  const log = (e) => appendFileSync(events, JSON.stringify({ stage, ...e }) + '\n');
  const open = () => openStages(dir).find((s) => s.stage === stage);
  const at = parseAt(a);

  if (cmd === 'begin') {
    const restarted = !!open();
    if (restarted) console.error(`[ledger] WARNING: stage ${stage} was already begun at ${open().since} and never ended; that attempt is abandoned (flag 'restarted').`);
    mkdirSync(dir, { recursive: true });
    process.stdout.write(stampCall(dir, cfg, 'begin', stage, a.note));
    if (at) writeFileSync(join(dir, '.stamps', `${cfg.video}.${stage}.start`), String(at));   // the stamp tool's `end` reads this
    log({ ev: 'begin', at: at ? new Date(at).toISOString() : nowIso(), note: a.note ?? null, ...(a.group ? { group: String(a.group) } : {}), ...(at ? { retroactive: true } : {}), ...(restarted ? { restarted: true } : {}) });
    return 0;
  }
  if (cmd === 'rev-begin') {
    if (typeof a.reason !== 'string') die('--reason "<why this revision>" required');
    const o = open();
    if (!o) die(`stage ${stage} is not begun: run begin first`);
    if (o.revOpen) die(`a revision is already open on stage ${stage} since ${o.revOpen.since} ("${o.revOpen.reason}"): run rev-end first`);
    log({ ev: 'rev-begin', at: at ? new Date(at).toISOString() : nowIso(), reason: a.reason, ...(at ? { retroactive: true } : {}) });
    return 0;
  }
  if (cmd === 'rev-end') {
    const o = open();
    if (!o) die(`stage ${stage} is not begun: run begin first`);
    if (!o.revOpen) die(`no revision is open on stage ${stage}: run rev-begin --reason "..." first`);
    log({ ev: 'rev-end', at: at ? new Date(at).toISOString() : nowIso(), ...(at ? { retroactive: true } : {}) });
    return 0;
  }
  if (cmd !== 'end') die(`unknown command ${cmd}. ${usage}`);

  // ---- end -------------------------------------------------------------------------------------------------------
  const endAt = nowIso();
  const marker = join(dir, '.stamps', `${cfg.video}.${stage}.start`);
  const ledgerFile = join(dir, 'ledger.jsonl');
  if (!existsSync(marker) || !open()) {
    const row = { stage, attempt: null, seconds: null, began_at: null, ended_at: endAt, note: a.note ?? null, harness: cfg.harness, model: 'unavailable',
      tokens: { available: false, reason: 'stage was never begun, so there is no window to read' }, revisions: [], flags: ['unbegun'] };
    mkdirSync(dir, { recursive: true });
    log({ ev: 'end-unbegun', at: endAt });
    appendFileSync(ledgerFile, JSON.stringify(row) + '\n');
    console.error(`[ledger] ERROR: stage ${stage} was never begun in ${dir} (no begin was recorded). Recorded as UNBEGUN: its time and tokens are unknown and it counts as no work in the report.`);
    console.error(`[ledger] Run 'begin' at the START of every stage. If you know when it started, repeat: begin --stage ${stage} --at <iso> then end (that attempt is flagged retroactive).`);
    return 3;
  }
  process.stdout.write(stampCall(dir, cfg, 'end', stage, a.note));
  log({ ev: 'end', at: endAt });
  const stampRows = readJsonl(join(dir, 'timing.jsonl')).filter((r) => r.video === cfg.video && r.stage === stage);
  const stampRow = stampRows[stampRows.length - 1];
  const ev = mine();
  const lastEnd = ev.map((e) => e.ev).lastIndexOf('end');
  const lastBeginIdx = ev.slice(0, lastEnd).map((e) => e.ev).lastIndexOf('begin');
  const attemptEv = ev.slice(lastBeginIdx, lastEnd + 1);
  const begin = attemptEv[0];
  const beginAt = begin.at;
  const flags = [];
  if (begin.retroactive) flags.push('retroactive-begin');
  if (begin.restarted) flags.push('restarted');
  const revisions = [];
  for (let i = 0; i < attemptEv.length; i++) {
    const e = attemptEv[i];
    if (e.ev !== 'rev-begin') continue;
    const closeIdx = attemptEv.findIndex((x, j) => j > i && (x.ev === 'rev-end' || x.ev === 'rev-begin' || x.ev === 'end'));
    const close = attemptEv[closeIdx];
    const unclosed = close.ev !== 'rev-end';
    const tok = tokensFor({ harness: cfg.harness, files: cfg.transcripts, fromIso: e.at, toIso: close.at });
    revisions.push({ n: revisions.length + 1, reason: e.reason, from: e.at, to: close.at, ...(e.retroactive || close.retroactive ? { retroactive: true } : {}), ...(unclosed ? { unclosed: true } : {}), tokens: tok });
  }
  if (revisions.some((r) => r.unclosed)) flags.push('unclosed-revision');
  const tokens = tokensFor({ harness: cfg.harness, files: cfg.transcripts, fromIso: beginAt, toIso: endAt });
  const out = {
    stage, attempt: stampRow.attempt, seconds: stampRow.seconds, began_at: beginAt, ended_at: endAt, note: a.note ?? begin.note ?? stampRow.note,
    ...(a.group || begin.group ? { group: String(a.group ?? begin.group) } : {}),
    harness: cfg.harness, model: tokens.available ? tokens.models.join('+') : 'unavailable', tokens, revisions, ...(flags.length ? { flags } : {}),
  };
  appendFileSync(ledgerFile, JSON.stringify(out) + '\n');
  console.log(JSON.stringify(out));
  return 0;
}

function statusOf(dir) {
  const cfg = readJson(join(dir, 'config.json'), {});
  const rows = readJsonl(join(dir, 'ledger.jsonl'));
  const op = openStages(dir);
  console.log(`${basename(dir)} (${agentLabel(dir)}): ${rows.length} finished stage row(s); transcripts registered: ${(cfg.transcripts ?? []).length}`);
  for (const r of rows.filter((r) => r.flags?.includes('unbegun'))) console.log(`  UNBEGUN stage ${r.stage} ended ${r.ended_at}: no time recorded`);
  for (const s of op) console.log(`  OPEN stage ${s.stage} since ${s.since}${s.note ? ` (${s.note})` : ''}${s.revOpen ? `; revision open since ${s.revOpen.since}: ${s.revOpen.reason}` : ''}`);
  if (!op.length) console.log('  no open stage');
}

if (isMain(import.meta.url)) process.exit(run(process.argv.slice(2)));
