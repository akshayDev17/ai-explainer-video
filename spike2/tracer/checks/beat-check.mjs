#!/usr/bin/env node
// PROTOTYPE - throwaway (spike/tracer-1). Beat check (decision D21): every beat in a scene is declared against a narration LINE of its segment,
// the line exists in work/audio/beats-input.json, the time comes from that file, beats are in line order, every line has a beat, and the scene
// really moves with the beats.
//
//   node beat-check.mjs <scene/index.html> [--beats-input <beats-input.json>] [--allow-uncovered] [--shift 2] [--no-shift] [--json]
//
// Layer 1 (thin call to the coursework skill's tools/resolve-beats.mjs, unchanged): the scene's window.SCENE_BEATS is read out of the page, written as
//   <tmp>/scenes/<segment>.js, with a <tmp>/lines.json built from beats-input.json (lead 0: the line times there already include the 0.6 s lead).
//   resolve-beats rejects: a beat with a raw `at` and no `line`; a `line` that does not exist; two beats with one id; a segment missing from the
//   alignment; and it resolves each line to seconds. It only WARNS about lines out of order and about narration lines with no beat, and it cannot read
//   an HTML scene or beats-input.json, so this tool adapts the input and promotes those two warnings to failures.
// Layer 2 (added here): the scene must load without throwing; every declared beat id must be USED (Beats.f / Beats.t was called for it); the resolved
//   time must equal the line start in beats-input.json.
// Sub-beats (added in 7b): B8 names a word index outside its line (or an untimed word, or lines:[..] with word:), B9 sub-beats of one line out of word order.
// Layer 3 (added here, the shift test): the scene is loaded again with every line time shifted by +2.0 s (BEATS_INPUT replaced by the shifted copy). A scene that
//   really hangs its animation on the beats looks the same 2.0 s later at every sample; an element timed by a bare number does not. Differences are reported.
// Exit 0 pass, 1 any failure, 2 bad usage.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs, openScene, loadBeatsInput, sampleTimes, segmentOf, DEFAULT_BEATS } from './page-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const RESOLVE = resolve(here, '../../../skills/explainer-video-from-coursework/tools/resolve-beats.mjs');
const o = parseArgs(process.argv.slice(2), ['beats-input', 'shift']);
const scene = o._[0];
if (!scene) { console.error('usage: beat-check.mjs <scene/index.html> [--beats-input f] [--allow-uncovered] [--shift 2] [--no-shift] [--json]'); process.exit(2); }
const bi = loadBeatsInput(o['beats-input'] || DEFAULT_BEATS);
const SHIFT = Number(o.shift || 2);
const fails = [], notes = [], table = [];
const fail = (rule, msg) => fails.push({ rule, msg });

const S = await openScene(scene, { beats: bi });
let tmp;
try {
  const declared = await S.json('window.SCENE_BEATS || null');
  if (S.errors.length) fail('B0', `the scene threw while loading: ${S.errors.join(' | ')}`);
  if (!declared) { fail('B0', 'the scene declares no window.SCENE_BEATS = { segment, beats: [...] }'); throw new Error('stop'); }
  const seg = segmentOf(bi, declared.segment);
  if (!seg) { fail('B1', `segment "${declared.segment}" is not in beats-input.json (has: ${bi.segments.map((s) => s.key).join(', ')})`); throw new Error('stop'); }
  const nLines = seg.lines.length;

  // ---------- layer 1: the coursework skill's resolve-beats, called as it is
  tmp = mkdtempSync(join(tmpdir(), 'beatcheck-'));
  mkdirSync(join(tmp, 'scenes'));
  const linesDoc = { generatedFrom: { at: null, note: 'adapted from beats-input.json by beat-check.mjs' }, segments: Object.fromEntries(bi.segments.map((s) => [s.key, { lead: 0, total: s.windowDur, window: { dur: s.windowDur }, lines: s.lines.map((l) => ({ line: l.line, text: l.text, start: l.start, end: l.end })) }])) };
  writeFileSync(join(tmp, 'lines.json'), JSON.stringify(linesDoc));
  writeFileSync(join(tmp, 'scenes', `${declared.segment}.js`), `window.SCENE_BEATS = ${JSON.stringify({ beats: declared.beats })};\n`);
  const r = spawnSync('node', [RESOLVE, '--work', tmp, '--allow-uncovered'], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  let mode = null; const rErrors = [], rWarn = [];
  for (const ln of out.split('\n')) {
    if (/✗ \d+ error/.test(ln)) mode = 'e'; else if (/⚠ \d+ warning/.test(ln)) mode = 'w';
    else if (/^\s+- /.test(ln)) (mode === 'e' ? rErrors : rWarn).push(ln.replace(/^\s+- /, ''));
  }
  for (const e of rErrors) fail('B2', `resolve-beats: ${e}`);
  if (r.status !== 0 && !rErrors.length) fail('B2', `resolve-beats exited ${r.status}: ${out.trim().slice(0, 300)}`);
  // promote the two warnings resolve-beats only warns about
  for (const w of rWarn) if (/before the previous beat's line/.test(w)) fail('B3', `beats are not in line order: ${w.replace(/^[^ ]+ \/ /, '')}`);
  // coverage, computed here (resolve-beats' own check is a warning and is run with --allow-uncovered above)
  const covered = new Set();
  for (const b of declared.beats) {
    const rg = Array.isArray(b.lines) ? b.lines : (Number.isInteger(b.line) ? [b.line, b.line] : null);
    if (rg && rg.every(Number.isInteger) && rg[0] >= 0 && rg[1] < nLines && rg[1] >= rg[0]) for (let i = rg[0]; i <= rg[1]; i++) covered.add(i);
  }
  if (!o['allow-uncovered']) for (const l of seg.lines) if (!covered.has(l.line)) fail('B4', `narration line ${l.line} ("${l.text.slice(0, 50)}...", ${l.start}-${l.end} s) has no beat: nothing is declared to change on screen at that line (use a beat or lines:[from,to])`);
  // resolved times come from resolve-beats' own output, and must equal beats-input
  const bj = join(tmp, 'beats.json');
  if (existsSync(bj)) {
    const res = JSON.parse(readFileSync(bj, 'utf8')).segments[declared.segment];
    for (const b of res?.beats || []) {
      const want = seg.lines[b.line].start;
      if (Math.abs(b.at - want) > 0.0005) fail('B5', `beat ${b.id}: resolved ${b.at} s but beats-input.json line ${b.line} starts at ${want} s`);
      table.push({ id: b.id, lines: b.lines, at: b.at, text: b.text });
    }
  }
  // ---------- sub-beats (added in stage 7b, group D3): a beat that names "word N of line i"
  //   B8: the word index must exist in that line's word list (0..n-1), the line must be a single line, and the word must have a time.
  //   B9: sub-beats of one line must be declared in word order (the same rule as line order, one level down).
  {
    const lastWord = new Map();
    for (const b of declared.beats) {
      if (!('word' in b)) continue;
      const ws = Number.isInteger(b.line) && seg.lines[b.line] ? seg.lines[b.line].words : null;
      if (!Number.isInteger(b.line) || Array.isArray(b.lines)) { fail('B8', `sub-beat "${b.id}" has word: ${b.word} but is not on one line (line: i is required, lines: [...] is not allowed)`); continue; }
      if (!ws) { fail('B8', `sub-beat "${b.id}": line ${b.line} has no word list in beats-input.json (rebuild it with make_beats_input.py)`); continue; }
      if (!Number.isInteger(b.word) || b.word < 0 || b.word >= ws.length) { fail('B8', `sub-beat "${b.id}" names word ${b.word} of line ${b.line}, but that line has words 0..${ws.length - 1} ("${seg.lines[b.line].text.slice(0, 40)}...")`); continue; }
      if (ws[b.word].start == null) { fail('B8', `sub-beat "${b.id}": word ${b.word} ("${ws[b.word].w}") of line ${b.line} has no aligned time; name a neighbouring word`); continue; }
      if (lastWord.has(b.line) && b.word < lastWord.get(b.line).word) fail('B9', `sub-beat "${b.id}" (word ${b.word} of line ${b.line}) is declared after "${lastWord.get(b.line).id}" (word ${lastWord.get(b.line).word}) of the same line: declare sub-beats in word order`);
      lastWord.set(b.line, { id: b.id, word: b.word });
      table.push({ id: b.id + ' (word)', lines: [b.line, b.line], at: ws[b.word].start, text: `word ${b.word} "${ws[b.word].w}" of: ${seg.lines[b.line].text}` });
    }
  }
  // ---------- layer 2: used?
  const used = await S.json('window.__beatsUsed || []');
  if (!S.errors.length) for (const b of declared.beats) if (b.id && !used.includes(b.id)) fail('B6', `beat "${b.id}" is declared but the scene never asked for its time (no Beats.f/t("${b.id}")): it is dead, or the tween it belongs to is timed by something else`);

  // ---------- layer 3: the shift test
  if (!o['no-shift'] && !fails.length) {
    const times = sampleTimes(seg);
    const snap = async (X, dt) => { const m = new Map(); for (const t of times) { await X.seek(+(t + dt).toFixed(3)); const c = await X.collect(); const mm = new Map(); for (const x of c.texts) mm.set(x.sel + '|' + x.text, { box: x.box, op: x.opacity }); for (const b of c.boxes) mm.set('box ' + b.sel, { box: b.box, op: 1 }); m.set(t, mm); } return m; };
    const A = await snap(S, 0);
    const S2 = await openScene(scene, { beats: bi, shift: SHIFT });
    try {
      const Bm = await snap(S2, SHIFT);
      const seen = new Map();
      for (const t of times) {
        const a = A.get(t), b = Bm.get(t);
        for (const k of new Set([...a.keys(), ...b.keys()])) {
          const x = a.get(k), y = b.get(k);
          const bad = !x || !y || x.box.some((v, i) => Math.abs(v - y.box[i]) > 3) || Math.abs(x.op - y.op) > 0.1;
          if (!bad) continue;
          const f = seen.get(k) || { k, times: [], x, y }; f.times.push(t); seen.set(k, f);
        }
      }
      for (const f of seen.values()) {
        const line = seg.lines.findIndex((l) => f.times[0] >= l.start - 0.001 && f.times[0] <= l.end + 0.001);
        fail('B7', `shift test: ${f.k.replace('|', ' "') + (f.k.includes('|') ? '"' : '')} differs at t=${f.times.slice(0, 4).join(',')}s (line ${line}) when every line time is moved by ${SHIFT} s: ${!f.x ? 'visible only after the shift' : !f.y ? 'visible only before the shift' : `box ${JSON.stringify(f.x.box)} opacity ${f.x.op} -> box ${JSON.stringify(f.y.box)} opacity ${f.y.op}`}. Something here is timed by a bare number, not by its beat.`);
      }
      notes.push(`shift test: ${times.length} sample times x 2 runs (+${SHIFT} s), ${seen.size} element(s) moved differently`);
    } finally { await S2.close(); }
  } else if (!o['no-shift']) notes.push('shift test skipped: fix the declaration failures first');
} catch (e) { if (e.message !== 'stop') { fail('B0', `internal error: ${e.message}`); } }
finally { await S.close(); if (tmp) rmSync(tmp, { recursive: true, force: true }); }

if (o.json) console.log(JSON.stringify({ scene, ok: !fails.length, fails, beats: table, notes }, null, 1));
else {
  console.log(`beat-check ${scene}`);
  for (const b of table) console.log(`  beat ${b.id.padEnd(12)} lines ${b.lines[0] === b.lines[1] ? b.lines[0] : b.lines.join('-')}  t=${b.at.toFixed(2)} s  "${b.text.slice(0, 44)}..."`);
  for (const n of notes) console.log('  note: ' + n);
  for (const f of fails) console.log(`  FAIL ${f.rule} ${f.msg}`);
  console.log(fails.length ? `BEAT-CHECK: FAIL (${fails.length})` : 'BEAT-CHECK: PASS');
}
process.exit(fails.length ? 1 : 0);
