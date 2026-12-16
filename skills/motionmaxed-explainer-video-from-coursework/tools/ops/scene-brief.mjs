#!/usr/bin/env node
// scene-brief.mjs: the brief for a parallel scene author, filled from beats-input.json (D34).
//
//   node scene-brief.mjs --work <W> --segment <key> [--out <file>] [--no-kit-author]
//   node scene-brief.mjs --work <W> --all [--out-dir <dir>]            (scene-briefs-all: one brief per segment)
//   node scene-brief.mjs --work <W> --table                           write <W>/audio/line-word-table.md only
//
// The template is references/agent-briefs/scene-author.md. Filled per segment: key, number, lines, window and speech
// seconds, words, position in the film (opening / last), the paths, the stage ids, a fresh ledger marker. It also
//   - creates the author's private ledger dir <W>/ledger-seg<NN>/ (config.json, label = the segment key), so six authors never share a config;
//   - (re)writes <W>/audio/line-word-table.md from beats-input.json, which the brief tells the author to read.
// Default output: <W>/scenes/_briefs/<key>.md (outside the scene folder on purpose: a file in <W>/scenes/<key>/ would make
// scene-status call a segment started). The first segment is the kit author (it sets the component kit before the others
// run, D34); --no-kit-author turns that off. The line after each brief prints the exact `marker` that brief tells the author to register with (it holds the ledger
// dir name and a random nonce; `stage-ledger.mjs register` refuses any other). Exit 2 on bad input; a placeholder left unfilled is an error.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { parseArgs, workDir, isMain, SKILL_ROOT } from './ops-lib.mjs';
import { readTemplate, fill, commonValues, ensureAgentLedger, lineWordTable, readBeats, pad2 } from './brief-lib.mjs';

export function sceneBriefValues({ work, beats, key, kitAuthor }) {
  const idx = beats.segments.findIndex((s) => s.key === key);
  if (idx < 0) throw new Error(`segment '${key}' is not in ${join(work, 'audio', 'beats-input.json')} (has: ${beats.segments.map((s) => s.key).join(', ')})`);
  const seg = beats.segments[idx], count = beats.segments.length, nn = pad2(idx + 1), agent = `seg${nn}`;
  const base = commonValues({ work, agent });
  const position = count === 1 ? 'It is the only segment: it opens AND closes the video, so it hooks inside its first 20 seconds and ends on what the viewer should keep (D31).'
    : idx === 0 ? 'It is the OPENING of the video, so it must grab a viewer inside its first 20 seconds: a hook (D31).'
    : idx === count - 1 ? 'It is the LAST segment: end on a finished frame that carries what the viewer should keep, not on a blank or mid-motion frame.'
    : `It is segment ${idx + 1} of ${count}.`;
  const kitRule = kitAuthor && idx === 0
    ? `You are the KIT AUTHOR (D34): you build first and alone, before the others start. A component you write that another scene could reuse goes in ${base.KIT_DIR}/components/ as a NEW file (never change an existing one) and is listed in your component log; the kit grows only from components that actually repeat (D16).`
    : 'If a component needs a change, copy it into your own scene folder and say so in your component log.';
  return { ...base, KEY: key, INDEX: idx, NN: nn, COUNT: count, OTHERS: count - 1, LINES: seg.lines.length, DURATION: Number(seg.windowDur).toFixed(2), SPEECH: Number(seg.speechDur ?? seg.windowDur).toFixed(1),
    WORDS: seg.scriptWords ?? seg.lines.reduce((n, l) => n + (l.words?.length ?? 0), 0), POSITION: position, KIT_RULE: kitRule, SCENE_DIR: join(work, 'scenes', key), agent };
}

export function writeSceneBrief({ work, beats, key, out, kitAuthor = true }) {
  const v = sceneBriefValues({ work, beats, key, kitAuthor });
  ensureAgentLedger({ work, agent: v.agent, label: key });
  const text = fill(readTemplate('scene-author.md'), v);
  const file = out ? resolve(out) : join(work, 'scenes', '_briefs', `${key}.md`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return { key, file, ledger: v.LEDGER_DIR, lines: v.LINES, duration: v.DURATION, marker: v.MARKER };
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2));
  const work = workDir(a);
  const beats = readBeats(work);
  if (!beats) { console.error(`[scene-brief] no ${join(work, 'audio', 'beats-input.json')}: run the audio and alignment stages first`); process.exit(2); }
  mkdirSync(join(work, 'audio'), { recursive: true });
  writeFileSync(join(work, 'audio', 'line-word-table.md'), lineWordTable(beats, beats.video ?? '') + '\n');
  if (a.table) { console.log(`wrote ${join(work, 'audio', 'line-word-table.md')}`); process.exit(0); }
  const kitAuthor = !a['no-kit-author'];
  try {
    if (a.all || a._[0] === 'scene-briefs-all') {
      const dir = typeof a['out-dir'] === 'string' ? resolve(a['out-dir']) : join(work, 'scenes', '_briefs');
      for (const s of beats.segments) { const r = writeSceneBrief({ work, beats, key: s.key, out: join(dir, `${s.key}.md`), kitAuthor }); console.log(`${r.key}: ${r.file}  (${r.lines} lines, ${r.duration} s, ledger ${r.ledger})\n    marker ${r.marker}`); }
    } else if (typeof a.segment === 'string') {
      const r = writeSceneBrief({ work, beats, key: a.segment, out: typeof a.out === 'string' ? a.out : null, kitAuthor });
      console.log(`${r.key}: ${r.file}  (${r.lines} lines, ${r.duration} s, ledger ${r.ledger})\n    marker ${r.marker}`);
    } else { console.error('usage: scene-brief.mjs --work <W> (--segment <key> | --all | --table) [--out file] [--out-dir dir] [--no-kit-author]'); process.exit(2); }
  } catch (e) { console.error('[scene-brief] ' + e.message); process.exit(2); }
  if (!existsSync(join(SKILL_ROOT, 'references', 'scene-guide.md'))) console.error(`[scene-brief] note: ${join(SKILL_ROOT, 'references', 'scene-guide.md')} does not exist yet; the brief points to it`);
}
