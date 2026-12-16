// look-gen and look-check: the stylesheet is generated from look.json; a scene with its own colours, a stale look.css or an overridden token fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeWork, writeScene, scene, run, chromeSkip, LOOK } from './helpers.mjs';
import { buildCss, checkLook, sha256 } from '../../tools/scene/look-lib.mjs';

test('look-lib: the css carries the tokens, the type classes and the hash; validation names what is wrong (no browser)', () => {
  const css = buildCss(LOOK, 'abc123');
  assert.match(css, /--accent: #B3500A;/); assert.match(css, /\.t-label\s+\{ font-size: 28px;/); assert.match(css, /sha256 abc123/); assert.match(css, /background-image: linear-gradient/);
  assert.equal(checkLook(LOOK).errors.length, 0);
  const bad = structuredClone(LOOK); delete bad.tokens['--accent']; bad.tokens['--ink'] = 'blue'; bad.type.scale_px.label = 24;
  const e = checkLook(bad).errors.join('\n'); assert.match(e, /--accent is missing/); assert.match(e, /--ink must be a #rrggbb/); assert.match(e, /below 28 px/);
  assert.match(checkLook(LOOK, '.x{color:var(--nope)}').warnings.join(), /--nope/);
});
test('look-gen writes look.css beside look.json and into _kit/look; a bad look writes nothing', () => {
  const work = mkdtempSync(join(tmpdir(), 'look-gen-')); mkdirSync(join(work, 'look')); mkdirSync(join(work, '_kit'));
  writeFileSync(join(work, 'look/look.json'), JSON.stringify(LOOK));
  const r = run('look-gen.mjs', ['--work', work], work); assert.equal(r.code, 0, r.out);
  const a = readFileSync(join(work, 'look/look.css'), 'utf8'), b = readFileSync(join(work, '_kit/look/look.css'), 'utf8');
  assert.equal(a, b); assert.match(a, new RegExp(sha256(readFileSync(join(work, 'look/look.json')))));
  const bad = structuredClone(LOOK); delete bad.tokens['--ink-soft']; writeFileSync(join(work, 'look/look.json'), JSON.stringify(bad));
  const g = run('look-gen.mjs', ['--work', work, '--out', join(work, 'x.css')], work); assert.equal(g.code, 1); assert.match(g.out, /--ink-soft is missing/); assert.equal(existsSync(join(work, 'x.css')), false);
});

let W;
before(() => { if (!chromeSkip) W = makeWork(); });
after(() => { if (W) W.dispose(); });
const check = (name, html) => { writeScene(W.work, name, html); return run('look-check.mjs', [name, '--work', W.work], W.work); };
const fails = (name, html, rule) => { const r = check(name, html); assert.equal(r.code, 1, r.out); assert.match(r.out, new RegExp(`FAIL ${rule}\\b`), r.out); return r; };

test('look-check passes a scene that keeps to the look', { skip: chromeSkip }, () => { const r = check('clean', scene()); assert.equal(r.code, 0, r.out); assert.match(r.out, /LOOK-CHECK: PASS/); assert.match(r.out, /look.css current/); });
test('own colours fail (L4): a hex literal in the scene style, a style attribute, a script string', { skip: chromeSkip }, () => {
  fails('own1', scene({ head: '#title{color:#ff0000}' }), 'L4');
  fails('own2', scene({ html_extra: '<div id="x" class="abs t-body" style="left:1500px;top:100px;color:rgb(10,20,30)">own</div>' }), 'L4');
  fails('own3', scene({ js_extra: "document.getElementById('title').dataset.c = '#00ff00';" }), 'L4');
  fails('font', scene({ head: '#title{font-family:Arial}' }), 'L4');
});
test('a scene that redefines a token fails (L3)', { skip: chromeSkip }, () => { fails('override', scene({ head: ':root{--accent:var(--ink)}' }), 'L3'); });
test('a stale look.css fails (L2) until look-gen is run again', { skip: chromeSkip }, () => {
  const lookPath = join(W.work, 'look/look.json'); const orig = readFileSync(lookPath, 'utf8');
  try {
    const edited = JSON.parse(orig); edited.tokens['--accent'] = '#A04008'; writeFileSync(lookPath, JSON.stringify(edited, null, 1));
    const r = fails('stale', scene(), 'L2'); assert.match(r.out, /--accent #B3500A -> #A04008/);
    assert.equal(run('look-gen.mjs', ['--work', W.work], W.work).code, 0);
    assert.equal(check('stale', scene()).code, 0);
  } finally { writeFileSync(lookPath, orig); run('look-gen.mjs', ['--work', W.work], W.work); }
});
