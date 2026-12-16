// Token adapter for the claude-code harness (D7): sums the `usage` of assistant messages whose timestamp lies in
// (fromIso, toIso], read from the harness's own transcript JSONL. Returns { available:false, reason } when it cannot
// read; never estimates. Other harnesses have no adapter here: their tokens are recorded "unavailable" (tokensFor).
//
// Transcript facts (verified in the first spikes):
//  - one JSONL line per content block, so one API message appears several times with the same message.id and the same
//    usage: dedupe by message.id (last line wins).
//  - a subagent's own messages are in a separate file (<session>/subagents/agent-<id>.jsonl); pass every file whose
//    usage belongs to the stage in `files`.
//
//   node token-reader.mjs --file <transcript.jsonl> [--file ...] --from <iso> --to <iso>     tokens in a window
//   node token-reader.mjs --file <transcript.jsonl> [--file ...] --all                        tokens over each file's whole life
//   node token-reader.mjs --find-marker <string> [--root <dir> ...]                           transcripts that contain a marker
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { isMain, parseArgs } from './ops-lib.mjs';

const KEYS = ['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens'];

function messagesOf(file, from, to) {
  const byId = new Map();
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;
    let d; try { d = JSON.parse(line); } catch { continue; }
    if (d.type !== 'assistant' || !d.message?.usage) continue;
    const t = Date.parse(d.timestamp);
    if (!(t > from && t <= to)) continue;
    byId.set(`${file}#${d.message.id ?? d.uuid}`, { usage: d.message.usage, model: d.message.model });
  }
  return byId;
}

export function readTokens({ files, fromIso, toIso }) {
  const from = fromIso === undefined ? -Infinity : Date.parse(fromIso), to = toIso === undefined ? Infinity : Date.parse(toIso);
  if (!(from <= to)) return { available: false, reason: `bad window ${fromIso}..${toIso}` };
  const byId = new Map();
  for (const f of files) {
    if (!existsSync(f)) return { available: false, reason: `transcript not found: ${f}` };
    try { for (const [k, v] of messagesOf(f, from, to)) byId.set(k, v); } catch (e) { return { available: false, reason: `unreadable ${f}: ${e.message}` }; }
  }
  if (byId.size === 0) return { available: false, reason: `no assistant messages with usage in window ${fromIso}..${toIso}` };
  const sum = Object.fromEntries(KEYS.map((k) => [k, 0]));
  const models = new Set();
  for (const { usage, model } of byId.values()) {
    for (const k of KEYS) sum[k] += usage[k] ?? 0;
    if (model) models.add(model);
  }
  return { available: true, messages: byId.size, ...sum, models: [...models].sort() };
}

// Whole-life tokens of each transcript (all-in, D47): missing files are reported, not fatal. `sinceIso` keeps only messages after it.
export function readAllTokens({ files, sinceIso }) {
  const from = sinceIso ? Date.parse(sinceIso) : -Infinity;
  const per = [], total = Object.fromEntries(KEYS.map((k) => [k, 0])), models = new Set();
  let messages = 0;
  for (const f of [...new Set(files)]) {
    if (!existsSync(f)) { per.push({ file: f, exists: false }); continue; }
    const sum = Object.fromEntries(KEYS.map((k) => [k, 0])), m = new Set();
    let byId; try { byId = messagesOf(f, from, Infinity); } catch (e) { per.push({ file: f, exists: false, reason: e.message }); continue; }
    for (const { usage, model } of byId.values()) { for (const k of KEYS) sum[k] += usage[k] ?? 0; if (model) m.add(model); }
    per.push({ file: f, exists: true, messages: byId.size, ...sum, models: [...m].sort() });
    for (const k of KEYS) total[k] += sum[k];
    messages += byId.size; m.forEach((x) => models.add(x));
  }
  return { total: { messages, ...total, models: [...models].sort() }, files: per };
}

// The harness adapter table. Only claude-code is implemented; any other harness is "unavailable", never estimated (D7).
export function tokensFor({ harness, files, fromIso, toIso }) {
  if (harness !== 'claude-code') return { available: false, reason: `no token adapter for harness '${harness}'` };
  if (!files?.length) return { available: false, reason: 'no transcript registered for this ledger (run: stage-ledger.mjs register --marker <string>)' };
  return readTokens({ files, fromIso, toIso });
}

// True when `marker` is in the INPUT of a tool call made by the assistant of this transcript (a command this very agent ran), not merely in text it was shown
// (a brief it read, the output of a brief generator, a spawn prompt). That is what tells the agent's own transcript from the conductor's.
function markerRanByAssistant(text, marker) {
  for (const line of text.split('\n')) {
    if (!line.includes(marker)) continue;
    let d; try { d = JSON.parse(line); } catch { continue; }
    if (d.type !== 'assistant' || !Array.isArray(d.message?.content)) continue;
    if (d.message.content.some((b) => b?.type === 'tool_use' && JSON.stringify(b.input ?? {}).includes(marker))) return true;
  }
  return false;
}

// Every transcript .jsonl under `roots` that contains `marker`, newest first: [{ file, mtimeMs, ran }] (ran = the assistant ran a tool call holding the marker).
export function scanTranscriptsForMarker(marker, roots) {
  const hits = [];
  const walk = (d, depth) => {
    let names; try { names = readdirSync(d); } catch { return; }
    for (const n of names) {
      const f = join(d, n); let st; try { st = statSync(f); } catch { continue; }
      if (st.isDirectory()) { if (depth < 5) walk(f, depth + 1); }
      else if (n.endsWith('.jsonl') && st.size < 400e6) { try { const t = readFileSync(f, 'utf8'); if (t.includes(marker)) hits.push({ file: f, mtimeMs: st.mtimeMs, ran: markerRanByAssistant(t, marker) }); } catch { /* unreadable */ } }
    }
  };
  for (const r of roots) walk(r, 0);
  const seen = new Set();
  return hits.sort((x, y) => y.mtimeMs - x.mtimeMs).filter((h) => (seen.has(h.file) ? false : (seen.add(h.file), true)));
}

export const findTranscriptsByMarker = (marker, roots) => scanTranscriptsForMarker(marker, roots).map((h) => h.file);

// Where claude-code keeps transcripts
export const defaultTranscriptRoots = () => [join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'projects')];

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2));
  if (typeof a['find-marker'] === 'string') { console.log(JSON.stringify(findTranscriptsByMarker(a['find-marker'], a.multi.root?.length ? a.multi.root : defaultTranscriptRoots()))); process.exit(0); }
  const files = a.multi.file ?? [];
  console.log(JSON.stringify(a.all ? readAllTokens({ files }) : readTokens({ files, fromIso: a.from, toIso: a.to })));
}
