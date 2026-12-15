// PROTOTYPE - throwaway (spike/tracer-1). Never merged.
// stage-report.mjs - READ-ONLY. For every stage row in ledger/ledger.jsonl, reads the agent transcripts listed in
// ledger/config.json (same convention as token-reader.mjs: every listed transcript is searched for messages inside the
// row's (began_at, ended_at] window) and splits the stage's wall time into
//   model s  = generation: sum over assistant lines of (this line's timestamp - the previous message line's timestamp)
//   tool s   = waiting on tools: sum over tool_result lines of (this line - previous message line)
//   other s  = prompts typed into the agent (user lines that are not tool results) and any tail not owned by a tool
// The three are a partition of the window, so model + tool + other = wall by construction (checked, 1 s tolerance).
// Also: thinking tokens, output tokens, tool-call count. A stage with no transcript events in its window is
// "unavailable" - nothing is estimated. It writes no file except the markdown report it is asked for.
//
//   node stage-report.mjs [--dir <ledgerDir>] [--ledger <ledger.jsonl>] [--out <report.md>] [--extra <file appended verbatim>] [--top N] [--explain <stage>:<attempt>]
//   defaults: --dir ../../../ledger (relative to this file), --out stdout only unless given.
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const a = process.argv.slice(2);
const g = (n, d) => { const i = a.indexOf('--' + n); return i === -1 ? d : a[i + 1]; };
const dir = g('dir', join(here, '../../../ledger'));
const ledgerFile = g('ledger', join(dir, 'ledger.jsonl'));
const cfg = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'));
const readJsonl = (f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });

// ---- transcripts: one parsed event list per file --------------------------------------------------------------
// events: {t (ms), kind: 'assistant'|'tool_result'|'prompt', msgId, toolUses:[{id,name}], toolResultIds:[...], usage}
const missing = [], transcripts = [];
for (const f of cfg.transcripts) {
  if (!existsSync(f)) { missing.push(f); continue; }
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
  transcripts.push({ file: f, events });
}

// ---- one stage row -------------------------------------------------------------------------------------------
function measureRow(row) {
  const from = Date.parse(row.began_at), to = Date.parse(row.ended_at), wall = (to - from) / 1000;
  const per = [];
  for (const tr of transcripts) {
    const idx = tr.events.map((e, i) => (e.t > from && e.t <= to ? i : -1)).filter((i) => i >= 0);
    if (idx.length) per.push({ tr, idx });
  }
  if (!per.length) return { stage: row.stage, attempt: row.attempt, wall, row, available: false,
    reason: `no assistant/user message in any of ${transcripts.length} listed transcript(s) inside ${row.began_at}..${row.ended_at}` + (missing.length ? `; ${missing.length} listed file(s) missing` : '') };
  per.sort((x, y) => y.idx.length - x.idx.length);
  const owner = per[0];                                    // time partition uses ONE transcript (the owner)
  const ev = owner.tr.events;
  let model = 0, tool = 0, other = 0, agentWait = 0;
  const toolName = new Map();                              // tool_use id -> name (whole transcript, in case the use precedes the window)
  for (const e of ev) for (const u of e.toolUses ?? []) toolName.set(u.id, u.name);
  const first = owner.idx[0], last = owner.idx[owner.idx.length - 1];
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
  // tokens + tool calls: every owner/other transcript, dedupe by message id (any line in window counts the message once, as token-reader does)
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
  return { stage: row.stage, attempt: row.attempt, wall, row, available: true,
    model, tool, other, agentWait, sum, balanced: Math.abs(sum - wall) <= 1,
    thinking: thinkSeen ? thinking : null, output, messages: msgs.size, toolCalls: toolIds.size,
    transcript: basename(owner.tr.file), nTranscripts: per.length,
    ledgerSecondsDiff: Math.abs((row.seconds ?? wall) - wall), ledgerOutput: row.tokens?.available ? row.tokens.output_tokens : null };
}

// ---- report --------------------------------------------------------------------------------------------------
const rows = readJsonl(ledgerFile).map(measureRow);
const f1 = (x) => x.toFixed(1);
const pct = (x, w) => (w > 0 ? `${Math.round((100 * x) / w)}%` : '-');
const top = Number(g('top', rows.length));
const sorted = [...rows].sort((x, y) => y.wall - x.wall);
const notes = (r) => [
  r.nTranscripts > 1 ? `${r.nTranscripts} transcripts overlap this window (time from ${r.transcript} only; tokens summed)` : null,
  r.agentWait > 0.5 ? `${f1(r.agentWait)} s of tool time is a subagent wait` : null,
  !r.balanced ? 'model+tool+other != wall' : null,
  r.ledgerSecondsDiff > 1 ? `ledger seconds differ by ${f1(r.ledgerSecondsDiff)} s` : null,
  r.ledgerOutput != null && r.ledgerOutput !== r.output ? `output tokens ${r.output} vs ledger ${r.ledgerOutput}` : null,
  r.thinking === null ? 'thinking tokens field absent' : null,
].filter(Boolean).join('; ');
const lines = [
  '| stage | att | wall s | model s | tool s | other s | model % | tool % | thinking tok | output tok | tool calls | notes |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|',
  ...sorted.slice(0, top).map((r) => r.available
    ? `| ${r.stage} | ${r.attempt} | ${f1(r.wall)} | ${f1(r.model)} | ${f1(r.tool)} | ${f1(r.other)} | ${pct(r.model, r.wall)} | ${pct(r.tool, r.wall)} | ${r.thinking ?? 'unavailable'} | ${r.output} | ${r.toolCalls} | ${notes(r)} |`
    : `| ${r.stage} | ${r.attempt} | ${f1(r.wall)} | unavailable | unavailable | unavailable | - | - | unavailable | unavailable | unavailable | ${r.reason} |`),
];
const ok = rows.filter((r) => r.available), bad = rows.filter((r) => !r.available);
const T = (k) => ok.reduce((s, r) => s + r[k], 0);
const totW = ok.reduce((s, r) => s + r.wall, 0);
const totals = [
  `Stages measured: ${ok.length} of ${rows.length} rows; unavailable: ${bad.length}${bad.length ? ' (' + bad.map((r) => `${r.stage}#${r.attempt}`).join(', ') + ')' : ''}.`,
  `Totals over the measured stages: wall ${f1(totW)} s = model ${f1(T('model'))} s (${pct(T('model'), totW)}) + tool ${f1(T('tool'))} s (${pct(T('tool'), totW)}) + other ${f1(T('other'))} s (${pct(T('other'), totW)}); ` +
  `thinking tokens ${ok.reduce((s, r) => s + (r.thinking ?? 0), 0)}, output tokens ${T('output')}, tool calls ${T('toolCalls')}.`,
  `Balance check (model+tool+other within 1 s of wall): ${ok.filter((r) => r.balanced).length} of ${ok.length} stages.`,
  missing.length ? `Listed transcripts that do not exist: ${missing.join(', ')}` : 'All listed transcripts exist.',
];
const method = `## How this was computed and its limits

Command to re-run (read-only; prints the report and rewrites this file):

    node /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt/spike2/tracer/stage-report.mjs --dir /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/ledger --out /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/stage-report.md

**Window.** Each ledger row's (began_at, ended_at]. Every transcript in ledger/config.json is searched (the token reader's convention: stages are sequential, so whichever agent was running owns the messages in the window). If more than one transcript has messages in a window, time comes from the one with most messages and the row says so.

**Model s.** For each assistant line, its timestamp minus the previous message line's timestamp (user or assistant). One API message is written as one line per content block, so a thinking block then a tool_use block are two consecutive lines and their gaps both count. This is generation latency as the transcript shows it: it includes queueing and time to first token at the API, which the transcript does not separate.

**Tool s.** For each tool_result line, its timestamp minus the previous message line's timestamp. With parallel tool calls the clock runs once, from the last tool_use line to the last tool_result, so overlapping tools are not double counted (and the overlap itself is invisible). The stage-closing ledger command is still running when the window ends, so the tail from the last in-window line to ended_at is tool time. The first interval starts at began_at, which is mid-way through the tool call that ran the ledger's begin.

**Other s.** User lines that are not tool results (a prompt or an injected notice) and any tail that is not a running tool call. It is zero or near zero for agents working alone: the transcript has no idle gap that is not a model or tool wait, so queueing is folded into model s.

**Thinking and output tokens.** usage.output_tokens_details.thinking_tokens and usage.output_tokens of each assistant message, deduped by message id, summed over messages with a line in the window (token-reader.mjs's rule), so output tokens should equal the ledger's output_tokens (a mismatch is flagged). Thinking tokens are a sub-count of output tokens. A stage with no such field prints "unavailable"; nothing is estimated.

**Unavailable.** A row with no message in any listed transcript inside its window.

**Limits.**
- Subagents spawned inside a stage run in separate transcripts. If they are not listed in config.json their tokens and tool calls are missing, and the parent's wait on them shows as tool time (flagged "subagent wait" when the tool is Agent/Task). Their own model and tool time are not in the parent's split.
- Parallel tool calls overlap; tool s is wall time waiting, not the sum of per-tool durations.
- Model s is not "thinking time": it is wall time for the turn, including output generation, and cannot separate thinking from visible text. Thinking tokens are reported beside it as a size, not a duration.
- The split cannot see which tool (TTS, transcription, render, build) was slow, only that the agent was waiting. Per-render times belong to ledger/renders.jsonl.
- Message timestamps are written when a block completes, so a message's generation time is attributed to the line that ends it; boundaries move by well under a second per stage.
- Windows that overlap another agent's work or a stage with no ledger row are not corrected for.
`;
const md = `# Stage report (time split and thinking tokens)

PROTOTYPE - throwaway. Generated by wt/spike2/tracer/stage-report.mjs from ${ledgerFile} and ${join(dir, 'config.json')} at ${new Date().toISOString()}.

${lines.join('\n')}

${totals.map((t) => '- ' + t).join('\n')}

${method}`;
if (g('explain')) {
  const [s, at] = g('explain').split(':');
  const r = rows.find((x) => x.stage === s && String(x.attempt) === at);
  console.log(JSON.stringify(r, (k, v) => (k === 'row' ? undefined : v), 1));
} else console.log(md);
if (g('out')) writeFileSync(g('out'), md + (g('extra') && existsSync(g('extra')) ? '\n' + readFileSync(g('extra'), 'utf8') : ''));
