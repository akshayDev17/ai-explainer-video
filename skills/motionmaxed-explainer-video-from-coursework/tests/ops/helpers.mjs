// Shared helpers for the ops tests: temp folders, synthetic claude-code transcripts, synthetic ledger dirs. Offline, no real transcripts.
import { mkdtempSync, writeFileSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const TESTS = dirname(fileURLToPath(import.meta.url));
export const SKILL = resolve(TESTS, '../..');
export const OPS = join(SKILL, 'tools', 'ops');
export const tmp = (prefix = 'ops-test-') => mkdtempSync(join(tmpdir(), prefix));
export const iso = (ms) => new Date(ms).toISOString();

export function node(script, args, opts = {}) {
  const r = spawnSync('node', [script, ...args], { encoding: 'utf8', ...opts });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
export const ops = (tool, args, opts) => node(join(OPS, tool), args, opts);

// transcript lines: [{ at (ms), kind: 'assistant'|'tool_result'|'prompt', id?, out?, think?, toolUse?:[id], toolCmd? (the command text of those tool calls), resultFor?:[id], model?, text? }]
export function writeTranscript(file, lines) {
  mkdirSync(dirname(file), { recursive: true });
  const rows = lines.map((l, i) => {
    const timestamp = iso(l.at);
    if (l.kind === 'assistant') {
      const content = [{ type: 'text', text: l.text ?? 'x' }, ...(l.toolUse ?? []).map((id) => ({ type: 'tool_use', id, name: l.toolName ?? 'Bash', input: l.toolCmd ? { command: l.toolCmd } : {} }))];
      const usage = { input_tokens: l.in ?? 1, output_tokens: l.out ?? 0, cache_creation_input_tokens: l.cw ?? 0, cache_read_input_tokens: l.cr ?? 0, ...(l.think !== undefined ? { output_tokens_details: { thinking_tokens: l.think } } : {}) };
      return { type: 'assistant', uuid: `u${i}`, timestamp, message: { id: l.id, model: l.model ?? 'test-model', content, usage } };
    }
    if (l.kind === 'tool_result') return { type: 'user', uuid: `u${i}`, timestamp, message: { content: (l.resultFor ?? []).map((id) => ({ type: 'tool_result', tool_use_id: id, content: 'ok' })) } };
    return { type: 'user', uuid: `u${i}`, timestamp, message: { content: l.text ?? 'prompt' } };
  });
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
}

// a ledger dir with config.json and finished rows: rows [{ stage, began (ms), ended (ms), ... }]
export function writeLedger(dir, cfg, rows) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'config.json'), JSON.stringify({ video: 'vid', harness: 'claude-code', model: 'test-model', transcripts: [], ...cfg }, null, 1));
  const lines = rows.map((r) => JSON.stringify({ stage: r.stage, attempt: r.attempt ?? 1, seconds: (r.ended - r.began) / 1000, began_at: iso(r.began), ended_at: iso(r.ended), note: r.note ?? null,
    harness: cfg.harness ?? 'claude-code', model: 'test-model', tokens: { available: false, reason: 'synthetic' }, revisions: r.revisions ?? [], ...(r.flags ? { flags: r.flags } : {}) }));
  writeFileSync(join(dir, 'ledger.jsonl'), lines.join('\n') + (lines.length ? '\n' : ''));
  writeFileSync(join(dir, 'events.jsonl'), '');
}

// a stub copy of the skill: the real ops tools (copied) beside stub runtime, components and a stub look generator
export function stubSkill() {
  const root = join(tmp('stub-skill-'), 'skills', 'mm');
  mkdirSync(join(root, 'tools'), { recursive: true });
  cpSync(OPS, join(root, 'tools', 'ops'), { recursive: true });
  cpSync(join(SKILL, 'references', 'agent-briefs'), join(root, 'references', 'agent-briefs'), { recursive: true });
  mkdirSync(join(root, 'runtime', 'vendor'), { recursive: true });
  writeFileSync(join(root, 'runtime', 'motion.js'), '// runtime stub\n');
  writeFileSync(join(root, 'runtime', 'vendor', 'gsap.min.js'), '// gsap stub\n');
  mkdirSync(join(root, 'components'), { recursive: true });
  writeFileSync(join(root, 'components', 'chip.js'), '// chip stub\n');
  writeFileSync(join(root, 'components', 'kit.css'), '.chip{}\n');
  mkdirSync(join(root, 'tools', 'scene'), { recursive: true });
  cpSync(join(SKILL, 'tools', 'scene', '_cdp.mjs'), join(root, 'tools', 'scene', '_cdp.mjs'));                 // the two Chrome resolvers init-work reports
  const shared = join(root, '..', 'explainer-video-from-coursework', 'tools'); mkdirSync(shared, { recursive: true });
  cpSync(join(SKILL, '..', 'explainer-video-from-coursework', 'tools', 'chromium.mjs'), join(shared, 'chromium.mjs'));
  writeFileSync(join(root, 'tools', 'scene', 'look-gen.mjs'), `import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const a = process.argv.slice(2), work = a[a.indexOf('--work') + 1];
const css = '/* generated from ' + JSON.stringify(JSON.parse(readFileSync(join(work, 'look/look.json'), 'utf8')).name) + ' */\\n';
writeFileSync(join(work, 'look/look.css'), css); if (existsSync(join(work, '_kit/look'))) writeFileSync(join(work, '_kit/look/look.css'), css);\n`);
  return { root, ops: join(root, 'tools', 'ops') };
}

export function beatsFixture(keys = ['v-01', 'v-02', 'v-03']) {
  let t = 0;
  const segments = keys.map((key, index) => {
    const lines = [0, 1, 2].map((line) => ({ line, text: 'x', start: 0.6 + line * 3, end: 3 + line * 3, words: [{ n: 0, w: 'a', start: 0.6 + line * 3, end: 1 + line * 3 }, { n: 1, w: 'b', start: null, end: null }, { n: 2, w: 'c', start: 2 + line * 3, end: 2.5 + line * 3 }] }));
    const windowDur = 10 + index, seg = { key, index, t0: t, t1: t + windowDur, windowDur, speechDur: windowDur - 1.35, scriptWords: 9, alignedWords: 6, lines };
    t += windowDur; return seg;
  });
  return { video: 'vid', total: t, segments };
}
export const listDir = (d) => readdirSync(d);
