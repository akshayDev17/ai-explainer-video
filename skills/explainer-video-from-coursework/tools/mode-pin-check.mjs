#!/usr/bin/env node
// PROTOTYPE - throwaway (spike/tracer-1, stage 9b). SPIKE ADDITION, never merged. Decision D35: ONE Chrome mode and flag set per film.
// Reads the film's render config (the pin: mode, Chrome binary, flags, and the speed options the user consented to) and the <segment>.render.json
// sidecar next to every part, and fails the film when any part was rendered in a different mode, binary, flag set or option set.
//   node tools/mode-pin-check.mjs --config <film-render-config.json> --parts <dir> [--keys k1,k2,k3]
// Exit 0 = every part matches the pin; 1 = at least one differs (or a part has no sidecar); 2 = bad usage.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const a = process.argv.slice(2), g = (n, d) => { const i = a.indexOf('--' + n); return i === -1 ? d : a[i + 1]; };
const ROLE = g('role', 'final'), CFG = g('config'), DIR = g('parts'), KEYS = g('keys') ? g('keys').split(',') : null;
if (!CFG || !DIR) { console.error('usage: mode-pin-check.mjs --config <film-render-config.json> --parts <dir> [--keys a,b,c] [--role final]'); process.exit(2); }
const cfg = JSON.parse(readFileSync(CFG, 'utf8'));
const fsha = (flags) => createHash('sha1').update([...flags].filter((f) => !f.startsWith('--remote-debugging-port') && !f.startsWith('--user-data-dir')).sort().join('\n')).digest('hex').slice(0, 12);
const pinSha = fsha(cfg.flags);
const sidecars = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.render.json')) sidecars.push(p); } };
if (KEYS) { for (const k of KEYS) { const p = join(resolve(DIR), k, `part-${k}.render.json`); if (existsSync(p)) sidecars.push(p); } }   // with --keys: exactly <dir>/<key>/part-<key>.render.json, never stale copies elsewhere under the dir
else walk(resolve(DIR));
const problems = [], seen = [];
for (const p of sidecars) {
  const r = JSON.parse(readFileSync(p, 'utf8'));
  if ((r.role || 'final') !== ROLE) continue;                 // side tests (lever measurements, A/B stills) are outside the film unless asked for with --role
  if (KEYS && !KEYS.includes(r.segment)) continue;
  seen.push(r.segment);
  const why = [];
  if (r.mode !== cfg.mode) why.push(`mode ${r.mode} != pinned ${cfg.mode}`);
  if (r.chrome !== cfg.chrome) why.push(`Chrome binary differs (${r.chrome})`);
  if (fsha(r.flags) !== pinSha) why.push(`flag set differs (sha ${fsha(r.flags)} != ${pinSha})`);
  if (r.format !== cfg.options.format) why.push(`frame format ${r.format} != pinned ${cfg.options.format}`);
  if (Boolean(r.dedup) !== Boolean(cfg.options.dedup)) why.push(`frame skipping ${r.dedup} != pinned ${cfg.options.dedup}`);
  console.log(`  ${why.length ? 'x' : 'ok'}  ${String(r.segment).padEnd(10)} mode ${r.mode.padEnd(9)} flags ${fsha(r.flags)} format ${r.format} dedup ${r.dedup}  ${p}`);
  if (why.length) problems.push(`${r.segment}: ${why.join('; ')}`);
}
if (KEYS) for (const k of KEYS) if (!seen.includes(k)) problems.push(`${k}: no render.json sidecar found under ${DIR}`);
console.log(`pin: mode ${cfg.mode}, flags ${pinSha}, ${cfg.chrome}`);
if (problems.length) { console.log(`MODE-PIN FAIL: ${problems.length} segment(s) do not match the film's pin`); problems.forEach((x) => console.log('   - ' + x)); process.exit(1); }
console.log(`MODE-PIN PASS: ${seen.length} segment(s) all rendered in the pinned mode`);
