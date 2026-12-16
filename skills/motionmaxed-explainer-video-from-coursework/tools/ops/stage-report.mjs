#!/usr/bin/env node
// stage-report.mjs: READ-ONLY. For every stage row of one or MANY ledger dirs, reads the agent transcripts listed in
// that dir's own config.json (parallel agents each have a private ledger dir and their own transcript) and splits the
// stage's wall time, from the transcript's own timestamps, into
//   model s  = generation: sum over assistant lines of (this line's timestamp - the previous message line's timestamp)
//   tool s   = waiting on tools: sum over tool_result lines of (this line - previous message line)
//   other s  = prompts typed into the agent (user lines that are not tool results) and any tail not owned by a tool
// The three partition the window, so model + tool + other = wall by construction (checked, 1 s tolerance).
// Also: thinking tokens, output tokens, tool-call count. A stage with no transcript events in its window is
// "unavailable"; nothing is estimated. Only the claude-code transcript format is read (D7); a ledger dir of any other
// harness has no adapter, so its rows are "unavailable".
//
//   node stage-report.mjs [--work <W>] [--dirs a,b,c] [--out <report.md>] [--json] [--top N] [--explain <stage>:<attempt>[@<dirname>]]
//   --dirs   ledger dirs: names under <W> (ledger, ledger-seg01 ...) or paths; default = every ledger dir under <W>.
//   --dir <ledgerDir>   one dir (the old single-ledger form).
//
// Also exported for run-report.mjs and handoff.mjs: loadLedgers, measureLedgers.
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve, basename, isAbsolute } from 'node:path';
import { parseArgs, readJsonl, readJson, readRunJson, workDir, listLedgerDirs, groupFor, loadStages, agentLabel, isMain, f1 } from './ops-lib.mjs';

const transcriptCache = new Map();
function loadTranscript(f) {
  if (transcriptCache.has(f)) return transcriptCache.get(f);
  if (!existsSync(f)) { transcriptCache.set(f, null); return null; }
  const events = [];
  for (const d of readJsonl(f)) {
    if ((d.type !== 'assistant' && d.type !== 'user') || !d.timestamp || !d.message) continue;
    const t = Date.parse(d.timestamp), c = d.message.content;
    const blocks = Array.isArray(c) ? c : [];
    if (d.type === 'assistant') {
      events.push({ t, kind: 'assistant', msgId: d.message.id ?? d.uuid, usage: d.message.usage,
        toolUses: blocks.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name })) });
    } else {
      const ids = blocks.filter((b) => b.type === 'tool_result').map((b) => b.tool_use_id);
      events.push({ t, kind: ids.length ? 'tool_result' : 'prompt', toolResultIds: ids });
    }
  }
  events.forEach((e, i) => { e.i = i; });
  events.sort((x, y) => x.t - y.t || x.i - y.i);   // file order is chronological; stable on ties
  const tr = { file: f, events };
  transcriptCache.set(f, tr);
  return tr;
}

// ledger dirs -> [{ dir, name, cfg, rows }]
export function loadLedgers(dirs) {
  return dirs.map((dir) => ({ dir, name: basename(dir), cfg: readJson(join(dir, 'config.json'), {}) ?? {}, rows: readJsonl(join(dir, 'ledger.jsonl')) }));
}

function measureRow(row, { transcripts, missing, harness }) {
  const base = { stage: row.stage, attempt: row.attempt, row };
  if (row.flags?.includes('unbegun') || !row.began_at) return { ...base, wall: 0, available: false, unbegun: true, reason: 'stage was never begun: no window' };
  const from = Date.parse(row.began_at), to = Date.parse(row.ended_at), wall = (to - from) / 1000;
  if (harness !== 'claude-code') return { ...base, wall, available: false, reason: `no transcript adapter for harness '${harness}'` };
  const per = [];
  for (const tr of transcripts) {
    const idx = tr.events.map((e, i) => (e.t > from && e.t <= to ? i : -1)).filter((i) => i >= 0);
    if (idx.length) per.push({ tr, idx });
  }
  if (!per.length) return { ...base, wall, available: false,
    reason: `no assistant/user message in any of ${transcripts.length} registered transcript(s) inside ${row.began_at}..${row.ended_at}` + (missing.length ? `; ${missing.length} registered file(s) missing` : '') };
  per.sort((x, y) => y.idx.length - x.idx.length);
  const owner = per[0];                                    // the time partition uses ONE transcript (the owner)
  const ev = owner.tr.events;
  let model = 0, tool = 0, other = 0, agentWait = 0;
  const toolName = new Map();                              // tool_use id -> name (whole transcript, in case the use precedes the window)
  for (const e of ev) for (const u of e.toolUses ?? []) toolName.set(u.id, u.name);
  const last = owner.idx[owner.idx.length - 1];
  for (const i of owner.idx) {
    const prevT = i > 0 ? Math.max(from, ev[i - 1].t) : from;
    const dt = (ev[i].t - prevT) / 1000;
    if (ev[i].kind === 'assistant') model += dt;
    else if (ev[i].kind === 'tool_result') {
      tool += dt;
      if (ev[i].toolResultIds.some((id) => /^(Agent|Task)$/.test(toolName.get(id) ?? ''))) agentWait += dt;
    } else other += dt;
  }
  // tail (last in-window line -> ended_at): the command that closes the stage was issued by that last line and is still
  // running, so the tail is tool time if the last line is an assistant tool_use, else other
  const tail = (to - ev[last].t) / 1000;
  if (ev[last].kind === 'assistant' && ev[last].toolUses.length) tool += tail; else other += tail;
  // tokens and tool calls: every transcript with lines in the window, deduped by message id
  const msgs = new Map(), toolIds = new Set();
  let thinkSeen = false, thinking = 0, output = 0;
  for (const { tr, idx } of per) for (const i of idx) {
    const e = tr.events[i];
    if (e.kind !== 'assistant') continue;
    msgs.set(`${tr.file}#${e.msgId}`, e.usage);
    for (const u of e.toolUses) toolIds.add(u.id);
  }
  for (const u of msgs.values()) {
    output += u?.output_tokens ?? 0;
    const th = u?.output_tokens_details?.thinking_tokens;
    if (typeof th === 'number') { thinkSeen = true; thinking += th; }
  }
  const sum = model + tool + other;
  return { ...base, wall, available: true, model, tool, other, agentWait, sum, balanced: Math.abs(sum - wall) <= 1,
    thinking: thinkSeen ? thinking : null, output, messages: msgs.size, toolCalls: toolIds.size,
    transcript: basename(owner.tr.file), nTranscripts: per.length,
    ledgerSecondsDiff: Math.abs((row.seconds ?? wall) - wall), ledgerOutput: row.tokens?.available ? row.tokens.output_tokens : null };
}

// ledgers -> measured rows, each tagged with its dir and report group, in chronological order of begin
export function measureLedgers(ledgers, { runJson = {}, stages = loadStages() } = {}) {
  const out = [];
  for (const L of ledgers) {
    const files = L.cfg.transcripts ?? [];
    const loaded = files.map(loadTranscript), missing = files.filter((_, i) => !loaded[i]);
    const ctx = { transcripts: loaded.filter(Boolean), missing, harness: L.cfg.harness };
    for (const row of L.rows) {
      const m = measureRow(row, ctx);
      out.push({ ...m, dir: L.dir, dirName: L.name, agent: L.cfg.label ?? agentLabel(L.dir), harness: L.cfg.harness, flags: row.flags ?? [],
        retroactive: !!(row.flags?.includes('retroactive-begin') || row.revisions?.some((r) => r.retroactive)),
        afterEnd: !!row.revisions?.some((r) => r.after_end), revisions: row.revisions?.length ?? 0, note: row.note ?? '', group: groupFor({ row, dir: L.dir, cfg: L.cfg, runJson, stages }),
        beganMs: row.began_at ? Date.parse(row.began_at) : null, endedMs: Date.parse(row.ended_at) });
    }
  }
  return out.sort((x, y) => (x.beganMs ?? x.endedMs) - (y.beganMs ?? y.endedMs));
}

function notesOf(r) {
  return [
    r.unbegun ? 'UNBEGUN: no time recorded' : null,
    r.flags.includes('restarted') ? 'restarted (an earlier attempt was abandoned)' : null,
    r.retroactive ? 'retroactive entry (recorded after the fact)' : null,
    r.afterEnd ? 'a revision was opened after the stage had ended' : null,
    r.nTranscripts > 1 ? `${r.nTranscripts} transcripts overlap this window (time from ${r.transcript} only; tokens summed)` : null,
    r.agentWait > 0.5 ? `${f1(r.agentWait)} s of tool time is a subagent wait` : null,
    r.available && !r.balanced ? 'model+tool+other != wall' : null,
    r.ledgerSecondsDiff > 1 ? `ledger seconds differ by ${f1(r.ledgerSecondsDiff)} s` : null,
    r.ledgerOutput != null && r.ledgerOutput !== r.output ? `output tokens ${r.output} vs ledger ${r.ledgerOutput}` : null,
    r.available && r.thinking === null ? 'thinking tokens field absent' : null,
  ].filter(Boolean).join('; ');
}

export const METHOD = `## How this was computed and its limits

Re-run (read-only): \`node tools/ops/stage-report.mjs --work <work folder> [--dirs ledger,ledger-seg01,...] --out <report.md>\`

**Window.** Each ledger row's (began_at, ended_at]. Each ledger dir's own config.json lists the transcripts of the agent that wrote that dir, and only those are searched for the dir's rows, so parallel agents never borrow each other's lines. If more than one of a dir's transcripts has messages in a window, time comes from the one with most messages and the row says so.

**Model s.** For each assistant line, its timestamp minus the previous message line's timestamp (user or assistant). One API message is written as one line per content block, so a thinking block then a tool_use block are two consecutive lines and their gaps both count. This is generation latency as the transcript shows it: it includes queueing and time to first token at the API, which the transcript does not separate.

**Tool s.** For each tool_result line, its timestamp minus the previous message line's timestamp. With parallel tool calls the clock runs once, from the last tool_use line to the last tool_result, so overlapping tools are not double counted (and the overlap itself is invisible). The stage-closing ledger command is still running when the window ends, so the tail from the last in-window line to ended_at is tool time. The first interval starts at began_at, which is mid-way through the tool call that ran the ledger's begin.

**Other s.** User lines that are not tool results (a prompt or an injected notice) and any tail that is not a running tool call. It is near zero for agents working alone.

**Thinking and output tokens.** usage.output_tokens_details.thinking_tokens and usage.output_tokens of each assistant message, deduped by message id, summed over messages with a line in the window (the token reader's rule), so output tokens should equal the ledger's output_tokens (a mismatch is flagged). Thinking tokens are a sub-count of output tokens. A stage whose transcript has no such field prints "unavailable"; nothing is estimated.

**Unavailable.** A row with no message in any registered transcript inside its window, a row of a harness with no adapter (only claude-code has one), and an UNBEGUN row.

**Limits.**
- Idle time between stages (nobody working, or the user thinking) belongs to no row. The run report shows it as the difference between the clock span and the elapsed time.
- Subagents spawned inside a stage run in separate transcripts. If they are not registered in the ledger dir's config.json their tokens and tool calls are missing, and the parent's wait on them shows as tool time (flagged "subagent wait" when the tool is Agent/Task).
- Parallel tool calls overlap; tool s is wall time waiting, not the sum of per-tool durations.
- Model s is not "thinking time": it is wall time for the turn, including output generation. Thinking tokens are reported beside it as a size, not a duration.
- The split cannot see which tool (TTS, transcription, render, build) was slow, only that the agent was waiting. Per-render times belong to the render log.
- Message timestamps are written when a block completes, so a message's generation time is attributed to the line that ends it; boundaries move by well under a second per stage.
`;

function renderReport(rows, top) {
  const sorted = top ? [...rows].sort((x, y) => y.wall - x.wall).slice(0, top) : rows;
  const lines = [
    '| ledger | stage | att | wall s | model s | tool s | other s | model % | tool % | thinking tok | output tok | tool calls | notes |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|',
    ...sorted.map((r) => r.available
      ? `| ${r.dirName} | ${r.stage} | ${r.attempt} | ${f1(r.wall)} | ${f1(r.model)} | ${f1(r.tool)} | ${f1(r.other)} | ${pct(r.model, r.wall)} | ${pct(r.tool, r.wall)} | ${r.thinking ?? 'unavailable'} | ${r.output} | ${r.toolCalls} | ${notesOf(r)} |`
      : `| ${r.dirName} | ${r.stage} | ${r.attempt ?? '-'} | ${r.unbegun ? '-' : f1(r.wall)} | unavailable | unavailable | unavailable | - | - | unavailable | unavailable | unavailable | ${notesOf(r) ? notesOf(r) + '; ' : ''}${r.reason} |`),
  ];
  const ok = rows.filter((r) => r.available), bad = rows.filter((r) => !r.available);
  const T = (k) => ok.reduce((s, r) => s + r[k], 0), totW = ok.reduce((s, r) => s + r.wall, 0);
  const totals = [
    `Stages measured: ${ok.length} of ${rows.length} rows; unavailable: ${bad.length}${bad.length ? ' (' + bad.map((r) => `${r.dirName}/${r.stage}#${r.attempt ?? '-'}`).join(', ') + ')' : ''}.`,
    `Totals over the measured stages (summed across parallel agents, so not a wall-clock figure): wall ${f1(totW)} s = model ${f1(T('model'))} s (${pct(T('model'), totW)}) + tool ${f1(T('tool'))} s (${pct(T('tool'), totW)}) + other ${f1(T('other'))} s (${pct(T('other'), totW)}); thinking tokens ${ok.reduce((s, r) => s + (r.thinking ?? 0), 0)}, output tokens ${T('output')}, tool calls ${T('toolCalls')}.`,
    `Balance check (model+tool+other within 1 s of wall): ${ok.filter((r) => r.balanced).length} of ${ok.length} stages.`,
  ];
  return { lines, totals };
}
const pct = (x, w) => (w > 0 ? `${Math.round((100 * x) / w)}%` : '-');

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2));
  const work = workDir(a);
  const runJson = readRunJson(work);
  let dirs;
  if (typeof a.dir === 'string') dirs = [resolve(a.dir)];
  else if (typeof a.dirs === 'string') dirs = a.dirs.split(',').map((d) => (isAbsolute(d) || d.includes('/') ? resolve(d) : join(work, d)));
  else dirs = listLedgerDirs(work);
  if (!dirs.length) { console.error(`[stage-report] no ledger dirs under ${work}`); process.exit(1); }
  const ledgers = loadLedgers(dirs);
  const rows = measureLedgers(ledgers, { runJson });
  if (typeof a.explain === 'string') {
    const [sa, rest = ''] = a.explain.split(':'), [at, dn] = rest.split('@');
    const r = rows.find((x) => x.stage === sa && String(x.attempt) === at && (!dn || x.dirName === dn));
    console.log(JSON.stringify(r, (k, v) => (k === 'row' ? undefined : v), 1));
    process.exit(r ? 0 : 1);
  }
  if (a.json) { console.log(JSON.stringify(rows, (k, v) => (k === 'row' ? undefined : v), 1)); process.exit(0); }
  const { lines, totals } = renderReport(rows, a.top ? Number(a.top) : 0);
  const missing = [...new Set(ledgers.flatMap((L) => (L.cfg.transcripts ?? []).filter((f) => !existsSync(f))))];
  const md = `# Stage report (time split and thinking tokens)

Generated by tools/ops/stage-report.mjs from ${ledgers.length} ledger dir(s) (${ledgers.map((L) => L.name).join(', ')}) at ${new Date().toISOString()}.

${lines.join('\n')}

${totals.concat(missing.length ? [`Registered transcripts that do not exist: ${missing.join(', ')}`] : ['All registered transcripts exist.']).map((t) => '- ' + t).join('\n')}

${METHOD}`;
  console.log(md);
  if (typeof a.out === 'string') writeFileSync(a.out, md);
}
