// ops-lib.mjs: the few things every ops tool needs: where the skill is (from this file's location), the shared
// stamp tool, argument parsing, the work folder's ledger directories, RUN.json, and which report row a ledger row
// belongs to. No state; every function takes its input and returns its output.
import { readFileSync, existsSync, readdirSync, statSync, realpathSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const SKILL_ROOT = resolve(HERE, '../..');                                   // tools/ops -> tools -> skill root
export const SHARED_TOOLS = resolve(HERE, '../../../explainer-video-from-coursework/tools');   // D35/D46: shared pipeline tools
export const STAMP = join(SHARED_TOOLS, 'stamp.mjs');
export const STAGE_ID = /^[0-9]+[a-z]{0,2}$/;      // the shared stamp tool's pattern (--any-stage-id)

// --flag value, --flag (true when last or followed by another --flag), repeated --flag collects into `multi`; bare words go to `_`.
export function parseArgs(argv) {
  const flags = {}, multi = {}, _ = [];
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (!x.startsWith('--')) { _.push(x); continue; }
    const k = x.slice(2), nxt = argv[i + 1];
    const v = nxt === undefined || nxt.startsWith('--') ? true : (i++, nxt);
    flags[k] = v; (multi[k] ??= []).push(v);
  }
  return { ...flags, _, multi };
}

// true when this module is the entry point of the process (symlinks resolved)
export const isMain = (metaUrl) => { try { return realpathSync(fileURLToPath(metaUrl)) === realpathSync(process.argv[1]); } catch { return false; } };

export const readJsonl = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
export const readJson = (f, dflt = null) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return dflt; } };

export const workDir = (args) => resolve(typeof args.work === 'string' ? args.work : process.cwd());
export const readRunJson = (work) => readJson(join(work, 'RUN.json'), {}) ?? {};

// Ledger dirs of a work folder: <work>/ledger first, then <work>/ledger-<agent> sorted by name.
export function listLedgerDirs(work) {
  let names; try { names = readdirSync(work); } catch { return []; }
  const ok = (n) => (n === 'ledger' || n.startsWith('ledger-')) && statSync(join(work, n)).isDirectory()
    && (existsSync(join(work, n, 'config.json')) || existsSync(join(work, n, 'ledger.jsonl')));
  return names.filter(ok).sort((a, b) => (a === 'ledger' ? -1 : b === 'ledger' ? 1 : a.localeCompare(b))).map((n) => join(work, n));
}

// Which ledger dir a command works on: --dir D | --ledger D | --work W --agent A (W/ledger-A) | --work W (W/ledger).
export function ledgerDirFromArgs(args) {
  const direct = typeof args.dir === 'string' ? args.dir : typeof args.ledger === 'string' ? args.ledger : null;
  if (direct) return resolve(direct);
  const work = workDir(args);
  return join(work, typeof args.agent === 'string' ? `ledger-${args.agent}` : 'ledger');
}

// A directory that already is a ledger dir (the ledger tool or a brief generator made it).
export const isLedgerDir = (d) => ['config.json', 'ledger.jsonl', 'events.jsonl'].some((f) => existsSync(join(d, f)));

// <work>/ledger-seg01 -> 'seg01'; <work>/ledger -> 'main'
export const agentLabel = (dir) => basename(dir).replace(/^ledger-?/, '') || 'main';

const globRe = (g) => new RegExp('^' + g.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');

export const loadStages = () => readJson(join(HERE, 'stages.json'), { stages: [] }).stages;

// The report row (group) of one ledger row. Order: the row's own `group` field, RUN.json `groups`, the default stage table, then the ledger dir.
// RUN.json groups: { "<group name>": ["<stage glob>" | "<dir glob>:<stage glob>", ...], ... }, first match wins, in object order.
export function groupFor({ row, dir, cfg, runJson, stages = loadStages() }) {
  if (row.group) return row.group;
  const dname = basename(dir), id = String(row.stage);
  for (const [name, matchers] of Object.entries(runJson?.groups ?? {})) {
    for (const m of [].concat(matchers)) {
      const [dglob, sglob] = m.includes(':') ? m.split(':') : ['*', m];
      if (globRe(dglob).test(dname) && globRe(sglob).test(id)) return name;
    }
  }
  const entry = stages.find((s) => globRe(s.id).test(id));
  const label = cfg?.label ?? agentLabel(dir);
  if (entry) return entry.perAgent ? `${entry.group} ${label}` : entry.group;
  return dname === 'ledger' ? `stage ${id}` : label;
}

// Stages begun and not ended in one ledger dir, from events.jsonl, plus open revisions.
export function openStages(dir) {
  const ev = readJsonl(join(dir, 'events.jsonl'));
  const state = new Map();     // stage -> { since, note, revOpen }
  for (const e of ev) {
    if (e.after_end) continue;                       // a revision recorded against an ended stage (openAfterEndRevisions)
    if (e.ev === 'begin') state.set(e.stage, { stage: e.stage, since: e.at, note: e.note ?? null, retroactive: !!e.retroactive, revOpen: null });
    else if (e.ev === 'rev-begin' && state.has(e.stage)) state.get(e.stage).revOpen = { since: e.at, reason: e.reason };
    else if (e.ev === 'rev-end' && state.has(e.stage)) state.get(e.stage).revOpen = null;
    else if (e.ev === 'end' || e.ev === 'end-unbegun') state.delete(e.stage);
  }
  return [...state.values()];
}

// Revisions opened on a stage that had already ended (rev-begin after `end`) and not yet closed: [{ stage, since, reason }].
export function openAfterEndRevisions(dir) {
  const open = new Map();
  for (const e of readJsonl(join(dir, 'events.jsonl'))) {
    if (e.ev === 'rev-begin' && e.after_end) open.set(e.stage, { stage: e.stage, since: e.at, reason: e.reason });
    else if (e.ev === 'rev-end' && e.after_end) open.delete(e.stage);
  }
  return [...open.values()];
}

// Unique intervals [from,to] in ms -> merged union length in ms
export function unionMs(intervals) {
  const iv = intervals.filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && e >= s).sort((a, b) => a[0] - b[0]);
  let total = 0, cs = null, ce = null;
  for (const [s, e] of iv) {
    if (cs === null) { cs = s; ce = e; continue; }
    if (s > ce) { total += ce - cs; cs = s; ce = e; } else ce = Math.max(ce, e);
  }
  return cs === null ? 0 : total + (ce - cs);
}

export const f1 = (x) => (typeof x === 'number' ? x.toFixed(1) : String(x));
export const fmtInt = (x) => (typeof x === 'number' ? Math.round(x).toLocaleString('en-US') : String(x));
export const mmss = (sec) => `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} s`;
