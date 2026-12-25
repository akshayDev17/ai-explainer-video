#!/usr/bin/env node
// run-checks: the seven pre-render checks of one scene, one command: beat-check, layout-check, text-check, look-check, lint (gate G5), selftest, density-check (D55).
//
//   node run-checks.mjs <key | scene> [--work W] [--parallel] [--lint-times 1,5,9] [--no-write] [--json]
//
// Runs each check as its own process (each opens its own Chrome), prints every output under a "## <name>" heading, and writes the same text to
// <scene folder>/checks-output.txt (the record scene-status looks for; --no-write skips it). Inputs are the work folder's own files (see README.md).
// Exit 0 when all seven pass, 1 when any fails, 2 bad usage.
import { writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs, workDir, resolveScene } from './page-lib.mjs';
import { checkCommands, runCommand } from './check-list.mjs';
import { basename } from 'node:path';

const o = parseArgs(process.argv.slice(2), ['work', 'lint-times']);
if (!o._[0]) { console.error('usage: run-checks.mjs <key | scene> [--work W] [--parallel] [--lint-times 1,5,9] [--no-write] [--json]'); process.exit(2); }
const work = workDir(o);
const scene = resolveScene(o._[0], work);
const key = basename(dirname(scene));
const cmds = checkCommands(scene, key, work, { lint: o['lint-times'] });
const t0 = Date.now();
const results = o.parallel ? await Promise.all(cmds.map((c) => runCommand(c, work))) : [];
if (!o.parallel) for (const c of cmds) results.push(await runCommand(c, work));
let text = '';
for (const r of results) text += `## ${r.name}\n${r.out.trimEnd()}\n`;
if (!o['no-write']) writeFileSync(`${dirname(scene)}/checks-output.txt`, text);
const bad = results.filter((r) => !r.ok);
if (o.json) console.log(JSON.stringify({ scene, ok: !bad.length, seconds: +((Date.now() - t0) / 1000).toFixed(1), checks: results.map((r) => ({ name: r.name, ok: r.ok, code: r.code, tail: r.tail })) }, null, 1));
else {
  process.stdout.write(text);
  console.log(`\nrun-checks ${key}: ${results.map((r) => `${r.name} ${r.ok ? 'PASS' : 'FAIL'}`).join(', ')}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  console.log(bad.length ? `RUN-CHECKS: FAIL (${bad.map((r) => r.name).join(', ')})` : 'RUN-CHECKS: PASS (all seven)');
}
process.exit(bad.length ? 1 : 0);
