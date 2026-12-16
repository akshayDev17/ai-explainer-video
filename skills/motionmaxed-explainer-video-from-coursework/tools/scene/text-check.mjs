#!/usr/bin/env node
// On-screen-text faithfulness check: every number, dimension and formula visible at the sample
// times is either in the segment's narration (after the narration's spoken forms are turned into digits) or in the scene's allow-list, which names its source.
//
//   node text-check.mjs <scene | key> [--work W] [--beats-input f] [--trace-table f] [--numbers f] [--times a,b] [--sparse] [--json]
//
// Defaults inside the work folder W (default: the current folder): audio/beats-input.json, script/trace-table.md, script/numbers.json.
// Sample times: as layout-check (dense: frame 0, line samples, every timed word onset + 0.5 s, the final hold); --sparse keeps the line samples only.
//
// Declared in the scene (window.SCENE_BEATS.allow): [{ text: "3 × 3", line: 1, source: "T03", why: "..." }]. Rules:
//   N1  a number on screen is not in the narration of the segment and not allow-listed                              FAIL
//   N2  a dimension "a × b" on screen is not said as "a by b" (adjacent) in the narration and not allow-listed       FAIL
//   N3  a formula (contains =, or an operator between terms) on screen is not allow-listed with a source             FAIL
//       (the narration says formulas in words, so its structure cannot be matched; its numbers still go through N1)
//   N4  an allow-list entry has no source or no why, names a source that is not in the trace table or numbers.json,
//       or contains a number that is not among that source's numbers                                                  FAIL
//   N5  (warning) a number is on screen before the narration line that says it has started
// Exempt: text inside [data-grid] or [data-ui] (pixel values and coordinates are the picture, not a claim). Text inside [data-eq] is NOT exempt.
// Spoken forms: "eleven by eleven" -> 11 × 11, "stride of four" -> 4, "thirty-six thousand eight hundred sixty-four" -> 36864, "ten point five percent" -> 10.5.
// LIMITS (stated, not hidden): numbers are matched as a set per segment (the right number in the wrong place passes; only a × b pairs are order-checked);
//   "one" and ordinals (first, second) count as numbers, so a 1 or 2 on screen can pass because of a pronoun-like "one"; fractions ("two thirds"), "twice",
//   "double", "half", Roman numerals and years said in pairs are not parsed (a narrated "half" does not license a 0.5); the structure of a formula is not
//   verified, only that it is allow-listed with a real source and that its numbers are narrated or allowed; letter variables (m, C) are not checked;
//   text drawn into canvas, WebGL or an image, CSS ::before content, and values between the sample times (counter steps) are not seen;
//   an allow-list entry is checked against its source's numbers, not for whether the claim itself is right.
// Exit 0 clean, 1 any FAIL, 2 bad usage.
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs, workDir, workPaths, resolveScene, openScene, loadBeatsInput, sampleTimes, denseTimes, segmentOf } from './page-lib.mjs';
import { spokenNumbers, screenNumbers } from './spoken.mjs';

const o = parseArgs(process.argv.slice(2), ['work', 'beats-input', 'trace-table', 'numbers', 'times']);
if (!o._[0]) { console.error('usage: text-check.mjs <scene | key> [--work W] [--beats-input f] [--trace-table f] [--numbers f] [--times a,b] [--sparse] [--json]'); process.exit(2); }
const work = workDir(o), P = workPaths(work);
const scene = resolveScene(o._[0], work);
const bi = loadBeatsInput(o['beats-input'] || P.beatsInput);
const TRACE = resolve(o['trace-table'] || P.traceTable), NUMS = resolve(o.numbers || P.numbers);

// ---- source numbers: numbers.json (key -> values) and the trace table's rows (numbers column and the quote)
const sources = new Map();   // id -> Set of normalised numbers
const addNums = (id, arr) => { const s = sources.get(id) || new Set(); for (const v of arr) if (v !== null && v !== undefined && v !== '') s.add(String(Number(String(v).replace(/,/g, '')))); sources.set(id, s); };
if (existsSync(NUMS)) for (const [k, v] of Object.entries(JSON.parse(readFileSync(NUMS, 'utf8')))) addNums(k, (Array.isArray(v) ? v : [v]).filter((x) => x !== null));
const traceIds = new Set();
if (existsSync(TRACE)) for (const ln of readFileSync(TRACE, 'utf8').split('\n')) {
  const c = ln.split('|').map((x) => x.trim()); const m = /^([TA]\d+)$/.exec(c[1] || ''); if (!m) continue;
  traceIds.add(m[1]);
  if (/^T\d+$/.test(m[1])) { addNums(m[1], (c[4] || '').split(',').map((x) => x.trim()).filter((x) => /^\d/.test(x))); addNums(m[1], [...(c[5] || '').replace(/,(\d{3})/g, '$1').matchAll(/\d+(?:\.\d+)?/g)].map((x) => x[0])); }
}

// How a formula on screen is compared with an allow-list entry: the same normalisation on BOTH sides: the true minus sign (U+2212) and the hyphen-minus are one character,
// a x or a cross between digits is one dimension sign, non-breaking spaces and all spaces are dropped, case is ignored.
const textKey = (t) => screenNumbers(t).normalized.replace(/\s+/g, '').toLowerCase();
const HOW = ' (the comparison ignores spaces and case and reads the true minus U+2212 and the hyphen-minus as the same sign, on the screen text and in allow[].text alike)';
const S = await openScene(scene, { beats: bi });
const fails = [], warns = [];
const F = (rule, msg, sev = 'FAIL') => (sev === 'FAIL' ? fails : warns).push({ rule, msg });
try {
  const declared = await S.json('window.SCENE_BEATS || null');
  if (!declared) { console.error('error: the scene declares no window.SCENE_BEATS'); process.exit(2); }
  const seg = segmentOf(bi, declared.segment);
  if (!seg) { console.error(`error: segment "${declared.segment}" not in beats-input.json`); process.exit(2); }
  const allow = declared.allow || [];

  // ---- narration -> digits, with the line each number is first said at
  const narr = spokenNumbers(seg.lines.map((l) => l.text).join(' '));
  const firstLine = new Map(); const firstDim = new Map();
  seg.lines.forEach((l) => { const r = spokenNumbers(l.text); for (const n of r.nums) if (!firstLine.has(String(Number(n)))) firstLine.set(String(Number(n)), l.line); for (const d of r.dims) if (!firstDim.has(d)) firstDim.set(d, l.line); });
  const said = new Set([...narr.nums].map((n) => String(Number(n)))), saidDims = narr.dims;

  // ---- allow-list: valid? what does it license?
  const allowNums = new Map(), allowText = new Map(), allowDims = new Set();   // number -> entry
  allow.forEach((a, i) => {
    const tag = `allow[${i}] ${JSON.stringify(a.text)}`;
    if (!a.text) return F('N4', `${tag}: no text`);
    if (!a.source) return F('N4', `${tag}: no source (a trace-table id T.. or a numbers.json key); an allow-list entry must name where the value comes from`);
    if (!a.why) return F('N4', `${tag}: no why (one line: what this value is)`);
    const known = sources.has(a.source) || traceIds.has(a.source);
    if (!known) return F('N4', `${tag}: source "${a.source}" is not in ${TRACE} or ${NUMS}`);
    const sn = sources.get(a.source) || new Set();
    const sc = screenNumbers(a.text);
    for (const n of sc.nums) if (!sn.has(String(Number(n.v)))) F('N4', `${tag}: ${n.v} is not among source ${a.source}'s numbers {${[...sn].join(', ')}}`);
    for (const n of sc.nums) allowNums.set(String(Number(n.v)), a);
    for (const d of sc.dims) allowDims.add(d);
    allowText.set(textKey(a.text), a);
  });

  const times = o.times ? o.times.split(',').map(Number) : (o.sparse ? sampleTimes(seg) : denseTimes(seg));
  const seen = new Map();
  const add = (rule, key, t, msg, sev = 'FAIL') => { const f = seen.get(key) || { rule, sev, msg, times: [] }; f.times.push(t); seen.set(key, f); };
  const lineAt = (t) => { const i = seg.lines.findIndex((l) => t >= l.start - 0.001 && t <= l.end + 0.001); return i < 0 ? (t < seg.lines[0].start ? -1 : seg.lines.length - 1) : i; };
  const shown = [];
  const isFormula = (n) => /=/.test(n) || /[A-Za-z0-9)\]]\s*[+·/^∑√]\s*[A-Za-z0-9(\[]/.test(n.replace(/\d\s*×\s*\d/g, '0'));
  for (const t of times) {
    await S.seek(t);
    const { texts, eqs } = await S.collect();
    for (const q of eqs) {   // a [data-eq] element is one formula, however many inline spans it is built from
      const nq = screenNumbers(q.text).normalized;
      if (isFormula(nq)) { const key = textKey(q.text); if (![...allowText.keys()].some((k) => key === k || key.includes(k) || k.includes(key))) add('N3', 'f' + q.sel + key, t, `${q.sel} "${q.text.slice(0, 50)}": a formula that is not allow-listed. The narration says formulas in words, so list it in SCENE_BEATS.allow with a source (trace-table T.. row or numbers.json key) and a why${HOW}`); }
    }
    for (const x of texts) {
      if (x.inGrid) continue;
      const { nums, dims, normalized } = screenNumbers(x.text);
      const where = `${x.sel} "${x.text.slice(0, 50)}"`;
      shown.push({ t, sel: x.sel, text: x.text });
      // formulas: a text node outside [data-eq] is judged on its own; a [data-eq] element is judged as a whole (see the eqs loop)
      if (!x.inEq && isFormula(normalized)) { const key = textKey(x.text); if (![...allowText.keys()].some((k) => key === k || key.includes(k) || k.includes(key))) add('N3', 'f' + x.sel + key, t, `${where}: a formula that is not allow-listed. The narration says formulas in words, so list it in SCENE_BEATS.allow with a source (trace-table T.. row or numbers.json key) and a why${HOW}`); }
      const inDim = new Set();
      for (const d of dims) {
        for (const p of d.split(' × ')) inDim.add(String(Number(p)));
        if (!saidDims.has(d) && !allowDims.has(d)) add('N2', 'd' + d, t, `${where}: dimension "${d}" is not said as "${d.replace(/ × /g, ' by ')}" in this segment's narration and is not allow-listed`);
      }
      for (const n of nums) {
        const v = String(Number(n.v));
        const ok = said.has(v) || allowNums.has(v);
        if (!ok) { if (!(inDim.has(v) && dims.every((d) => saidDims.has(d) || allowDims.has(d)))) add('N1', 'n' + v + x.sel, t, `${where}: the number ${n.v} is not in this segment's narration (narrated numbers: ${[...said].sort((a, b) => a - b).join(', ') || 'none'}) and is not allow-listed`); }
        else {
          const first = allowNums.has(v) && !said.has(v) ? (allowNums.get(v).line ?? null) : (firstLine.get(v) ?? null);
          if (first !== null && lineAt(t) < first && lineAt(t) >= 0) add('N5', 'e' + v + x.sel, t, `${where}: ${n.v} is on screen during line ${lineAt(t)} but is first said at line ${first} (${seg.lines[first].start.toFixed(2)} s)`, 'WARN');
        }
      }
    }
  }
  const list = [...seen.values()];
  for (const f of list) f.times = [...new Set(f.times)];
  for (const f of list) F(f.rule, `t=${f.times.slice(0, 5).join(',')}${f.times.length > 5 ? ',... (' + f.times.length + ' samples)' : ''}s  ${f.msg}`, f.sev);
  if (o.json) console.log(JSON.stringify({ scene, segment: declared.segment, said: [...said], saidDims: [...saidDims], fails, warns, shownSample: shown.slice(0, 40) }, null, 1));
  else {
    console.log(`text-check ${scene}  segment ${declared.segment}  ${times.length} sample times  narrated numbers {${[...said].sort((a, b) => a - b).join(', ')}}  dimensions {${[...saidDims].join(', ')}}  allow-list ${allow.length}`);
    for (const w of warns) console.log(`  WARN ${w.rule} ${w.msg}`);
    for (const f of fails) console.log(`  FAIL ${f.rule} ${f.msg}`);
    console.log(fails.length ? `TEXT-CHECK: FAIL (${fails.length})` : `TEXT-CHECK: PASS${warns.length ? ` (${warns.length} warning(s))` : ''}`);
  }
} finally { await S.close(); }
process.exit(fails.length ? 1 : 0);
