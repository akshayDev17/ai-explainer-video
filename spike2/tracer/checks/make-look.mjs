#!/usr/bin/env node
// PROTOTYPE - throwaway. Generates work/look/look.css from work/look/look.json (the only way look.css is produced).
//   node make-look.mjs [--look <look.json>] [--out <look.css>]
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLook, buildCss } from './look-lib.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const a = process.argv.slice(2), g = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const lookPath = resolve(g('look', join(here, '../../../../work/look/look.json')));
const out = resolve(g('out', join(dirname(lookPath), 'look.css')));
const { look, hash } = loadLook(lookPath);
writeFileSync(out, buildCss(look, hash));
console.log(`look.css written: ${out}\n  from ${lookPath} sha256 ${hash.slice(0, 12)}  accent ${look.tokens['--accent']}`);
