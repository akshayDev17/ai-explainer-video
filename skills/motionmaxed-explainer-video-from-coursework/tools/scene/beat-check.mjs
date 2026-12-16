#!/usr/bin/env node
// Beat check: every beat in a scene is declared against a narration LINE of its segment (or a WORD of that line), the line exists in
// <work>/audio/beats-input.json, the time comes from that file, beats are in line order, every line has a beat, and the scene really moves with the beats.
//
//   node beat-check.mjs <scene | key> [--work W] [--beats-input f] [--allow-uncovered] [--shift 2] [--no-shift] [--json]
//
// <scene> is the path of an index.html, a folder holding one, or a segment key (then <work>/scenes/<key>/index.html). --work defaults to the current folder;
// --beats-input defaults to <work>/audio/beats-input.json.
//
// Layer 1 (declaration rules, the rules the earlier beat resolver enforced, now in this file):
//   B0  the scene threw while loading, or declares no window.SCENE_BEATS = { segment, beats: [...] }
//   B1  the segment is not in beats-input.json
//   B2  a beat has no id, a duplicate id, a raw `at` and no `line` (a hand-guessed second), no `line`/`lines`, malformed `lines`, or a line that does not exist
//       (a baked `at` that disagrees with the line's onset by more than 0.06 s also fails)
//   B3  beats are not in line order (a beat on a line before the previous beat's line)
//   B4  a narration line has no beat (nothing is declared to change on screen at that line); --allow-uncovered turns this off
// Layer 2: the scene must load without throwing; B6 every declared beat id must be USED (Beats.f / Beats.t was called for it).
// Sub-beats: B8 names a word index outside its line (or an untimed word that is not declared `est: true`, or `est: true` on a timed word, or lines:[..] with word:), B9 sub-beats of one line out of word order.
//   ESTIMATED sub-beats: a beat `{ id, line, word, est: true }` on a word the aligner could not time uses its estimate (`startEst`, read in the scene with B.fEst / B.tEst). It is accepted and REPORTED AS A COUNT
//   (note line and `estimated` in --json): the picture may be a few tenths of a second off its word, so look at it on the contact sheet.
// Layer 3, B7 the shift test: the scene is loaded again with every line and word time shifted by +2.0 s (BEATS_INPUT replaced by the shifted copy). A scene that really
//   hangs its animation on the beats looks the same 2.0 s later at every sample; an element timed by a bare number does not. Differences are reported.
// Exit 0 pass, 1 any failure, 2 bad usage.
import { parseArgs, workDir, workPaths, resolveScene, openScene, loadBeatsInput, sampleTimes, segmentOf } from './page-lib.mjs';

const o = parseArgs(process.argv.slice(2), ['work', 'beats-input', 'shift']);
if (!o._[0]) { console.error('usage: beat-check.mjs <scene | key> [--work W] [--beats-input f] [--allow-uncovered] [--shift 2] [--no-shift] [--json]'); process.exit(2); }
const work = workDir(o);
const scene = resolveScene(o._[0], work);
const bi = loadBeatsInput(o['beats-input'] || workPaths(work).beatsInput);
const SHIFT = Number(o.shift || 2);
const fails = [], notes = [], table = [], estimated = [];
const fail = (rule, msg) => fails.push({ rule, msg });

const S = await openScene(scene, { beats: bi });
try {
  const declared = await S.json('window.SCENE_BEATS || null');
  if (S.errors.length) fail('B0', `the scene threw while loading: ${S.errors.join(' | ')}`);
  if (!declared) { fail('B0', 'the scene declares no window.SCENE_BEATS = { segment, beats: [...] }'); throw new Error('stop'); }
  const seg = segmentOf(bi, declared.segment);
  if (!seg) { fail('B1', `segment "${declared.segment}" is not in beats-input.json (has: ${bi.segments.map((s) => s.key).join(', ')})`); throw new Error('stop'); }
  const nLines = seg.lines.length;
  const beats = Array.isArray(declared.beats) ? declared.beats : [];
  if (!beats.length) { fail('B2', `${declared.segment}: SCENE_BEATS.beats is empty`); throw new Error('stop'); }

  // ---------- layer 1: declaration rules
  const seenIds = new Set(); let lastLine = -1; const covered = new Set();
  for (const b of beats) {
    const id = b && b.id;
    if (!id) { fail('B2', 'a beat has no id'); continue; }
    if (seenIds.has(id)) { fail('B2', `duplicate beat id "${id}"`); continue; }
    seenIds.add(id);
    if (b.at != null && b.line == null && !Array.isArray(b.lines)) { fail('B2', `${id}: declares a raw \`at: ${b.at}\` and no \`line\`: a guessed second is exactly the defect this check removes. Bind the beat to a narration line (and, to land on a word, add word: n).`); continue; }
    const range = Array.isArray(b.lines) ? b.lines : (b.line != null ? [b.line, b.line] : null);
    if (!range) { fail('B2', `${id}: no \`line\` (or \`lines: [from,to]\`): every beat must name the narration it illustrates`); continue; }
    if (range.length !== 2 || !range.every(Number.isInteger)) { fail('B2', `${id}: \`lines\` must be [from, to] integers, got ${JSON.stringify(b.lines ?? b.line)}`); continue; }
    const [lFrom, lTo] = range;
    if (lFrom < 0 || lTo >= nLines || lTo < lFrom) { fail('B2', `${id}: lines ${lFrom}...${lTo} do not exist (segment ${seg.key} has ${nLines} lines: 0...${nLines - 1})`); continue; }
    if (b.at != null && Math.abs(b.at - seg.lines[lFrom].start) > 0.06) { fail('B2', `${id}: baked \`at: ${b.at}\` disagrees with line ${lFrom}'s measured onset ${seg.lines[lFrom].start} s (stale; delete \`at\`, the line gives the time)`); continue; }
    if (lFrom < lastLine) fail('B3', `beats are not in line order: ${id} is on line ${lFrom}, before the previous beat's line ${lastLine} (visual order must follow narration order)`);
    lastLine = Math.max(lastLine, lTo);
    for (let i = lFrom; i <= lTo; i++) covered.add(i);
    if (!('word' in b)) table.push({ id, lines: [lFrom, lTo], at: seg.lines[lFrom].start, text: seg.lines[lFrom].text });
  }
  if (!o['allow-uncovered']) for (const l of seg.lines) if (!covered.has(l.line)) fail('B4', `narration line ${l.line} ("${l.text.slice(0, 50)}...", ${l.start}-${l.end} s) has no beat: nothing is declared to change on screen at that line (use a beat or lines:[from,to])`);

  // ---------- sub-beats: a beat that names "word N of line i"
  //   B8: the word index must exist in that line's word list (0..n-1), the line must be a single line, and the word must have a time.
  //   B9: sub-beats of one line must be declared in word order (the same rule as line order, one level down).
  {
    const lastWord = new Map();
    for (const b of beats) {
      if (!('word' in b)) continue;
      const ws = Number.isInteger(b.line) && seg.lines[b.line] ? seg.lines[b.line].words : null;
      if (!Number.isInteger(b.line) || Array.isArray(b.lines)) { fail('B8', `sub-beat "${b.id}" has word: ${b.word} but is not on one line (line: i is required, lines: [...] is not allowed)`); continue; }
      if (!ws) { fail('B8', `sub-beat "${b.id}": line ${b.line} has no word list in beats-input.json (rebuild it with the word times of the audio stage)`); continue; }
      if (!Number.isInteger(b.word) || b.word < 0 || b.word >= ws.length) { fail('B8', `sub-beat "${b.id}" names word ${b.word} of line ${b.line}, but that line has words 0..${ws.length - 1} ("${seg.lines[b.line].text.slice(0, 40)}...")`); continue; }
      const wd = ws[b.word];
      if (wd.start == null && !b.est) { fail('B8', `sub-beat "${b.id}": word ${b.word} ("${wd.w}") of line ${b.line} has no aligned time${wd.startEst != null ? ` (estimated start ${wd.startEst} s)` : ''}; declare it \`est: true\` and read it with B.fEst / B.tEst, or name a neighbouring timed word and check the picture still lands after the word it shows`); continue; }
      if (wd.start == null && wd.startEst == null) { fail('B8', `sub-beat "${b.id}": est: true but word ${b.word} ("${wd.w}") of line ${b.line} has no startEst: rebuild beats-input.json with make_beats_input.py`); continue; }
      if (wd.start != null && b.est) { fail('B8', `sub-beat "${b.id}": est: true but word ${b.word} ("${wd.w}") of line ${b.line} HAS an aligned time (${wd.start} s): remove est: true`); continue; }
      if (wd.start == null) estimated.push(b.id);
      if (lastWord.has(b.line) && b.word < lastWord.get(b.line).word) fail('B9', `sub-beat "${b.id}" (word ${b.word} of line ${b.line}) is declared after "${lastWord.get(b.line).id}" (word ${lastWord.get(b.line).word}) of the same line: declare sub-beats in word order`);
      lastWord.set(b.line, { id: b.id, word: b.word });
      table.push({ id: b.id + (wd.start == null ? ' (word~est)' : ' (word)'), lines: [b.line, b.line], at: wd.start ?? wd.startEst, text: `word ${b.word} "${wd.w}" of: ${seg.lines[b.line].text}` });
    }
  }
  // ---------- layer 2: used?
  const used = await S.json('window.__beatsUsed || []');
  if (!S.errors.length) for (const b of beats) if (b.id && !used.includes(b.id)) fail('B6', `beat "${b.id}" is declared but the scene never asked for its time (no Beats.f/t("${b.id}")): it is dead, or the tween it belongs to is timed by something else`);

  if (estimated.length) notes.push(`${estimated.length} estimated sub-beat(s) (word untimed, time interpolated; may be a few tenths of a second off): ${estimated.join(', ')}`);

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
} catch (e) { if (e.message !== 'stop') fail('B0', `internal error: ${e.message}`); }
finally { await S.close(); }

if (o.json) console.log(JSON.stringify({ scene, ok: !fails.length, fails, beats: table, estimated, notes }, null, 1));
else {
  console.log(`beat-check ${scene}`);
  for (const b of table) console.log(`  beat ${b.id.padEnd(12)} lines ${b.lines[0] === b.lines[1] ? b.lines[0] : b.lines.join('-')}  t=${b.at.toFixed(2)} s  "${b.text.slice(0, 44)}..."`);
  for (const n of notes) console.log('  note: ' + n);
  for (const f of fails) console.log(`  FAIL ${f.rule} ${f.msg}`);
  console.log(fails.length ? `BEAT-CHECK: FAIL (${fails.length})` : 'BEAT-CHECK: PASS');
}
process.exit(fails.length ? 1 : 0);
