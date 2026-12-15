#!/usr/bin/env node
// look-gen: writes look.css from look.json (the only way look.css is produced). A look edit goes through look.json and this tool, never through look.css.
//
//   node look-gen.mjs [--work W] [--look <look.json>] [--out <look.css>]
//
// Defaults: --look <work>/look/look.json, --out beside it (<work>/look/look.css). When <work>/_kit/look/ exists, the same file is also written there (scenes link
// ../../_kit/look/look.css). The look is validated first (required tokens, colours as #rrggbb, type scale, 28 px floor); a bad look writes nothing and exits 1.
// Exit 0 written, 1 invalid look, 2 bad usage.
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadLook, buildCss, checkLook } from './look-lib.mjs';
import { parseArgs, workDir, workPaths, SKILL_ROOT } from './page-lib.mjs';

const o = parseArgs(process.argv.slice(2), ['work', 'look', 'out']);
const work = workDir(o);
const lookPath = resolve(o.look || workPaths(work).look);
if (!existsSync(lookPath)) { console.error(`error: look.json not found: ${lookPath} (derive the look first, see references/look.md; or pass --look / --work)`); process.exit(2); }
const { look, hash } = loadLook(lookPath);
const kitCssPath = join(SKILL_ROOT, 'components/kit.css');
const { errors, warnings } = checkLook(look, existsSync(kitCssPath) ? readFileSync(kitCssPath, 'utf8') : '');
for (const w of warnings) console.log('warn: ' + w);
if (errors.length) { for (const e of errors) console.error('error: ' + e); console.error('look.css not written'); process.exit(1); }
const css = buildCss(look, hash);
const outs = [resolve(o.out || join(dirname(lookPath), 'look.css'))];
const kitDir = join(work, '_kit/look');
if (!o.out && existsSync(join(work, '_kit'))) { mkdirSync(kitDir, { recursive: true }); outs.push(join(kitDir, 'look.css')); }
for (const p of outs) writeFileSync(p, css);
console.log(`look.css written: ${outs.join(', ')}\n  from ${lookPath} sha256 ${hash.slice(0, 12)}  accent ${look.tokens['--accent']}`);
