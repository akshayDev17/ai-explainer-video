#!/usr/bin/env node
// Seek-safety self-test: opens a page with ?selftest and prints SELFTEST PASS / FAIL (exit 0 / 1).
//
//   node selftest-runtime.mjs [<scene | key>] [--work W]
//
// Without a scene it runs the runtime's own regression page (runtime/examples/selftest/index.html). With a scene (path, folder, or segment key) it runs
// Motion.selfTest on that scene: the scene must wire `window.__ready = Motion.loaded().then(() => { if (/selftest/.test(location.search)) Motion.selfTest(M, ...) })`
// (the scene template does). It plays frames in order, then jumps to random frames and compares every element: a frame must look the same jumped-to or played-to.
import { launchChrome } from './_cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { parseArgs, workDir, resolveScene, SKILL_ROOT } from './page-lib.mjs';

const o = parseArgs(process.argv.slice(2), ['work']);
const src = o._[0] ? resolveScene(o._[0], workDir(o)) : path.join(SKILL_ROOT, 'runtime/examples/selftest/index.html');
const br = await launchChrome({ args: ['--allow-file-access-from-files'] });
let code = 1;
try {
  const page = await br.newPage({ width: 1920, height: 1080, scale: 1 });
  await page.goto(pathToFileURL(src).href + '?selftest');
  await page.eval('window.__ready', { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 1500));
  const res = JSON.parse(await page.eval('JSON.stringify({seek: window.__seekcheck || null, asserts: window.__asserts || null, title: document.title, text: document.body.innerText.slice(0,300)})'));
  console.log(JSON.stringify(res));
  const ok = res.seek && res.seek.ok === true && (!res.asserts || res.asserts.ok !== false);
  console.log(ok ? 'SELFTEST PASS' : 'SELFTEST FAIL'); code = ok ? 0 : 1;
} catch (e) { console.error('error: ' + e.message); code = 2; }
await br.close(); process.exit(code);
