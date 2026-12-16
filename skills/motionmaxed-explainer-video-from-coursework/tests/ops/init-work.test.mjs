import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, renameSync, readdirSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { node, tmp, stubSkill } from './helpers.mjs';

const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const init = (stub, args) => node(join(stub.ops, 'init-work.mjs'), args);

test('creates the layout, copies whatever the skill has into _kit, writes RUN.json', () => {
  const stub = stubSkill(), work = join(tmp(), 'run1');
  const r = init(stub, ['--work', work, '--source', join(work, '..', 'nothing.md'), '--name', 'My Run 1']);
  assert.equal(r.code, 0, r.err);
  for (const d of ['audio', 'script', 'look', 'scenes', 'render', 'final', 'ledger', '_kit/runtime', '_kit/components', '_kit/look']) assert.ok(existsSync(join(work, d)), d);
  assert.equal(readFileSync(join(work, '_kit/runtime/vendor/gsap.min.js'), 'utf8'), '// gsap stub\n');
  assert.ok(existsSync(join(work, '_kit/components/kit.css')));
  const run = JSON.parse(readFileSync(join(work, 'RUN.json'), 'utf8'));
  assert.equal(run.name, 'my-run-1'); assert.match(run.created, /^\d{4}-\d{2}-\d{2}$/); assert.ok(run.invoked_at); assert.ok('harness' in run); assert.ok('skill' in run);
  assert.deepEqual(run.groups, {});
});

test('idempotent: a second run copies nothing, keeps name, created and invoked_at, and keeps a kit file the author changed', () => {
  const stub = stubSkill(), work = join(tmp(), 'run2');
  init(stub, ['--work', work, '--name', 'first']);
  const before = JSON.parse(readFileSync(join(work, 'RUN.json'), 'utf8'));
  writeFileSync(join(work, '_kit/components/chip.js'), '// the kit author extended this\n');
  writeFileSync(join(work, '_kit/components/new-component.js'), '// added by the first scene author\n');
  const again = init(stub, ['--work', work, '--name', 'second']);
  assert.match(again.out, /0 copied/); assert.match(again.out, /1 kept/);
  assert.equal(readFileSync(join(work, '_kit/components/chip.js'), 'utf8'), '// the kit author extended this\n');
  assert.ok(existsSync(join(work, '_kit/components/new-component.js')));
  const after = JSON.parse(readFileSync(join(work, 'RUN.json'), 'utf8'));
  assert.equal(after.name, 'first'); assert.equal(after.created, before.created); assert.equal(after.invoked_at, before.invoked_at);
  const refreshed = init(stub, ['--work', work, '--refresh']);
  assert.match(refreshed.out, /1 refreshed/);
  assert.equal(readFileSync(join(work, '_kit/components/chip.js'), 'utf8'), '// chip stub\n');
});

test('missing pieces are copied on a later run (the skill grew a component), not before', () => {
  const stub = stubSkill(), work = join(tmp(), 'run3');
  init(stub, ['--work', work]);
  writeFileSync(join(stub.root, 'components', 'annot.js'), '// annot stub\n');
  const r = init(stub, ['--work', work]);
  assert.match(r.out, /components: 1 copied/);
  assert.ok(existsSync(join(work, '_kit/components/annot.js')));
});

test('relocatable: no copied file mentions the work folder path; the moved folder works again and stays idempotent', () => {
  const stub = stubSkill(), parent = tmp(), work = join(parent, 'run4');
  init(stub, ['--work', work]);
  for (const f of walk(work)) if (!f.endsWith('RUN.json')) assert.ok(!readFileSync(f, 'utf8').includes(work), `${f} mentions the work folder`);
  const moved = join(parent, 'moved-elsewhere');
  renameSync(work, moved);
  const r = init(stub, ['--work', moved]);
  assert.equal(r.code, 0, r.err); assert.match(r.out, /0 copied/);
  assert.equal(JSON.parse(readFileSync(join(moved, 'RUN.json'), 'utf8')).name, 'run4');
});

test('look: no look.json leaves look/ empty; with one, look.css is generated and mirrored into _kit/look', () => {
  const stub = stubSkill(), work = join(tmp(), 'run5');
  const first = init(stub, ['--work', work]);
  assert.match(first.out, /no look\.json yet/); assert.deepEqual(readdirSync(join(work, 'look')), []);
  writeFileSync(join(work, 'look', 'look.json'), JSON.stringify({ name: 'series-look' }));
  const second = init(stub, ['--work', work]);
  assert.match(second.out, /look\.css generated/);
  assert.match(readFileSync(join(work, 'look', 'look.css'), 'utf8'), /series-look/);
  assert.match(readFileSync(join(work, '_kit/look/look.css'), 'utf8'), /series-look/);
  assert.ok(existsSync(join(work, '_kit/look/look.json')));
});

test('a missing runtime or components folder in the skill is reported, not fatal', () => {
  const stub = stubSkill(), work = join(tmp(), 'run6');
  rmSync(join(stub.root, 'components'), { recursive: true });
  const r = init(stub, ['--work', work]);
  assert.equal(r.code, 0, r.err); assert.match(r.out, /components: missing in the skill/);
  mkdirSync(join(work, 'scenes', 'x'), { recursive: true });                    // an existing folder is topped up, not recreated
  assert.match(init(stub, ['--work', work]).out, /topped up/);
});

test('environment line: warns on node older than 22, and prints both resolved Chrome paths, warning when they differ or one is unresolved', async () => {
  const { environmentLines } = await import('../../tools/ops/init-work.mjs');
  assert.match((await environmentLines({ nodeVersion: '20.11.0' }))[0], /^WARNING: node 20\.11\.0 is older than 22/);
  assert.match((await environmentLines({ nodeVersion: '22.1.0' }))[0], /ok/);
  const stub = stubSkill(), d = tmp(), a = join(d, 'chrome-a'), b = join(d, 'chrome-b');
  writeFileSync(a, ''); writeFileSync(b, '');
  const run = (env) => { const work = join(tmp(), 'run'); return node(join(stub.ops, 'init-work.mjs'), ['--work', work], { env: { ...process.env, ...env } }).out; };
  const same = run({ CHROME_PATH: a, CHROME_BIN: a });
  assert.ok(same.includes(`scene tools (CHROME_PATH or the usual places): ${a}`)); assert.ok(same.includes(`shared render tools (CHROME_BIN or the Playwright cache): ${a}`));
  assert.doesNotMatch(same, /different Chromes/);
  const diff = run({ CHROME_PATH: a, CHROME_BIN: b });
  assert.ok(diff.includes(a) && diff.includes(b)); assert.match(diff, /WARNING: the scene tools and the shared render tools resolve to different Chromes/);
  const missing = run({ CHROME_PATH: a, CHROME_BIN: join(d, 'nope') });
  assert.match(missing, /shared render tools .*UNRESOLVED \(CHROME_BIN is set but not found/); assert.match(missing, /WARNING: a Chrome is unresolved/);
});
