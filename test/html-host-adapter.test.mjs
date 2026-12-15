// html host adapter (D34/D35/D39): the opt-in additions to the shared render tools, checked offline against a tiny fixture scene
// (test/fixtures/html-host/work): the host's query parsing and awaited seek, the stale-frame check and its seeded fault, the mode-pin check, the same-port
// pre-check, the film config, the parallel launcher, and that the older skills' defaults did not move (Chrome argv, frame files, stage ids).
// Tests that drive Chrome skip with a clear message where no system Chrome (or ffmpeg) is installed, as thumbnail.test.mjs does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync, chmodSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './helpers.mjs';

const SKILL = join(ROOT, 'skills', 'explainer-video-from-coursework');
const TOOLS = join(SKILL, 'tools');
const WORK = join(ROOT, 'test', 'fixtures', 'html-host', 'work');   // scenes/tiny, scenes/tinyb, audio/beats-input.json
const { findSystemChrome } = await import(pathToFileURL(join(TOOLS, 'chromium.mjs')).href);
const { runFrames } = await import(pathToFileURL(join(TOOLS, 'frame-dedup.mjs')).href);

const chrome = (() => { try { return findSystemChrome(); } catch { return null; } })();
const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const NO_CHROME = !chrome && 'no system Chrome (set CHROME_BIN)';
const NO_RENDER = NO_CHROME || (!ffmpeg && 'no ffmpeg');
const NOT_UNIX = process.platform === 'win32' && 'needs a POSIX shell';

const tmp = [];
const scratch = () => { const d = mkdtempSync(join(tmpdir(), 'html-host-test-')); tmp.push(d); return d; };
process.on('exit', () => { for (const d of tmp) rmSync(d, { recursive: true, force: true }); });
const node = (script, args, opts = {}) => spawnSync(process.execPath, [join(TOOLS, script), ...args], { encoding: 'utf8', ...opts });
// a free TCP port range of n consecutive ports, away from the ports the spikes and real films use
const freePorts = async (n) => {
  for (let base = 9700 + Math.floor(Math.random() * 90); base < 9795; base += n) {
    const servers = [];
    try {
      for (let i = 0; i < n; i++) await new Promise((res, rej) => { const s = createServer(); s.once('error', rej); s.listen(base + i, '127.0.0.1', () => { servers.push(s); res(); }); });
      return base;
    } catch { /* taken, try the next range */ } finally { servers.forEach(s => s.close()); }
  }
  throw new Error('no free port range');
};
// the red, green, blue of the centre of a PNG, read through ffmpeg (one pixel)
const rgbOf = (png) => [...spawnSync('ffmpeg', ['-v', 'error', '-i', png, '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: 'buffer' }).stdout];

/* ---------------- the host: query parsing and the awaited seek ---------------- */

test('settle check, awaited seek: the host waits for an async __seek and no first screenshot is stale', { skip: NO_CHROME }, async () => {
  const port = await freePorts(1);
  const r = node('settle-check.mjs', ['--work', WORK, '--scene', 'tiny', '--mode', 'software', '--from', '1', '--frames', '6', '--port', String(port), '--await', '1']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const res = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.equal(res.stale, 0, '0 stale frames on the awaited path');
  assert.equal(res.awaited, true);
});

test('settle check, seeded fault: a host that does not await the seek shows stale frames and the check fails', { skip: NO_CHROME }, async () => {
  const port = await freePorts(1);
  const r = node('settle-check.mjs', ['--work', WORK, '--scene', 'tiny', '--mode', 'software', '--from', '1', '--frames', '6', '--port', String(port), '--await', '0']);
  assert.equal(r.status, 1, 'exit 1 = the check FAILS the scene: ' + r.stdout + r.stderr);
  const res = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.ok(res.stale > 0, `stale frames found (${res.stale})`);
  assert.equal(res.awaited, false);
});

test('host query parsing: scene key, work dir and window start t0 reach the page, and renderAt seeks the scene on its own clock (t - t0)', { skip: NO_RENDER }, async () => {
  const dir = scratch(), port = await freePorts(1), log = join(dir, 'renders.jsonl');
  // window starts at 10 s, a still at 11 s: the scene is seeked to 1 s, red = round(1 * 100) = 100. Without t0 it would be seeked to 11 s: red = 76.
  const r = node('render.mjs', ['--scene', 'src/scene-html.html?scene=tiny', '--scene-key', 'tiny', '--work', WORK, '--mode', 'software', '--range', '10,12',
    '--shots', '11', '--shot-dir', dir, '--port', String(port), '--renders-log', log]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /\[guard\] page reports scene "tiny" = expected/);
  const [red, green, blue] = rgbOf(join(dir, 't000011.png'));
  assert.ok(Math.abs(red - 100) <= 2 && green === 0 && blue === 0, `rgb ${red},${green},${blue} (expected red 100: the scene was seeked to t - t0 = 1 s)`);
  const row = JSON.parse(readFileSync(log, 'utf8').trim().split('\n').pop());
  assert.deepEqual([row.kind, row.segment, row.mode, row.format], ['stills', 'tiny', 'software', 'png']);
});

test('wrong-video guard: a render asked for another scene key than the page reports exits 4 and names both', { skip: NO_RENDER }, async () => {
  const dir = scratch(), port = await freePorts(1);
  const r = node('render.mjs', ['--scene', 'src/scene-html.html?scene=tiny', '--scene-key', 'not-this-one', '--work', WORK, '--mode', 'software',
    '--shots', '1', '--shot-dir', dir, '--port', String(port)]);
  assert.equal(r.status, 4, r.stdout + r.stderr);
  assert.match(r.stderr, /wrong-video guard: .*reports scene "tiny".*"not-this-one"/);
  assert.deepEqual(readdirSync(dir), [], 'no frame was captured');
});

/* ---------------- the same-port pre-check ---------------- */

test('same-port pre-check: a render on a port another process already holds exits 3 before launching any browser', async () => {
  const dir = scratch(), port = await freePorts(1);
  const fake = join(dir, 'chrome-never-launched.sh');   // the guard fires before Chrome is spawned; if it did spawn, this leaves a marker
  writeFileSync(fake, `#!/bin/sh\ntouch "${join(dir, 'LAUNCHED')}"\n`); chmodSync(fake, 0o755);
  const holder = createServer(); await new Promise(res => holder.listen(port, '127.0.0.1', res));
  try {
    const r = await new Promise(res => { const c = spawn(process.execPath, [join(TOOLS, 'render.mjs'), '--scene', 'src/scene-html.html?scene=tiny', '--scene-key', 'tiny',
      '--work', WORK, '--mode', 'software', '--shots', '1', '--shot-dir', dir, '--port', String(port)], { env: { ...process.env, CHROME_BIN: fake } });
      let err = ''; c.stderr.on('data', d => err += d); c.on('close', code => res({ code, err })); });
    assert.equal(r.code, 3, r.err);
    assert.match(r.err, new RegExp(`port ${port} is already in use`));
    assert.equal(existsSync(join(dir, 'LAUNCHED')), false, 'no browser was started');
  } finally { holder.close(); }
});

/* ---------------- the mode-pin check ---------------- */

// a film's pin and one part with its render.json sidecar, as render.mjs writes them
const PIN = { mode: 'gpu', chrome: '/chrome', flags: ['--headless=new', '--no-sandbox'], options: { format: 'png', dedup: false } };
const writePart = (parts, key, over = {}) => {
  mkdirSync(join(parts, key), { recursive: true });
  writeFileSync(join(parts, key, `part-${key}.render.json`), JSON.stringify({ segment: key, role: 'final', mode: 'gpu', chrome: '/chrome',
    flags: [...PIN.flags, '--remote-debugging-port=9999'], format: 'png', dedup: false, ...over }));
};
const pinCheck = (cfg, parts, keys) => { const c = join(scratch(), 'film.json'); writeFileSync(c, JSON.stringify(cfg)); return node('mode-pin-check.mjs', ['--config', c, '--parts', parts, '--keys', keys.join(',')]); };

test('mode-pin check: a clean film passes (the debugging port may differ per segment)', () => {
  const parts = scratch(); ['a', 'b', 'c'].forEach((k, i) => writePart(parts, k, { flags: [...PIN.flags, `--remote-debugging-port=${9451 + i}`] }));
  const r = pinCheck(PIN, parts, ['a', 'b', 'c']);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /MODE-PIN PASS: 3 segment\(s\)/);
});

test('mode-pin check, seeded fault: one segment rendered in another mode fails the film and names it', () => {
  const parts = scratch(); ['a', 'b', 'c'].forEach(k => writePart(parts, k));
  writePart(parts, 'b', { mode: 'software', flags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
  const r = pinCheck(PIN, parts, ['a', 'b', 'c']);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /MODE-PIN FAIL: 1 segment/);
  assert.match(r.stdout, /b: mode software != pinned gpu; flag set differs/);
});

test('mode-pin check: a part without a sidecar, and a lever the pin did not consent to (frame skipping), both fail', () => {
  const parts = scratch(); writePart(parts, 'a'); writePart(parts, 'b', { dedup: true });
  const r = pinCheck(PIN, parts, ['a', 'b', 'c']);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /b: frame skipping true != pinned false/);
  assert.match(r.stdout, /c: no render\.json sidecar found/);
});

/* ---------------- the film config: keys and windows come from beats-input.json ---------------- */

// film-config runs `<chrome> --version`; a stand-in binary keeps this test independent of the installed Chrome
const fakeChrome = () => { const f = join(scratch(), 'chrome'); writeFileSync(f, '#!/bin/sh\necho "Fake Chrome 1.2.3"\n'); chmodSync(f, 0o755); return f; };
const filmConfig = (work, extra = []) => { const out = join(scratch(), 'film.json');
  const r = node('film-config.mjs', ['--work', work, '--film', 'test-film', '--out', out, ...extra], { env: { ...process.env, CHROME_BIN: fakeChrome() } });
  return { r, cfg: existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null }; };

test('film config: segment keys, windows and frame counts are read from beats-input.json, with the pin and the consented defaults', { skip: NOT_UNIX }, () => {
  const { r, cfg } = filmConfig(WORK);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(Object.keys(cfg.segments), ['tiny', 'tinyb']);
  assert.deepEqual(cfg.segments, { tiny: { t0: 0, t1: 0.1, frames: 3 }, tinyb: { t0: 0.1, t1: 0.2, frames: 3 } });
  assert.deepEqual([cfg.film, cfg.mode, cfg.fps, cfg.chrome_version], ['test-film', 'gpu', 30, 'Fake Chrome 1.2.3']);
  assert.deepEqual(cfg.options, { format: 'png', jpeg_quality: null, dedup: false, parallel: true }, 'PNG, frame skipping off, parallel on (D39 defaults)');
  assert.ok(cfg.flags.includes('--ignore-gpu-blocklist') && !cfg.flags.includes('--disable-gpu'), 'gpu mode: no --disable-gpu');
  assert.match(cfg.consent.jpeg_transport, /NOT consented/);
});

test('film config: no typed-in seconds: other keys and windows give other segments, and frame counts are cumulative-rounded so they sum to the track', { skip: NOT_UNIX }, () => {
  const dir = scratch(); mkdirSync(join(dir, 'audio'));
  writeFileSync(join(dir, 'audio', 'beats-input.json'), JSON.stringify({ segments: [{ key: 'x1', t0: 0, t1: 1.01 }, { key: 'x2', t0: 1.01, t1: 2.02 }, { key: 'x3', t0: 2.02, t1: 3.03 }] }));
  const { r, cfg } = filmConfig(dir, ['--mode', 'software', '--fps', '30']);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(Object.keys(cfg.segments), ['x1', 'x2', 'x3']);
  const frames = Object.values(cfg.segments).map(s => s.frames);
  assert.equal(frames.reduce((a, b) => a + b, 0), Math.round(3.03 * 30), 'the windows add up to the narration track, no drift');
  assert.deepEqual(frames, [30, 31, 30], "ends round to 30, 61, 91");
  assert.equal(cfg.mode, 'software');
  assert.ok(cfg.flags.includes('--disable-gpu'));
});

/* ---------------- the parallel launcher, end to end ---------------- */

test('render-film.sh: renders the config\'s segments in parallel on consecutive ports, each guarded and self-identifying, and the pin check passes', { skip: NO_RENDER || NOT_UNIX }, async () => {
  const dir = scratch(), out = join(dir, 'parts'), cfg = join(dir, 'film.json'), log = join(dir, 'renders.jsonl'), port0 = await freePorts(2);
  assert.equal(node('film-config.mjs', ['--work', WORK, '--film', 'test-film', '--out', cfg, '--mode', 'software']).status, 0);
  const r = spawnSync('bash', [join(TOOLS, 'render-film.sh'), '--work', WORK, '--config', cfg, '--out', out, '--port0', String(port0), '--renders-log', log], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr + ['tiny', 'tinyb'].map(k => existsSync(join(out, `render-${k}.log`)) ? readFileSync(join(out, `render-${k}.log`), 'utf8') : '').join('\n'));
  const side = k => JSON.parse(readFileSync(join(out, k, `part-${k}.render.json`), 'utf8'));
  for (const [i, k] of ['tiny', 'tinyb'].entries()) {
    assert.ok(existsSync(join(out, k, `part-${k}.mp4`)), `${k} part exists`);
    assert.deepEqual([side(k).segment, side(k).scene_reported_by_page, side(k).frames, side(k).mode, side(k).format, side(k).dedup], [k, k, 3, 'software', 'png', false]);
    assert.equal(side(k).port, port0 + i, 'each segment has its own port');
    assert.equal(side(k).sha256.length, 64);
  }
  assert.equal(readFileSync(log, 'utf8').trim().split('\n').length, 2, 'one ledger row per render');
  const pin = node('mode-pin-check.mjs', ['--config', cfg, '--parts', out, '--keys', 'tiny,tinyb']);
  assert.equal(pin.status, 0, pin.stdout);
});

/* ---------------- the older skills' defaults did not move ---------------- */

test('default Chrome launch (no new flag) is the legacy one: headless shell flags with --disable-gpu, in the same order, and no port pre-check', { skip: NOT_UNIX }, async () => {
  const dir = scratch(), argvFile = join(dir, 'argv.txt'), fake = join(dir, 'chrome');
  writeFileSync(fake, `#!/bin/sh\nprintf '%s\\n' "$@" > "${argvFile}"\nsleep 5\n`); chmodSync(fake, 0o755);
  const port = await freePorts(1);
  const holder = createServer(); await new Promise(res => holder.listen(port, '127.0.0.1', res));   // the port is busy: the legacy path does not look
  const c = spawn(process.execPath, [join(TOOLS, 'render.mjs'), '--scene', 'src/scene-diagram.html?scene=x', '--work', dir, '--port', String(port)], { env: { ...process.env, CHROME_BIN: fake }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40 && !existsSync(argvFile); i++) await new Promise(r => setTimeout(r, 100));
    assert.ok(existsSync(argvFile), 'Chrome was launched');
    const argv = readFileSync(argvFile, 'utf8').trim().split('\n');
    assert.deepEqual(argv.slice(0, -1), ['--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files',
      '--disable-lcd-text', '--font-render-hinting=none', `--remote-debugging-port=${port}`, '--window-size=1920,1080']);
    assert.match(argv.at(-1), /src\/scene-diagram\.html\?scene=x&work=/, 'no t0, no extra query for a non-html host');
  } finally { c.kill(); holder.close(); }
});

// runFrames prints its progress line with process.stdout.write; keep it out of the test report
const quiet = async (fn) => { const w = process.stdout.write; process.stdout.write = () => true; try { return await fn(); } finally { process.stdout.write = w; } };
// a fake page for runFrames: the state is the current time in whole tenths of a second, so frames repeat in runs
const fakePage = (stepsPerSecond) => { let t = 0; const shots = []; return { shots,
  evaluate: async (e) => { if (e.startsWith('window.renderAt')) { t = parseFloat(/\(([^)]*)\)/.exec(e)[1]); return null; }
    if (e.includes('getAnimations') && !e.includes('outerHTML')) return 0; if (e.includes('__blindSpots')) return 0;
    return 'h' + Math.floor(t * stepsPerSecond); },
  screenshot: async () => { const b = Buffer.from('frame@' + t); shots.push(t); return b; } }; };

test('frame skipping default is unchanged: identical page states are reused, frames are PNG files; --dedup off captures every frame, ext jpg names them .jpg', async () => {
  const run = async (extra) => { const dir = scratch(), p = fakePage(5); const stats = await quiet(() => runFrames({ dir, fps: 10, tStart: 0, tEnd: 2, evaluate: p.evaluate, screenshot: p.screenshot, log: () => {}, ...extra })); return { dir, stats, p }; };
  const def = await run({});
  assert.deepEqual([def.stats.total, def.stats.screenshots, def.stats.reused], [20, 10, 10], 'default: skip repeated states');
  assert.equal(readdirSync(def.dir).filter(f => f.endsWith('.png')).length, 20);
  const plain = await run({ dedup: false });
  assert.deepEqual([plain.stats.screenshots, plain.stats.reused], [20, 0], 'dedup off: every frame photographed');
  const jpg = await run({ dedup: false, ext: 'jpg' });
  assert.equal(readdirSync(jpg.dir).filter(f => f.endsWith('.jpg')).length, 20);
  assert.deepEqual(Object.keys(def.stats.ms), ['seek', 'probe', 'shot']);
});

test('frame skipping is switched off by a host that reports a blind spot (canvas/video the markup hash cannot see)', async () => {
  const p = fakePage(5), dir = scratch();
  const evaluate = async (e) => e.includes('__blindSpots') ? 1 : p.evaluate(e);
  const stats = await quiet(() => runFrames({ dir, fps: 10, tStart: 0, tEnd: 1, evaluate, screenshot: p.screenshot, log: () => {} }));
  assert.equal(stats.reused, 0);
  assert.match(stats.disabledWhy, /canvas\/video/);
});

test('stage ids: every id the tool always knew validates, an unknown id is still refused unless --any-stage-id is passed', () => {
  const run = (stage, extra = []) => { const out = scratch(); return spawnSync(process.execPath, [join(TOOLS, 'stamp.mjs'), 'begin', '--out', out, '--video', '01', '--stage', stage, ...extra], { encoding: 'utf8' }); };
  for (const id of ['3', '4', '4b', '5', '6', '6b', '7', '8']) assert.equal(run(id).status, 0, `stage ${id} validates as before`);
  assert.equal(run('12a').status, 1, 'an id outside the old list is refused by default');
  assert.match(run('12a').stderr, /--stage must be one of 3, 4, 4b, 5, 6, 6b, 7, 8$/m, 'the old message, unchanged');
  assert.equal(run('12a', ['--any-stage-id']).status, 0);
  assert.equal(run('abc', ['--any-stage-id']).status, 1, 'the pattern is digits then up to two lowercase letters');
});
