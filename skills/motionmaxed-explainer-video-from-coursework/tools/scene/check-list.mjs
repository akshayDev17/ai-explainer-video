// The seven pre-render checks of a scene, as commands: shared by run-checks.mjs (one scene, one command) and scene-status.mjs (all scenes).
// Not a CLI. Every command takes the work folder explicitly, so a copy of the work folder is checked as itself.
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { workPaths, segmentOf } from './page-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => +v.toFixed(2);

// Times for the page-chrome lint: 0.6 s after every line starts (thinned to at most 16), and the final hold.
export function lintTimes(beatsInputPath, key) {
  try {
    const seg = segmentOf(JSON.parse(readFileSync(beatsInputPath, 'utf8')), key);
    const starts = seg.lines.map((l) => r2(l.start + 0.6));
    const step = Math.max(1, Math.ceil(starts.length / 15));
    const picked = starts.filter((_, i) => i % step === 0);
    picked.push(r2(seg.windowDur - 0.04));
    return [...new Set(picked)].filter((t) => t >= 0 && t <= seg.windowDur).join(',');
  } catch { return '1,5,9'; }
}

// scene: path of index.html; key: segment key; work: the work folder. Returns [{ name, args, pass }] (args run under `node`).
export function checkCommands(scene, key, work, { lint } = {}) {
  const P = workPaths(work);
  const tool = (n) => join(here, n);
  return [
    { name: 'beat-check', args: [tool('beat-check.mjs'), scene, '--work', work], pass: /BEAT-CHECK: PASS/ },
    { name: 'layout-check', args: [tool('layout-check.mjs'), scene, '--work', work], pass: /LAYOUT-CHECK: PASS/ },
    { name: 'text-check', args: [tool('text-check.mjs'), scene, '--work', work], pass: /TEXT-CHECK: PASS/ },
    { name: 'look-check', args: [tool('look-check.mjs'), scene, '--work', work], pass: /LOOK-CHECK: PASS/ },
    { name: 'lint', args: [tool('lint.mjs'), scene, '--times', lint || lintTimes(P.beatsInput, key)], pass: /GATE G5: PASS/ },
    { name: 'selftest', args: [tool('selftest-runtime.mjs'), scene], pass: /SELFTEST PASS/ },
    { name: 'density-check', args: [tool('density-check.mjs'), scene, '--work', work], pass: /DENSITY-CHECK: PASS/ },
  ];
}

export const runCommand = (c, cwd) => new Promise((res) => {
  const p = spawn('node', c.args, { cwd });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => res({ name: c.name, ok: code === 0 && c.pass.test(out), code, out, tail: out.trim().split('\n').slice(-2).join(' | ').slice(0, 220) }));
});
