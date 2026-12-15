// lint (gate G5), selftest-runtime, run-checks, scene-status, new-scene, shot, review-shots, min-text-scan on small fixtures. Needs system Chrome (and ffmpeg for sheets).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { makeWork, writeScene, scene, run, chromeSkip, ffmpegSkip } from './helpers.mjs';

let W;
before(() => { if (!chromeSkip) W = makeWork(); });
after(() => { if (W) W.dispose(); });
const lint = (name, html) => { writeScene(W.work, name, html); return run('lint.mjs', [name === 'x' ? name : join(W.work, 'scenes', name, 'index.html'), '--times', '3,8,14,20'], W.work); };
const corner = (attrs = '') => scene({ html_extra: `<div id="corner" ${attrs} class="abs t-label" style="left:1790px;top:40px">17</div>`, js_extra: "M.enter('#corner', { at: B.f('title'), frames: 12, from: { opacity: 0 } });" });

test('lint passes a clean scene', { skip: chromeSkip }, () => { const r = lint('clean', scene()); assert.equal(r.code, 0, r.out); assert.match(r.out, /GATE G5: PASS/); });
test('lint fails a stray corner label (C1), and refuses the data-grid / data-ui exemption on a lone label (X1)', { skip: chromeSkip }, () => {
  const a = lint('corner', corner()); assert.equal(a.code, 1, a.out); assert.match(a.out, /C1 .*FAIL/);
  for (const attr of ['data-grid', 'data-ui']) { const r = lint('corner-' + attr, corner(attr)); assert.equal(r.code, 1, r.out); assert.match(r.out, /X1 .*FAIL/); }
});
test('lint accepts a real pixel grid that prints coordinates, because it is marked data-grid', { skip: chromeSkip }, () => {
  const cells = []; for (let r = 0; r < 11; r++) for (let c = 0; c < 14; c++) cells.push(`<div class="cell" style="left:${110 + c * 64}px;top:${96 + r * 64}px;width:64px;height:64px"></div>`);
  const labs = []; for (let c = 0; c < 14; c++) labs.push(`<div class="abs t-label" style="left:${112 + c * 64}px;top:58px;width:60px;text-align:center">${c}</div>`);
  const grid = (attr) => scene({ html_extra: `<div ${attr} id="g2">${cells.join('')}${labs.join('')}</div>`, js_extra: "M.enter('#g2', { at: B.f('title'), frames: 12, from: { opacity: 0 } });" });
  const ok = lint('gridok', grid('data-grid')); assert.equal(ok.code, 0, ok.out);
});
test('selftest passes a pure scene and fails one that is not a function of time', { skip: chromeSkip }, () => {
  writeScene(W.work, 'pure', scene());
  assert.equal(run('selftest-runtime.mjs', ['pure', '--work', W.work], W.work).code, 0);
  writeScene(W.work, 'impure', scene({ js_extra: "M.tl.call(() => { document.querySelector('#stride').textContent = 'r' + Math.random(); }, null, 1.0);" }));
  const r = run('selftest-runtime.mjs', ['impure', '--work', W.work], W.work); assert.equal(r.code, 1, r.out); assert.match(r.out, /SELFTEST FAIL/);
});
test('selftest with no scene runs the runtime regression page', { skip: chromeSkip }, () => {
  const r = run('selftest-runtime.mjs', [], W.work); assert.equal(r.code, 0, r.out); assert.match(r.out, /SELFTEST PASS/);
});
test('run-checks: one command runs the six checks, writes checks-output.txt, and exits 1 when one fails', { skip: chromeSkip }, () => {
  writeScene(W.work, 'rc-ok', scene());
  const ok = run('run-checks.mjs', ['rc-ok', '--work', W.work, '--parallel'], W.work); assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /RUN-CHECKS: PASS \(all six\)/);
  const saved = readFileSync(join(W.work, 'scenes/rc-ok/checks-output.txt'), 'utf8');
  for (const l of ['BEAT-CHECK: PASS', 'LAYOUT-CHECK: PASS', 'TEXT-CHECK: PASS', 'LOOK-CHECK: PASS', 'GATE G5: PASS', 'SELFTEST PASS']) assert.ok(saved.includes(l), l);
  writeScene(W.work, 'rc-bad', scene({ kernel_text: '11 × 12 kernel' }));
  const bad = run('run-checks.mjs', ['rc-bad', '--work', W.work, '--no-write'], W.work); assert.equal(bad.code, 1, bad.out); assert.match(bad.out, /RUN-CHECKS: FAIL \(text-check\)/);
  assert.equal(existsSync(join(W.work, 'scenes/rc-bad/checks-output.txt')), false);
});
test('scene-status: NOT STARTED, REDO (missing records), FINISHED', { skip: chromeSkip }, () => {
  // beats-input has one segment, fx-01
  let r = run('scene-status.mjs', ['--work', W.work, '--no-rerun'], W.work); assert.equal(r.code, 0, r.out); assert.match(r.out, /fx-01\s+NOT STARTED/);
  writeScene(W.work, 'fx-01', scene());
  r = run('scene-status.mjs', ['--work', W.work, '--no-rerun'], W.work); assert.equal(r.code, 1, r.out); assert.match(r.out, /fx-01\s+REDO/); assert.match(r.out, /missing storyboard.md/);
  for (const f of ['storyboard.md', 'component-log.md', 'gate-flags.md', 'review-notes.md', 'scene-trace.md', 'metrics.md', 'review-contact-sheet.png']) writeFileSync(join(W.work, 'scenes/fx-01', f), 'x');
  run('run-checks.mjs', ['fx-01', '--work', W.work], W.work);
  r = run('scene-status.mjs', ['--work', W.work], W.work); assert.equal(r.code, 0, r.out); assert.match(r.out, /fx-01\s+FINISHED/); assert.match(r.out, /all segments finished/);
  writeScene(W.work, 'fx-01', scene({ stride_text: 'stride 5' }));   // the saved PASS is stale: the re-run must catch it
  r = run('scene-status.mjs', ['--work', W.work], W.work); assert.equal(r.code, 1, r.out); assert.match(r.out, /text-check does not pass when re-run/);
});
test('new-scene creates the folder from the template, refuses to overwrite, and rejects a key that is not a segment', { skip: chromeSkip }, () => {
  rmSync(join(W.work, 'scenes/fx-01'), { recursive: true, force: true });
  const a = run('new-scene.mjs', ['fx-01', '--work', W.work], W.work); assert.equal(a.code, 0, a.out);
  const html = readFileSync(join(W.work, 'scenes/fx-01/index.html'), 'utf8'); assert.ok(!html.includes('SEGMENT_KEY')); assert.match(html, /segment: 'fx-01'/);
  assert.equal(run('new-scene.mjs', ['fx-01', '--work', W.work], W.work).code, 1);
  assert.equal(run('new-scene.mjs', ['nope', '--work', W.work], W.work).code, 1);
  // and the freshly made scene passes the beat, layout and look checks as it is (the template is a working scene)
  for (const t of ['beat-check.mjs', 'look-check.mjs']) { const r = run(t, ['fx-01', '--work', W.work, ...(t === 'beat-check.mjs' ? ['--allow-uncovered'] : [])], W.work); assert.equal(r.code, 0, r.out); }
});
test('shot, review-shots (--times and --onsets) and make-sheet', { skip: chromeSkip || ffmpegSkip }, () => {
  writeScene(W.work, 'rs', scene());
  const png = join(W.work, 'one.png'); const s = run('shot.mjs', ['rs', '5.6', png, '--work', W.work], W.work); assert.equal(s.code, 0, s.out); assert.ok(readFileSync(png).length > 5000);
  const a = run('review-shots.mjs', ['rs', '--times', '1.2,6,12', '--work', W.work, '--out', join(W.work, 'shots-a'), '--sheet', join(W.work, 'sheet-a.png')], W.work); assert.equal(a.code, 0, a.out);
  assert.deepEqual(readdirSync(join(W.work, 'shots-a')).sort(), ['t01.20.png', 't06.00.png', 't12.00.png']); assert.ok(existsSync(join(W.work, 'sheet-a.png')));
  const b = run('review-shots.mjs', ['rs', '--onsets', '--work', W.work, '--out', join(W.work, 'shots-b')], W.work); assert.equal(b.code, 0, b.out);
  assert.equal(readdirSync(join(W.work, 'shots-b')).length, 7);   // 6 beats at line starts + 0.5 s, and the final hold
});
test('min-text-scan passes a scene whose text is 28 px or more and fails one with smaller effective text', { skip: chromeSkip }, () => {
  writeScene(W.work, 'mt-ok', scene());
  assert.equal(run('min-text-scan.mjs', ['mt-ok', '--work', W.work, '--step', '2'], W.work).code, 0);
  writeScene(W.work, 'mt-bad', scene({ html_extra: '<div id="grp" style="position:absolute;left:1300px;top:300px;transform:scale(0.6);transform-origin:0 0"><div class="abs t-body">forty px at 0.6 is 24</div></div>', js_extra: "M.enter('#grp', { at: B.f('jump'), frames: 12, from: { opacity: 0 } });" }));
  const r = run('min-text-scan.mjs', ['mt-bad', '--work', W.work, '--step', '2'], W.work); assert.equal(r.code, 1, r.out); assert.match(r.out, /UNDER\s+24 px/);
});
