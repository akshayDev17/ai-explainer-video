#!/usr/bin/env node
// agent-brief.mjs: the brief for the script, auditor, audio or render agent, filled from the run (RUN.json, audio/beats-input.json).
//
//   node agent-brief.mjs --work <W> --role script|auditor|audio|render [--out <file>] [--set NAME=value ...] [--source <path>]
//
// Templates: references/agent-briefs/{script,auditor,audio,render}-agent.md. Creates the agent's private ledger dir <W>/ledger-<role>/.
// Values you may need to give with --set: script and auditor need SOURCE_RANGE (e.g. "lines 60 to 128") and SECTION; the rest has defaults:
//   SOURCE (--source, else RUN.json source), KEY_PREFIX (RUN.json name), WORD_CAP 130, VOICE Aoede, TTS_MODEL gemini-3.8-flash-lite-tts,
//   CONCURRENT 6, PORT0 9451, FPS 30. COUNT (number of segments) comes from audio/beats-input.json when it exists, else from audio/script.json,
//   so the audio brief can be filled BEFORE alignment. A placeholder left unfilled is an error. Default output <W>/briefs/<role>.md.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { parseArgs, workDir, readRunJson, readJson, isMain } from './ops-lib.mjs';
import { readTemplate, fill, commonValues, ensureAgentLedger, readBeats } from './brief-lib.mjs';

const ROLES = { script: 'script-agent.md', auditor: 'auditor-agent.md', audio: 'audio-agent.md', render: 'render-agent.md' };
const DEFAULTS = { WORD_CAP: 130, VOICE: 'Aoede', TTS_MODEL: 'gemini-3.8-flash-lite-tts', CONCURRENT: 6, PORT0: 9451, FPS: 30 };

export function agentBriefText({ work, role, sets = {}, source = null, withMarker = false }) {
  if (!ROLES[role]) throw new Error(`unknown role '${role}' (use ${Object.keys(ROLES).join(', ')})`);
  const run = readRunJson(work), beats = readBeats(work);
  const keys = beats?.segments?.map((s) => s.key) ?? [];
  const scriptSegments = readJson(join(work, 'audio', 'script.json'), null)?.segments;       // the audio stage runs before beats-input.json exists
  const count = keys.length || (Array.isArray(scriptSegments) ? scriptSegments.length : 0);
  const values = { ...DEFAULTS, ...commonValues({ work, agent: role }),
    SOURCE: source ?? run.source ?? undefined, KEY_PREFIX: run.name,
    COUNT: count || undefined, SEGMENT_KEYS: keys.join(', ') || undefined, TOTAL: beats?.total !== undefined ? Number(beats.total).toFixed(2) : undefined, ...sets };
  ensureAgentLedger({ work, agent: role });
  const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined && v !== null));
  const text = fill(readTemplate(ROLES[role]), filled);
  return withMarker ? { text, marker: filled.MARKER } : text;
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2));
  const work = workDir(a), role = a.role;
  const sets = Object.fromEntries((a.multi.set ?? []).map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i), kv.slice(i + 1)]; }));
  try {
    const { text, marker } = agentBriefText({ work, role, sets, source: typeof a.source === 'string' ? resolve(a.source) : null, withMarker: true });
    const file = typeof a.out === 'string' ? resolve(a.out) : join(work, 'briefs', `${role}.md`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    console.log(`${role}: ${file}\n    marker ${marker}`);
  } catch (e) { console.error('[agent-brief] ' + e.message); console.error('usage: agent-brief.mjs --work <W> --role script|auditor|audio|render [--out file] [--set NAME=value] [--source path]'); process.exit(2); }
}
