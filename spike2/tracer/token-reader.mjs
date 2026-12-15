// PROTOTYPE - throwaway (spike/tracer-1). Never merged.
// Token adapter for the claude-code harness (D11): sums the `usage` of assistant
// messages whose timestamp lies in (fromIso, toIso], read from the harness's own
// transcript JSONL. Returns { available:false, reason } when it cannot read; never estimates.
//
// Transcript facts (verified, see work/token-reader-notes.md):
//  - one JSONL line per content block, so one API message appears several times with
//    the same message.id and the same usage: dedupe by message.id (last line wins).
//  - a subagent's own messages are in a separate file (<session>/subagents/agent-<id>.jsonl);
//    pass every file whose usage belongs to the stage in `files`.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';

export function readTokens({ files, fromIso, toIso }) {
  const from = Date.parse(fromIso), to = Date.parse(toIso);
  if (!(from <= to)) return { available: false, reason: `bad window ${fromIso}..${toIso}` };
  const byId = new Map();
  for (const f of files) {
    if (!existsSync(f)) return { available: false, reason: `transcript not found: ${f}` };
    let text;
    try { text = readFileSync(f, 'utf8'); } catch (e) { return { available: false, reason: `unreadable ${f}: ${e.message}` }; }
    for (const line of text.split('\n')) {
      if (!line) continue;
      let d; try { d = JSON.parse(line); } catch { continue; }
      if (d.type !== 'assistant' || !d.message?.usage) continue;
      const t = Date.parse(d.timestamp);
      if (!(t > from && t <= to)) continue;
      byId.set(`${f}#${d.message.id ?? d.uuid}`, { usage: d.message.usage, model: d.message.model });
    }
  }
  if (byId.size === 0) return { available: false, reason: `no assistant messages with usage in window ${fromIso}..${toIso}` };
  const sum = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
  const models = new Set();
  for (const { usage, model } of byId.values()) {
    for (const k of Object.keys(sum)) sum[k] += usage[k] ?? 0;
    if (model) models.add(model);
  }
  return { available: true, messages: byId.size, ...sum, models: [...models].sort() };
}

// SPIKE CHANGE (stage 8a, spike/tracer-1): find the calling agent's own transcript without a hand-written path.
// The agent puts a fresh marker string in the text of its first ledger call (the call's command line is recorded
// in its transcript); this returns every transcript .jsonl under `roots` that contains the marker.
// Default roots: the directory of the transcripts already listed in config.json, then ~/.claude/projects.
export function findTranscriptsByMarker(marker, roots) {
  const hits = [];
  const walk = (d, depth) => {
    let names; try { names = readdirSync(d); } catch { return; }
    for (const n of names) {
      const f = join(d, n); let st; try { st = statSync(f); } catch { continue; }
      if (st.isDirectory()) { if (depth < 5) walk(f, depth + 1); }
      else if (n.endsWith('.jsonl') && st.size < 400e6) { try { if (readFileSync(f, 'utf8').includes(marker)) hits.push({ file: f, mtimeMs: st.mtimeMs }); } catch { /* unreadable */ } }
    }
  };
  for (const r of roots) walk(r, 0);
  return [...new Set(hits.sort((x, y) => y.mtimeMs - x.mtimeMs).map((h) => h.file))];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), g = (n) => a[a.indexOf('--' + n) + 1];
  if (a.includes('--find-marker')) { const roots = a.flatMap((x, i) => (x === '--root' ? [a[i + 1]] : [])); console.log(JSON.stringify(findTranscriptsByMarker(g('find-marker'), roots.length ? roots : [join(homedir(), '.claude/projects')]))); process.exit(0); }
  const files = a.flatMap((x, i) => (x === '--file' ? [a[i + 1]] : []));
  console.log(JSON.stringify(readTokens({ files, fromIso: g('from'), toIso: g('to') })));
}
