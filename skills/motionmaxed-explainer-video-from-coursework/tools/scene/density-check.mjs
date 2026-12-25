#!/usr/bin/env node
// density-check: pictures, not text (D55). A scene where TEXT carries the explanation fails, even when every other check passes: the narration is heard and the
// subtitles show the words, so the screen's job is the picture. The skill's lint catches slide LAYOUTS (a headline with bullets, a kicker); this check measures how
// much text is on screen and whether the narration itself is printed.
//
//   node density-check.mjs <scene | key> [--work W] [--beats-input f] [--times a,b] [--json]
//
// Sample times: as text-check and layout-check (dense: frame 0, each line start + 0.6 s and end - 0.05 s, every timed word onset + 0.5 s, the final hold).
// At each sample, the visible text (opacity >= 0.5 after every ancestor, inside the frame) is grouped into RUNS: text nodes on one line that sit close together
// (a sentence animated word by word is one run, however many spans build it) and lines stacked tightly under the same left edge (a wrapped block is one run).
// A WORD is a token that holds two or more letters and is not a pure hex value ("0A", "CE", "0x32" are values, not words); digits and symbols are not words.
//
//   D1  a run holds more than 6 words (a label, not a sentence; a [data-header] diagram title may hold 8)                                       FAIL
//   D2  more than 15 words are visible at once (labels across the whole frame)                                                                 FAIL
//   D3  a run repeats 5 or more consecutive words of this segment's narration: the narration is printed on screen (the subtitles do that job)    FAIL
//   D4  (warning) more than 12 words are visible at once                                                                                        WARN
// Exempt: text inside [data-grid] or [data-ui] (the values of a grid, a byte row, a table being filled are the picture).
// The thresholds are fixed here, not flags: a scene is fixed by turning text into a picture, never by loosening the check (skill rule 14).
// LIMITS (stated): text drawn into a canvas, an image or CSS ::before content is not seen; a long text split into far-apart pieces counts as several runs (D2 still
// counts every word); the 5-word echo compares words after lower-casing and dropping punctuation, so a paraphrase of the narration passes and is judged by eye on the
// contact sheet. Exit 0 clean, 1 any FAIL, 2 bad usage.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs, workDir, workPaths, resolveScene, openScene, loadBeatsInput, denseTimes, segmentOf } from './page-lib.mjs';

export const LIMITS = { runWords: 6, headerWords: 8, visibleFail: 15, visibleWarn: 12, echo: 5 };

export const words = (s) => s.split(/\s+/).filter((t) => /[A-Za-z]{2,}/.test(t) && !/^(0x)?[0-9A-Fa-f]{2,8}[,.;:]?$/.test(t));
export const normWords = (s) => s.toLowerCase().replace(/[^a-z0-9'\s-]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);

// Group text items ({ text, box: [x0,y0,x1,y1], h, header }) into runs.
export function toRuns(items) {
  const left = [...items].sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0]);
  const lines = [];
  for (const it of left) {   // same line: vertical overlap of at least half the shorter height, and a horizontal gap under 1.2 line heights
    const ln = lines.find((L) => { const ov = Math.min(L.box[3], it.box[3]) - Math.max(L.box[1], it.box[1]); const gap = Math.max(it.box[0] - L.box[2], L.box[0] - it.box[2]); return ov >= 0.5 * Math.min(L.h, it.h) && gap < 1.2 * Math.max(L.h, it.h); });
    if (ln) { ln.parts.push(it); ln.box = [Math.min(ln.box[0], it.box[0]), Math.min(ln.box[1], it.box[1]), Math.max(ln.box[2], it.box[2]), Math.max(ln.box[3], it.box[3])]; ln.h = Math.max(ln.h, it.h); ln.header = ln.header || it.header; }
    else lines.push({ parts: [it], box: [...it.box], h: it.h, header: it.header });
  }
  for (const L of lines) L.parts.sort((a, b) => a.box[0] - b.box[0]);
  lines.sort((a, b) => a.box[1] - b.box[1]);
  const runs = [];
  for (const L of lines) {   // stacked lines of one block: the next line starts within one line height below, at the same left edge (within one line height)
    const r = runs.find((R) => { const last = R.lines[R.lines.length - 1]; return L.box[1] - last.box[3] < 0.6 * L.h && L.box[1] >= last.box[1] && Math.abs(L.box[0] - last.box[0]) < L.h; });
    if (r) r.lines.push(L); else runs.push({ lines: [L] });
  }
  return runs.map((R) => {
    const text = R.lines.map((L) => L.parts.map((p) => p.text).join(' ')).join(' ').replace(/\s+/g, ' ').trim();
    return { text, words: words(text).length, header: R.lines.some((L) => L.header), box: [Math.min(...R.lines.map((L) => L.box[0])), R.lines[0].box[1], Math.max(...R.lines.map((L) => L.box[2])), R.lines[R.lines.length - 1].box[3]].map((v) => +v.toFixed(0)) };
  });
}

// The longest stretch of consecutive words a run shares with the narration (as a list of words).
export function echoOf(runText, narrWords) {
  const a = normWords(runText); if (a.length < LIMITS.echo) return [];
  const grams = new Set(); for (let i = 0; i + LIMITS.echo <= narrWords.length; i++) grams.add(narrWords.slice(i, i + LIMITS.echo).join(' '));
  let best = [];
  for (let i = 0; i + LIMITS.echo <= a.length; i++) if (grams.has(a.slice(i, i + LIMITS.echo).join(' '))) { let j = i + LIMITS.echo; const narr = ` ${narrWords.join(' ')} `; while (j < a.length && narr.includes(` ${a.slice(i, j + 1).join(' ')} `)) j++; if (j - i > best.length) best = a.slice(i, j); }
  return best;
}

const COLLECT = `(() => {
  const W = innerWidth, H = innerHeight, out = [];
  const op = (e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden') return 0; o *= parseFloat(s.opacity); } return o; };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const p = n.parentElement; if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE)$/.test(p.tagName)) continue;
    const txt = n.textContent.replace(/\\s+/g, ' ').trim(); if (!txt) continue;
    if (p.closest('[data-grid],[data-ui]')) continue;
    if (op(p) < 0.5) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    const rs = [...rg.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5 && q.right > 0 && q.bottom > 0 && q.left < W && q.top < H); if (!rs.length) continue;
    const box = [Math.min(...rs.map((q) => q.left)), Math.min(...rs.map((q) => q.top)), Math.max(...rs.map((q) => q.right)), Math.max(...rs.map((q) => q.bottom))];
    out.push({ text: txt, box, h: Math.max(...rs.map((q) => q.height)), header: !!p.closest('[data-header]') });
  }
  return out;
})()`;

const isMain = (() => { try { return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]); } catch { return false; } })();
if (isMain) {
  const o = parseArgs(process.argv.slice(2), ['work', 'beats-input', 'times']);
  if (!o._[0]) { console.error('usage: density-check.mjs <scene | key> [--work W] [--beats-input f] [--times a,b] [--json]'); process.exit(2); }
  const work = workDir(o), P = workPaths(work);
  const scene = resolveScene(o._[0], work);
  const bi = loadBeatsInput(o['beats-input'] || P.beatsInput);
  const S = await openScene(scene, { beats: bi });
  const fails = new Map(), warns = new Map();
  const add = (m, key, rule, t, msg) => { const f = m.get(key) || { rule, msg, times: [] }; f.times.push(t); m.set(key, f); };
  let maxVisible = 0, maxRun = 0;
  try {
    const declared = await S.json('window.SCENE_BEATS || null');
    if (!declared) { console.error('error: the scene declares no window.SCENE_BEATS'); process.exit(2); }
    const seg = segmentOf(bi, declared.segment);
    if (!seg) { console.error(`error: segment "${declared.segment}" not in beats-input.json`); process.exit(2); }
    const narr = normWords(seg.lines.map((l) => l.text).join(' '));
    const times = o.times ? o.times.split(',').map(Number) : denseTimes(seg);
    for (const t of times) {
      await S.seek(t);
      const runs = toRuns(JSON.parse(await S.page.eval(`JSON.stringify(${COLLECT})`, { timeout: 30000 })));
      const visible = runs.reduce((s, r) => s + r.words, 0);
      maxVisible = Math.max(maxVisible, visible);
      for (const r of runs) {
        maxRun = Math.max(maxRun, r.words);
        const cap = r.header ? LIMITS.headerWords : LIMITS.runWords;
        const q = JSON.stringify(r.text.slice(0, 70));
        if (r.words > cap) add(fails, 'D1' + r.text, 'D1', t, `${q} at [${r.box}]: ${r.words} words in one run (a label holds at most ${cap}${r.header ? ', as a data-header title' : ''}). Show this idea as a picture; keep only the name or value as a label`);
        const e = echoOf(r.text, narr);
        if (e.length) add(fails, 'D3' + e.join(' '), 'D3', t, `${q}: prints ${e.length} consecutive words of the narration ("${e.join(' ')}"). The narration is heard and subtitled; draw what it says instead`);
      }
      if (visible > LIMITS.visibleFail) add(fails, 'D2', 'D2', t, `${visible} words visible at once (at most ${LIMITS.visibleFail}): the frame is reading, not showing`);
      else if (visible > LIMITS.visibleWarn) add(warns, 'D4', 'D4', t, `${visible} words visible at once (more than ${LIMITS.visibleWarn}); check the contact sheet that the picture, not the text, carries the idea`);
    }
    const fmt = (f) => `${f.rule} t=${[...new Set(f.times)].slice(0, 5).join(',')}${f.times.length > 5 ? `,... (${f.times.length} samples)` : ''}s  ${f.msg}`;
    if (o.json) console.log(JSON.stringify({ scene, segment: declared.segment, samples: times.length, maxVisible, maxRun, fails: [...fails.values()].map(fmt), warns: [...warns.values()].map(fmt) }, null, 1));
    else {
      console.log(`density-check ${scene}  segment ${declared.segment}  ${times.length} sample times  most words visible at once ${maxVisible}  longest run ${maxRun} words`);
      for (const w of warns.values()) console.log(`  WARN ${fmt(w)}`);
      for (const f of fails.values()) console.log(`  FAIL ${fmt(f)}`);
      console.log(fails.size ? `DENSITY-CHECK: FAIL (${fails.size})` : `DENSITY-CHECK: PASS${warns.size ? ` (${warns.size} warning(s))` : ''}`);
    }
  } finally { await S.close(); }
  process.exit(fails.size ? 1 : 0);
}
