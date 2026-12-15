#!/usr/bin/env node
// look-check: is every scene's stylesheet generated from look.json, and does the scene keep to the look?
//
//   node look-check.mjs [<scene | key>...] [--work W] [--look <look.json>] [--json]
//
// Defaults: --look <work>/look/look.json; with no scene given, every <work>/scenes/*/index.html. For each scene it checks, in order:
//   L1  the scene links a look.css, and the file exists
//   L2  that look.css is byte-for-byte what look-gen builds from the CURRENT look.json (sha256 in its header); a stale file is
//       reported as STALE with the tokens that changed (this is the check that catches a look edited mid-run)
//   L3  in a browser, every look token resolves on the page to the value in look.json (a scene that redefines --accent fails)
//   L4  the scene's own <style>, style="" attributes and script strings contain no hex / rgb() / hsl() colour and no font-family
//       (colours come from var(--token)); svg fill / stroke attributes too
//   L5  contrast of the look itself (computed once): ink on ground >= 7, ink-soft >= 4.5, accent >= 4.5, accent-ink on accent-tint >= 4.5,
//       and no text token within 10 of a Tailwind zinc grey (the lint's V4 rule)
// Exit 0 all pass, 1 any fault, 2 bad usage.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadLook, buildCss } from './look-lib.mjs';
import { launchChrome } from './_cdp.mjs';
import { parseArgs, workDir, workPaths, resolveScene } from './page-lib.mjs';

const o = parseArgs(process.argv.slice(2), ['work', 'look']);
const flag = (n) => !!o[n];
const work = workDir(o);
let scenes = o._.map((x) => resolveScene(x, work));
if (!scenes.length) {
  const dir = workPaths(work).scenes;
  if (existsSync(dir)) scenes = readdirSync(dir).sort().map((k) => join(dir, k, 'index.html')).filter((p) => existsSync(p));
}
if (!scenes.length) { console.error('usage: look-check.mjs [<scene | key>...] [--work W] [--look look.json]   (no scene given and none found in <work>/scenes)'); process.exit(2); }
const lookPath = resolve(o.look || workPaths(work).look);
if (!existsSync(lookPath)) { console.error(`error: look.json not found: ${lookPath}`); process.exit(2); }
const { look, hash } = loadLook(lookPath);
const expected = buildCss(look, hash);

const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (x, y) => { const [p, q] = [lum(x), lum(y)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
const faults = []; const notes = [];
const T = look.tokens;
const rule = (name, ok, got, want) => { notes.push(`${ok ? 'ok  ' : 'FAIL'} L5 ${name}: ${got.toFixed(2)} (needs >= ${want})`); if (!ok) faults.push({ scene: '(look)', rule: 'L5', msg: `${name} contrast ${got.toFixed(2)} < ${want}` }); };
rule('ink on ground', contrast(T['--ink'], T['--ground']) >= 7, contrast(T['--ink'], T['--ground']), 7);
rule('ink-soft on ground', contrast(T['--ink-soft'], T['--ground']) >= 4.5, contrast(T['--ink-soft'], T['--ground']), 4.5);
rule('accent on ground', contrast(T['--accent'], T['--ground']) >= 4.5, contrast(T['--accent'], T['--ground']), 4.5);
rule('accent-ink on accent-tint', contrast(T['--accent-ink'], T['--accent-tint']) >= 4.5, contrast(T['--accent-ink'], T['--accent-tint']), 4.5);
for (const k of ['--ink', '--ink-soft', '--accent', '--accent-ink']) {
  const n = parseInt(T[k].slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  for (const z of [[0xd4, 0xd4, 0xd8], [0xa1, 0xa1, 0xaa], [0x71, 0x71, 0x7a], [0x52, 0x52, 0x5b]]) {
    const d = Math.hypot(c[0] - z[0], c[1] - z[1], c[2] - z[2]);
    if (d <= 10) { notes.push(`FAIL L5 ${k} ${T[k]} is within ${d.toFixed(1)} of a Tailwind zinc grey (lint rule V4)`); faults.push({ scene: '(look)', rule: 'L5', msg: `${k} near zinc` }); }
  }
}

const parseTokens = (css) => { const m = /\/\* tokens (\{.*\}) \*\//.exec(css); try { return m ? JSON.parse(m[1]) : null; } catch { return null; } };
const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

const br = await launchChrome({ args: ['--allow-file-access-from-files'] });
try {
  for (const sc of scenes) {
    const path = resolve(sc); const name = path;
    if (!existsSync(path)) { faults.push({ scene: name, rule: 'L1', msg: 'scene not found' }); continue; }
    const html = readFileSync(path, 'utf8');
    // L1
    const lm = /<link[^>]+href="([^"]*look\.css)"/.exec(html);
    if (!lm) { faults.push({ scene: name, rule: 'L1', msg: 'the scene does not link a look.css (add <link rel="stylesheet" href="...look.css">)' }); continue; }
    const cssPath = resolve(dirname(path), lm[1]);
    if (!existsSync(cssPath)) { faults.push({ scene: name, rule: 'L1', msg: `linked look.css not found: ${cssPath}` }); continue; }
    // L2
    const css = readFileSync(cssPath, 'utf8');
    if (css !== expected) {
      const sha = (/GENERATED from look\.json \(sha256 ([0-9a-f]{64})\)/.exec(css) || [])[1];
      const old = parseTokens(css) || {}; const diffs = [];
      for (const k of new Set([...Object.keys(old), ...Object.keys(T)])) if (old[k] !== T[k]) diffs.push(`${k} ${old[k] ?? '(none)'} -> ${T[k] ?? '(removed)'}`);
      faults.push({ scene: name, rule: 'L2', msg: `STALE: look.css was generated from look.json sha256 ${sha ? sha.slice(0, 12) : '(unknown)'} but look.json is now ${hash.slice(0, 12)}${diffs.length ? '; changed tokens: ' + diffs.join(', ') : '; tokens unchanged, other look fields changed'}. Run: node tools/scene/look-gen.mjs` });
    }
    // L3
    const page = await br.newPage({ width: 1920, height: 1080, scale: 1 });
    await page.goto(pathToFileURL(path).href, { timeout: 45000 });
    try { await page.eval('document.fonts ? document.fonts.ready.then(() => 1) : 1', { timeout: 20000 }); } catch {}
    const got = JSON.parse(await page.eval(`JSON.stringify(Object.fromEntries(${JSON.stringify(Object.keys(T))}.map(k => [k, getComputedStyle(document.documentElement).getPropertyValue(k).trim()])))`));
    await page.close();
    const norm = (s) => String(s).replace(/\s+/g, ' ').toLowerCase();
    for (const [k, v] of Object.entries(T)) if (norm(got[k]) !== norm(v)) faults.push({ scene: name, rule: 'L3', msg: `the page resolves ${k} to "${got[k]}" but look.json says "${v}" (a stale look.css or a scene override)` });
    // L4
    const scan = (text, offset, what) => {
      for (const m of text.matchAll(/#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|\brgba?\s*\(|\bhsla?\s*\(/g))
        faults.push({ scene: name, rule: 'L4', msg: `${what} line ${lineOf(html, offset + m.index)}: colour literal "${m[0]}" (use var(--token))` });
      for (const m of text.matchAll(/font-family\s*:/g)) faults.push({ scene: name, rule: 'L4', msg: `${what} line ${lineOf(html, offset + m.index)}: font-family (the look sets the face)` });
    };
    for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) scan(m[1], m.index + m[0].indexOf(m[1]), '<style>');
    for (const m of html.matchAll(/\sstyle="([^"]*)"/g)) scan(m[1], m.index, 'style=""');
    for (const m of html.matchAll(/\s(?:fill|stroke|stop-color|color|bgcolor)="(#[0-9a-fA-F]{3,8}|rgba?\([^"]*)"/g)) faults.push({ scene: name, rule: 'L4', msg: `attribute line ${lineOf(html, m.index)}: colour literal "${m[1]}" (use var(--token))` });
    for (const m of html.matchAll(/<script(?![^>]*\ssrc)[^>]*>([\s\S]*?)<\/script>/g))
      for (const q of m[1].matchAll(/['"`](#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8})['"`]/g)) faults.push({ scene: name, rule: 'L4', msg: `<script> line ${lineOf(html, m.index + m[0].indexOf(m[1]) + q.index)}: colour literal ${q[0]} (use 'var(--token)' or read the token)` });
    notes.push(`scene ${name}: look.css ${css === expected ? 'current' : 'STALE'}, ${faults.filter((f) => f.scene === name).length} fault(s)`);
  }
} finally { await br.close(); }

if (flag('json')) console.log(JSON.stringify({ look: lookPath, sha256: hash, faults, notes }, null, 1));
else {
  console.log(`look-check  look.json ${lookPath}  sha256 ${hash.slice(0, 12)}  accent ${T['--accent']}`);
  for (const n of notes) console.log('  ' + n);
  for (const f of faults) console.log(`  FAIL ${f.rule} ${f.scene}\n       ${f.msg}`);
  console.log(faults.length ? `LOOK-CHECK: FAIL (${faults.length} fault(s))` : 'LOOK-CHECK: PASS');
}
process.exit(faults.length ? 1 : 0);
