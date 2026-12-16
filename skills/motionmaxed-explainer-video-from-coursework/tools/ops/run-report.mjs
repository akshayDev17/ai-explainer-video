#!/usr/bin/env node
// run-report.mjs: the FINAL STATS TABLE of a run and its honest totals (D15, D47).
//
//   node run-report.mjs --work <W> [--started <iso>] [--ended <iso|now>] [--video-seconds N] [--groups <groups.json>]
//                       [--dirs a,b,c] [--tokens-since <iso>] [--out <report.md>] [--json] [--save]
//
// Reads every ledger dir under <W> (ledger, ledger-<agent> ...), measures each row against that dir's own registered
// transcripts (stage-report.mjs), and prints:
//   1. one row per stage group: the script, audio, alignment, one row per scene segment (its storyboard, build and
//      review stages merged), render, gates, assemble and review ...; columns agent s, model s, tool s, other s,
//      thinking tokens, output tokens. Groups come from the ledger rows, `groups` in <W>/RUN.json or --groups, then the
//      default stage table (stages.json), then the ledger dir name.
//   2. the totals, each labelled by what it counts and what it is NOT (see observability.md):
//        (a) agent work summed   : sum of every stage window; double counts stages that ran in parallel
//        (b) elapsed             : all stage windows counted once (their union)
//        (c) clock span          : first stage begin to last stage end (includes gaps nobody recorded)
//        (d) critical path       : the longest lane in each stretch where agents overlapped, added up
//        (e) all-in tokens       : every token of every registered transcript over its whole life
//        (f) wall clock          : from invocation to the finished video (needs --started and --ended; --started
//                                  defaults to RUN.json invoked_at). THE HEADLINE: the number the user wants.
//   3. the D15 metric: seconds of finished video per wall-clock minute and tokens per finished minute.
// --save writes invoked_at / finished_at into RUN.json from --started / --ended.
import { writeFileSync, existsSync } from 'node:fs';
import { join, resolve, isAbsolute } from 'node:path';
import { parseArgs, readJson, readRunJson, workDir, listLedgerDirs, openStages, unionMs, isMain, f1, mmss } from './ops-lib.mjs';
import { loadLedgers, measureLedgers } from './stage-report.mjs';
import { readAllTokens } from './token-reader.mjs';

const n1 = (x) => x.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n0 = (x) => Math.round(x).toLocaleString('en-US');

// Windows less than this far apart count as touching: a stage begun right after the previous one ended (the begin command runs a moment later).
const CONTIGUOUS_MS = 1000;

// Longest lane (one ledger dir) in each stretch of overlapping windows, summed.
export function criticalPath(winRows) {
  const sorted = [...winRows].sort((x, y) => x.beganMs - y.beganMs);
  const clusters = []; let cur = null;
  for (const r of sorted) {
    if (cur && r.beganMs < cur.end + CONTIGUOUS_MS) { cur.rows.push(r); cur.end = Math.max(cur.end, r.endedMs); }
    else { cur = { rows: [r], end: r.endedMs }; clusters.push(cur); }
  }
  let total = 0; const parts = [];
  for (const c of clusters) {
    const lanes = new Map();
    for (const r of c.rows) (lanes.get(r.dirName) ?? lanes.set(r.dirName, []).get(r.dirName)).push([r.beganMs, r.endedMs]);
    let best = { lane: null, ms: 0 };
    for (const [lane, iv] of lanes) { const ms = unionMs(iv); if (ms > best.ms) best = { lane, ms }; }
    total += best.ms; parts.push({ lane: best.lane, seconds: best.ms / 1000, agents: lanes.size });
  }
  return { seconds: total / 1000, parts };
}

export function buildReport({ work, started, ended, videoSeconds, runJson, dirs, tokensSince }) {
  const ledgers = loadLedgers(dirs);
  const rows = measureLedgers(ledgers, { runJson });
  const win = rows.filter((r) => r.beganMs !== null && Number.isFinite(r.endedMs));
  const unbegun = rows.filter((r) => r.unbegun);

  // ---- group rows ----
  const gmap = new Map();
  for (const r of win) (gmap.get(r.group) ?? gmap.set(r.group, []).get(r.group)).push(r);
  const t0 = win.length ? Math.min(...win.map((r) => r.beganMs)) : 0;
  const groups = [...gmap.entries()].map(([name, rs]) => {
    const av = rs.filter((r) => r.available);
    const sum = (k) => av.reduce((s, r) => s + r[k], 0);
    const th = av.filter((r) => r.thinking !== null);
    return {
      group: name, stages: rs.length, revisions: rs.reduce((s, r) => s + r.revisions, 0),
      startS: (Math.min(...rs.map((r) => r.beganMs)) - t0) / 1000, endS: (Math.max(...rs.map((r) => r.endedMs)) - t0) / 1000,
      agentS: rs.reduce((s, r) => s + r.wall, 0),
      model: av.length ? sum('model') : null, tool: av.length ? sum('tool') : null, other: av.length ? sum('other') : null,
      thinking: th.length ? th.reduce((s, r) => s + r.thinking, 0) : null, output: av.length ? sum('output') : null,
      partial: av.length < rs.length, measured: av.length,
      retroactive: rs.some((r) => r.retroactive), harness: [...new Set(rs.map((r) => r.harness))].join('+'),
      models: [...new Set(rs.flatMap((r) => (r.row.model && r.row.model !== 'unavailable' ? r.row.model.split('+') : [])))].join('+') || 'unavailable',
    };
  }).sort((x, y) => x.startS - y.startS);

  // ---- totals ----
  const summed = win.reduce((s, r) => s + r.wall, 0);
  const elapsed = unionMs(win.map((r) => [r.beganMs, r.endedMs])) / 1000;
  const spanEnd = win.length ? Math.max(...win.map((r) => r.endedMs)) : 0;
  const span = (spanEnd - t0) / 1000;
  const crit = criticalPath(win);
  const files = [...new Set(ledgers.filter((L) => L.cfg.harness === 'claude-code').flatMap((L) => L.cfg.transcripts ?? []))];
  const nonAdapter = ledgers.filter((L) => L.cfg.harness !== 'claude-code' && L.rows.length).map((L) => `${L.name} (${L.cfg.harness})`);
  const allIn = files.length ? readAllTokens({ files, sinceIso: tokensSince }) : null;
  const tok = allIn?.total;
  const allInTotal = tok ? tok.input_tokens + tok.output_tokens + tok.cache_creation_input_tokens + tok.cache_read_input_tokens : null;
  const startedMs = started ? Date.parse(started) : null;
  const endedMs = ended ? (ended === 'now' ? Date.now() : Date.parse(ended)) : null;
  const wall = startedMs && endedMs ? (endedMs - startedMs) / 1000 : null;

  const flags = [];
  for (const r of unbegun) flags.push(`UNBEGUN: ${r.dirName} stage ${r.stage} ended without a begin; no time or tokens counted.`);
  for (const r of win.filter((r) => r.retroactive)) flags.push(`RETROACTIVE: ${r.dirName} stage ${r.stage} (attempt ${r.attempt}) has a begin or revision recorded after the fact.`);
  for (const r of win.filter((r) => r.afterEnd)) flags.push(`AFTER-END REVISION: ${r.dirName} stage ${r.stage} (attempt ${r.attempt}) has a fix loop recorded after the stage was closed.`);
  for (const r of win.filter((r) => r.flags.includes('restarted'))) flags.push(`RESTARTED: ${r.dirName} stage ${r.stage} was begun twice; the earlier attempt was abandoned and is not in the table.`);
  for (const L of ledgers) for (const s of openStages(L.dir)) flags.push(`OPEN: ${L.name} stage ${s.stage} begun at ${s.since} and never ended; not counted.`);
  for (const r of win.filter((r) => !r.available)) flags.push(`NO TRANSCRIPT DATA: ${r.dirName} stage ${r.stage}: ${r.reason}`);
  for (const f of files.filter((f) => !existsSync(f))) flags.push(`MISSING TRANSCRIPT: ${f}`);
  for (const d of nonAdapter) flags.push(`NO TOKEN ADAPTER: ${d}: tokens and the model/tool split are unavailable, not estimated.`);
  if (startedMs && win.length && t0 < startedMs) flags.push('first stage begins before --started: check the invocation time.');
  if (endedMs && win.length && spanEnd > endedMs + 1000) flags.push('last stage ends after --ended: check the finished time.');

  return { work, groups, rows: win.length, totals: { summed, elapsed, span, critical: crit, allIn: tok ?? null, allInTotal, allInFiles: allIn?.files ?? [], wall,
    startedMs, endedMs, firstBeginMs: win.length ? t0 : null, lastEndMs: win.length ? spanEnd : null, videoSeconds }, flags, harnessModel: [...new Set(win.map((r) => `${r.harness} / ${r.row.model ?? 'unavailable'}`))] };
}

export function renderMarkdown(rep) {
  const T = rep.totals, L = [];
  L.push('# Run report', '');
  L.push(`Work folder: ${rep.work}`, '');
  L.push('## Stats table', '');
  L.push('Times are seconds. "agent s" is the stage windows of the group added up; model, tool and other split it from the agents\' own transcripts (model + tool + other = agent s where measured). Start and end are seconds after the first stage began. `*` = some stage rows of the group had no transcript data, so the split and tokens cover only the rows that did.', '');
  L.push('| group | stages | revisions | start s | end s | agent s | model s | tool s | other s | thinking tokens | output tokens |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  const cell = (g, v, fmt) => (v === null ? 'unavailable' : fmt(v) + (g.partial ? '*' : ''));
  for (const g of rep.groups) L.push(`| ${g.group}${g.retroactive ? ' (retroactive entries)' : ''} | ${g.stages} | ${g.revisions} | ${n1(g.startS)} | ${n1(g.endS)} | ${n1(g.agentS)} | ${cell(g, g.model, n1)} | ${cell(g, g.tool, n1)} | ${cell(g, g.other, n1)} | ${g.thinking === null ? 'unavailable' : n0(g.thinking) + (g.partial ? '*' : '')} | ${cell(g, g.output, n0)} |`);
  const tot = (k) => rep.groups.reduce((s, g) => s + (g[k] ?? 0), 0);
  const anyAv = rep.groups.some((g) => g.model !== null);
  L.push(`| **all groups** | ${rep.groups.reduce((s, g) => s + g.stages, 0)} | ${tot('revisions')} | | | ${n1(T.summed)} | ${anyAv ? n1(tot('model')) : 'unavailable'} | ${anyAv ? n1(tot('tool')) : 'unavailable'} | ${anyAv ? n1(tot('other')) : 'unavailable'} | ${rep.groups.some((g) => g.thinking !== null) ? n0(tot('thinking')) : 'unavailable'} | ${anyAv ? n0(tot('output')) : 'unavailable'} |`, '');
  L.push(`Harness / model of the rows: ${rep.harnessModel.join('; ') || 'none'}.`, '');

  L.push('## Totals (each says what it counts)', '');
  const crit = T.critical;
  L.push(`- **(a) Agent work summed: ${n1(T.summed)} s (${mmss(T.summed)}).** Every stage window added up. Stages that ran in parallel (the scene authors) are counted once per agent, so this DOUBLE COUNTS parallel work; it is not elapsed time and it is not what the run cost in wall-clock terms.`);
  L.push(`- **(b) Elapsed, all stage windows counted once: ${n1(T.elapsed)} s (${mmss(T.elapsed)}).** The union of the stage windows: time during which at least one agent had a stage open. Gaps between stages are not in it.`);
  L.push(`- **(c) Clock span, first stage begin to last stage end: ${n1(T.span)} s (${mmss(T.span)}).** Includes the gaps between stages (idle time and work no stage recorded: ${n1(T.span - T.elapsed)} s here).`);
  L.push(`- **(d) Critical path: ${n1(crit.seconds)} s (${mmss(crit.seconds)}).** In each stretch where agents overlapped, the busiest agent's time; stretches added up. The least time the run could have taken at this structure with no gaps.${crit.parts.some((p) => p.agents > 1) ? ' Longest lane per parallel stretch: ' + crit.parts.filter((p) => p.agents > 1).map((p) => `${p.lane} ${n1(p.seconds)} s of ${p.agents} agents`).join('; ') + '.' : ''}`);
  if (T.allIn) {
    const t = T.allIn;
    L.push(`- **(e) All-in tokens: ${n0(T.allInTotal)}** over the whole life of ${T.allInFiles.filter((f) => f.exists).length} registered transcript(s) (reading before the first stage included, ${n0(t.messages)} messages): input ${n0(t.input_tokens)}, output ${n0(t.output_tokens)}, cache write ${n0(t.cache_creation_input_tokens)}, cache read ${n0(t.cache_read_input_tokens)}. Models: ${t.models.join(', ') || 'unknown'}. Agents whose transcript is not registered are missing from this number.`);
  } else L.push('- **(e) All-in tokens: unavailable** (no transcript registered for a claude-code ledger, or the harness has no adapter). Nothing is estimated.');
  if (T.wall !== null) L.push(`- **(f) Wall clock from invocation to finished video: ${n1(T.wall)} s (${mmss(T.wall)}).** ${new Date(T.startedMs).toISOString()} to ${new Date(T.endedMs).toISOString()}. THE HEADLINE NUMBER (D47): what the user waited. It includes setup, reading, gaps and anything no stage recorded: ${n1(T.wall - T.elapsed)} s more than (b).`);
  else L.push(`- **(f) Wall clock from invocation to finished video: not computed.** Pass \`--started <iso>\` (default RUN.json invoked_at${T.startedMs ? ', found' : ', not found'}) and \`--ended <iso|now>\`.`);
  L.push('');

  L.push('## The D15 metric', '');
  if (T.videoSeconds && T.wall) {
    const mins = T.videoSeconds / 60;
    L.push(`- Finished video: ${n1(T.videoSeconds)} s (${n1(mins)} min). **${n1(T.videoSeconds / (T.wall / 60))} s of finished video per wall-clock minute** (using (f)); ${n1(T.videoSeconds / (T.elapsed / 60))} s per minute of elapsed stage time (using (b)).`);
    if (T.allIn) L.push(`- Tokens per finished minute: ${n0(T.allInTotal / mins)} all-in, ${n0(T.allIn.output_tokens / mins)} output.`);
    L.push('', '| group | agent s per finished minute | output tokens per finished minute |', '|---|---:|---:|');
    for (const g of rep.groups) L.push(`| ${g.group} | ${n1(g.agentS / mins)} | ${g.output === null ? 'unavailable' : n0(g.output / mins) + (g.partial ? '*' : '')} |`);
  } else L.push(`- Not computed: needs the finished video's length (${T.videoSeconds ? 'found' : 'pass --video-seconds, or audio/beats-input.json total'}) and (f).`);
  L.push('');

  L.push('## Flags and limits', '');
  if (rep.flags.length) rep.flags.forEach((f) => L.push('- ' + f)); else L.push('- No flags: every stage was begun and ended live, and every window has transcript data.');
  L.push('- Idle time between stages belongs to no row. Tokens exist only for harnesses with an adapter (claude-code); any other harness is shown as unavailable, never estimated. The model/tool split reads each agent\'s own transcript and cannot see which tool was slow.', '');
  return L.join('\n');
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2));
  const work = workDir(a);
  const runJson = readRunJson(work);
  if (typeof a.groups === 'string') runJson.groups = readJson(resolve(a.groups), {}) ?? {};
  const dirs = typeof a.dirs === 'string' ? a.dirs.split(',').map((d) => (isAbsolute(d) || d.includes('/') ? resolve(d) : join(work, d))) : listLedgerDirs(work);
  if (!dirs.length) { console.error(`[run-report] no ledger dirs under ${work}`); process.exit(1); }
  const beats = readJson(join(work, 'audio', 'beats-input.json'), null);
  const videoSeconds = a['video-seconds'] ? Number(a['video-seconds']) : (runJson.video_seconds ?? beats?.total ?? null);
  const started = typeof a.started === 'string' ? a.started : runJson.invoked_at ?? null;
  const ended = typeof a.ended === 'string' ? a.ended : runJson.finished_at ?? null;
  const rep = buildReport({ work, started, ended, videoSeconds, runJson, dirs, tokensSince: typeof a['tokens-since'] === 'string' ? a['tokens-since'] : undefined });
  if (a.json) console.log(JSON.stringify(rep, null, 1));
  else {
    const md = renderMarkdown(rep);
    console.log(md);
    if (typeof a.out === 'string') writeFileSync(a.out, md + '\n');
  }
  if (a.save && existsSync(join(work, 'RUN.json'))) {
    const rj = readRunJson(work);
    if (typeof a.started === 'string') rj.invoked_at = a.started;
    if (typeof a.ended === 'string') rj.finished_at = a.ended === 'now' ? new Date().toISOString() : a.ended;
    writeFileSync(join(work, 'RUN.json'), JSON.stringify(rj, null, 2) + '\n');
  }
}
