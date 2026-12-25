// brief-lib.mjs: what scene-brief.mjs and agent-brief.mjs share: reading a brief template, filling its {{PLACEHOLDERS}}
// (and refusing to leave one empty), the values every brief carries, a per-agent ledger dir, and the line and word table.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { SKILL_ROOT, SHARED_TOOLS, HERE, readJson, readRunJson, loadStages } from './ops-lib.mjs';

export const TEMPLATE_DIR = join(SKILL_ROOT, 'references', 'agent-briefs');
export const pad2 = (n) => String(n).padStart(2, '0');
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'run';

// The brief proper is what follows the first line that is only `---` (above it: notes about the template).
export function readTemplate(name) {
  const f = join(TEMPLATE_DIR, name);
  if (!existsSync(f)) throw new Error(`brief template not found: ${f}`);
  const text = readFileSync(f, 'utf8');
  const i = text.indexOf('\n---\n');
  return i === -1 ? text : text.slice(i + 5).replace(/^\n+/, '');
}

export const placeholdersOf = (text) => [...new Set([...text.matchAll(/\{\{([A-Z0-9_]+)\}\}/g)].map((m) => m[1]))];

// Every placeholder must have a value: a missing one throws and names them all. Values may themselves hold placeholders (one pass of expansion).
export function fill(text, values) {
  const expand = (t) => t.replace(/\{\{([A-Z0-9_]+)\}\}/g, (m, k) => (values[k] === undefined ? m : String(values[k])));
  const out = expand(expand(text));
  const left = placeholdersOf(out);
  if (left.length) throw new Error(`unfilled placeholder(s): ${left.join(', ')}`);
  return out;
}

export function stageIdOf(group) { const s = loadStages().find((x) => x.group === group); return s ? s.id : null; }

// values every brief has
export function commonValues({ work, agent }) {
  const run = readRunJson(work);
  const ledgerDir = join(work, `ledger-${agent}`);
  const scene = join(SKILL_ROOT, 'tools', 'scene');
  return {
    RUN_NAME: run.name ?? slug(work.split('/').pop()),
    WORK: work, SKILL: SKILL_ROOT, OPS: HERE, SCENE_TOOLS: scene, SCRIPT_TOOLS: join(SKILL_ROOT, 'tools', 'script'), SHARED_TOOLS,
    AUDIO_DIR: join(work, 'audio'), SCRIPT_DIR: join(work, 'script'), RENDER_DIR: join(work, 'render'), FINAL_DIR: join(work, 'final'),
    KIT_DIR: join(work, '_kit'), LOOK_DIR: join(work, 'look'),
    SCRIPT_JSON: join(work, 'audio', 'script.json'), BEATS_INPUT: join(work, 'audio', 'beats-input.json'), BEATS_JS: join(work, 'audio', 'beats.js'),
    LINE_WORD_TABLE: join(work, 'audio', 'line-word-table.md'), TRACE_TABLE: join(work, 'script', 'trace-table.md'), NUMBERS: join(work, 'script', 'numbers.json'),
    SCENE_GUIDE: join(SKILL_ROOT, 'references', 'scene-guide.md'),
    HARNESS: run.harness ?? 'unknown', MODEL: run.model ?? 'unknown',
    LEDGER_DIR: ledgerDir, LEDGER_CMD: `node ${join(HERE, 'stage-ledger.mjs')}`,
    MARKER: `mk-${slug(run.name ?? 'run')}-ledger-${agent}-${randomBytes(4).toString('hex')}`,      // holds the ledger dir name and a random nonce: stage-ledger register refuses anything else
    STAGE_SCRIPT: stageIdOf('script'), STAGE_AUDIT: stageIdOf('audit'), STAGE_AUDIO: stageIdOf('audio'), STAGE_ALIGN: stageIdOf('alignment'),
    STAGE_RENDER: stageIdOf('render'), STAGE_GATES: stageIdOf('gates'), STAGE_ASSEMBLE: stageIdOf('assemble and review'),
    ...(() => { const s = readJson(join(HERE, 'stages.json'), {}).sceneStages ?? {}; return { STAGE_STORYBOARD: s.storyboard, STAGE_BUILD: s.build, STAGE_REVIEW: s.review }; })(),
  };
}

// <work>/ledger-<agent>/config.json, created when absent (the agent's own tokens are read from the transcript it registers)
export function ensureAgentLedger({ work, agent, label = null }) {
  const run = readRunJson(work), dir = join(work, `ledger-${agent}`), f = join(dir, 'config.json');
  if (!existsSync(f)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(f, JSON.stringify({ video: slug(run.name ?? 'run'), harness: run.harness ?? 'unknown', model: run.model ?? null, ...(label ? { label } : {}), transcripts: [] }, null, 1) + '\n');
  }
  return dir;
}

// beats-input.json -> markdown table of every segment's lines and word start times (scene time). Words the aligner could not match
// (start null) get an interpolated time marked ~, for reading only.
export function lineWordTable(beats, title) {
  const out = [`# Line and word table${title ? ` (${title})` : ''}`, '',
    'Generated from `beats-input.json` by `tools/ops/scene-brief.mjs --table`; do not edit by hand.', '',
    'All times are SCENE time in seconds, relative to the segment window start (the silent lead is already included). Author scenes as "word N of line i" (`{ id, line, word }` sub-beats); never type seconds. `~` marks a word the aligner could not match (a spoken number, a spelled-out acronym, a hyphenated compound): its time is an ESTIMATE (accurate to a few tenths of a second). Hang a sub-beat on it with `est: true` in SCENE_BEATS and read it with `B.fEst(id)` / `B.tEst(id)` (plain `B.f` refuses it); beat-check counts estimated sub-beats. Word index n is 0-based inside the line; `n word@start`.', ''];
  for (const s of beats.segments) {
    const aligned = s.alignedWords ?? s.lines.reduce((n, l) => n + (l.words ?? []).filter((w) => w.start != null).length, 0);
    out.push(`## ${s.key}  window ${s.t0 ?? 0} to ${s.t1 ?? s.windowDur} s (dur ${s.windowDur} s), speech ${s.speechDur ?? '?'} s, ${s.lines.length} lines, ${s.scriptWords ?? '?'} words, aligned ${aligned}`, '');
    for (const l of s.lines) {
      const ws = l.words ?? [], t = ws.map((w) => w.start);
      const known = t.map((v, i) => (v == null ? null : i)).filter((i) => i !== null);
      const interp = (i) => {                       // only for a beats-input.json made before startEst existed
        const a = [...known].reverse().find((k) => k < i), b = known.find((k) => k > i);
        const ta = a === undefined ? l.start : t[a], tb = b === undefined ? l.end : t[b];
        const ia = a === undefined ? -1 : a, ib = b === undefined ? ws.length : b;
        return ta + ((tb - ta) * (i - ia)) / (ib - ia);
      };
      const cells = ws.map((w, i) => (w.start == null ? `${w.n ?? i} ${w.w}@~${(w.startEst ?? interp(i)).toFixed(2)}` : `${w.n ?? i} ${w.w}@${w.start.toFixed(2)}`));
      out.push(`- line ${l.line}  start ${l.start.toFixed(2)}  end ${l.end.toFixed(2)}: ${cells.join('  ')}`);
    }
    out.push('');
  }
  return out.join('\n');
}

export const readBeats = (work) => readJson(join(work, 'audio', 'beats-input.json'), null);
export { resolve };
