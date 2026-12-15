// PROTOTYPE - throwaway. Runs the absorbed runtime's regression page and prints PASS/FAIL (exit 0/1).
//   node selftest-runtime.mjs [path/to/index.html]   default: motionmaxed/examples/selftest/index.html
import { launchChrome } from './motionmaxed/scripts/_cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(process.argv[2] || path.join(here, 'motionmaxed/examples/selftest/index.html'));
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
