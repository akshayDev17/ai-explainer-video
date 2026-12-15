// The skill's scene side is self-contained: no mention of the folders it was developed in, no home-folder skill path, no left-out tooling, no absolute path;
// every file derived from the original skill carries the change mark; the licence files are there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SKILL } from './helpers.mjs';

const BAD = [
  new RegExp('spike' + '\\s?[0-9]', 'i'), new RegExp('~/\\.claude'), new RegExp('providers' + '\\.sh'), new RegExp('eleven' + 'labs', 'i'),
  new RegExp('brand' + '[ -]capture', 'i'), new RegExp('image' + ' plates?', 'i'), new RegExp('/Us' + 'ers/'), new RegExp('PROTO' + 'TYPE'), new RegExp('throw' + 'away'),
];
const OWN = ['runtime', 'components', 'tools/scene', 'tests/scene', 'references/scene-guide.md', 'references/look.md'];
function* files(p) {
  const st = statSync(p);
  if (st.isFile()) { yield p; return; }
  for (const f of readdirSync(p)) { if (/^(vendor|fonts|__pycache__|node_modules)$/.test(f)) continue; yield* files(join(p, f)); }
}
const text = (f) => (/\.(png|woff2|ttf|jpg|mp4)$/i.test(f) ? null : readFileSync(f, 'utf8'));

test('no forbidden mention and no absolute path in the scene side', () => {
  const hits = [];
  for (const o of OWN) for (const f of files(join(SKILL, o))) { const t = text(f); if (t === null) continue; for (const re of BAD) { const m = re.exec(t); if (m) hits.push(`${relative(SKILL, f)}: ${m[0]}`); } }
  assert.deepEqual(hits, []);
});
test('files derived from the original skill carry the change mark; LICENSE and NOTICE are kept', () => {
  const derived = ['tools/scene/lint.mjs', 'tools/scene/gates.py', 'tools/scene/_cdp.mjs', 'runtime/README.md', 'runtime/taste-rules.md', 'runtime/hero3d/hero3d.js', 'runtime/hero3d/tools/fontconv.py',
    'runtime/references/world.md', 'runtime/references/slop.md', 'runtime/references/type.md', 'runtime/references/layout.md', 'runtime/references/judgment.md', 'components/scene.template.html',
    'runtime/examples/selftest/index.html', 'runtime/examples/3d-hero/index.html'];
  for (const f of derived) assert.match(readFileSync(join(SKILL, f), 'utf8'), /CHANGED FOR EXPLAINERS:/, f);
  assert.match(readFileSync(join(SKILL, 'runtime/LICENSE'), 'utf8'), /Apache License/);
  const n = readFileSync(join(SKILL, 'runtime/NOTICE'), 'utf8');
  assert.match(n, /Tejas Makwana/); assert.match(n, /GreenSock Standard "No Charge" License/);
  for (const f of ['runtime/motion.js', 'runtime/vendor/gsap.min.js']) assert.ok(existsSync(join(SKILL, f)), f);
});
test('every tool of tools/scene has a section in its README', () => {
  const readme = readFileSync(join(SKILL, 'tools/scene/README.md'), 'utf8');
  for (const f of readdirSync(join(SKILL, 'tools/scene'))) if (/\.(mjs|py)$/.test(f) && !/^(page-lib|check-list|look-lib|spoken|_cdp)\./.test(f)) assert.ok(readme.includes(f), `${f} is not described in tools/scene/README.md`);
});
