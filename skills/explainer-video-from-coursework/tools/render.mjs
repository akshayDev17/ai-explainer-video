// Headless frame renderer + encoder. No npm dependencies.
//
//   node tools/render.mjs --shots 5,12,22,30,45,60,72,82,90   # quick visual QA
//   node tools/render.mjs                                     # full render + encode + mux
//   node tools/render.mjs --fps 24 --keep-frames             # options
//
// Pipeline: Chromium (CDP) -> PNG sequence -> ffmpeg H.264 -> mux narration.

import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync, renameSync, readFileSync, appendFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createConnection } from 'node:net';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { chromiumBinOrExit, modePin, COMMON_FLAGS } from './chromium.mjs';
import { runFrames } from './frame-dedup.mjs';
import { requireNode, requireCmd } from './env.mjs';

requireNode();

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ---------- args ---------- */
const argv = process.argv.slice(2);
const flag = (name, def = null) => {
  const i = argv.indexOf('--' + name);
  return i === -1 ? def : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true);
};
const SHOTS = flag('shots');
const FPS = parseInt(flag('fps', '30'), 10);
const KEEP_FRAMES = !!flag('keep-frames', false);
const PORT = parseInt(flag('port', '9333'), 10);
const QUALITY = flag('crf', '18');
// Which scene file to render, and where stills go. Lets us render the hand-written
// scene and the DSL-driven scene through an identical pipeline for comparison.
const SCENE = String(flag("scene", "src/scene-diagram.html?scene=srp-split"));
const SHOT_DIR = flag('shot-dir');
const OUT_NAME = String(flag('name', 'video'));
const NARR = String(flag('narration', 'out/narration.wav'));
// "t0,t1" — render only this slice of the timeline, for per-segment assembly
const RANGE = flag('range');
const OUTDIR = String(flag('outdir', 'out'));
// the per-video work dir (timeline.js + scenes/ + manifest.json live here)
const WORK = String(flag('work', ''));

/* ---- SPIKE CHANGE (stages 9a to 9c, spike/tracer-1) - PROTOTYPE, throwaway. Everything below that mentions MODE, FILM_CONFIG, FORMAT,
   SCENE_KEY, DEDUP or RENDERS_LOG is additive: without those flags this tool behaves as before, except that renderAt is now AWAITED (9a, D34:
   a scene whose renderAt returns a promise, or needs a presented frame, used to give a stale first screenshot after a seek). ---- */
const MODE = flag('mode', null);                       // gpu | software (system Chrome, recorded flags) | null = the legacy headless shell
const FILM_CONFIG = flag('film-config', null);         // the film's render config: its pinned mode, binary and flags win over --mode
/* SPEED LEVERS ARE OPTIONS, never imposed (user's standing rule, stage 9). Each has a named default, comes from the film's render config
   (options: { format, jpeg_quality, dedup }) unless a flag overrides it, and is recorded in the sidecar and in renders.jsonl.
   Named defaults when there is no film config: format png (lossless), dedup per the legacy tool (on); with a film config: whatever it says. */
const _cfg = (() => { const p = flag('film-config', null); try { return p ? (JSON.parse(readFileSync(p, 'utf8')).options || {}) : {}; } catch { return {}; } })();
const FORMAT = String(flag('format', _cfg.format ?? 'png'));          // frame transport: png (lossless) | jpeg (lossy: can change pixels)
const JPEG_Q = parseInt(flag('quality', String(_cfg.jpeg_quality ?? 92)), 10);
const SCENE_KEY = flag('scene-key', null);             // the wrong-video guard: the page must report this scene
const DEDUP = flag('dedup', null) !== null ? flag('dedup') !== 'off' : (_cfg.dedup ?? true);   // --dedup on|off: frame skipping on page state
const RENDERS_LOG = flag('renders-log', null);         // append one row per render here (ledger/renders.jsonl)
const ROLE = String(flag('role', 'final'));
const NOTE = flag('note', null);
const sha256File = f => createHash('sha256').update(readFileSync(f)).digest('hex');
const isPortFree = port => new Promise(res => {
  const sock = createConnection({ host: '127.0.0.1', port: Number(port) });
  sock.once('connect', () => { sock.destroy(); res(false); });
  sock.once('error', () => { sock.destroy(); res(true); });
  setTimeout(() => { sock.destroy(); res(true); }, 750);
});
const T_START = Date.now();

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- CDP client over Node's built-in WebSocket ---------- */
async function connect(port) {
  let target = null;
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (target) break;
    } catch {}
  }
  if (!target) throw new Error('Chromium did not expose a page target');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  });
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const myId = ++id;
    pending.set(myId, m => m.error ? reject(new Error(method + ': ' + JSON.stringify(m.error))) : resolve(m.result));
    ws.send(JSON.stringify({ id: myId, method, params }));
  });
  return { send, close: () => { try { ws.close(); } catch {} } };
}

/* ---------- main ---------- */
/* browser: the pinned film config wins; then --mode; else the legacy shell with --disable-gpu */
let pin = null, filmCfg = null;
if (FILM_CONFIG) {
  filmCfg = JSON.parse(readFileSync(FILM_CONFIG, 'utf8'));
  pin = { mode: filmCfg.mode, chrome: filmCfg.chrome, flags: filmCfg.flags };
  if (MODE && MODE !== filmCfg.mode) console.error(`[render] WARNING: --mode ${MODE} overrides the film's pinned mode ${filmCfg.mode}; the mode-pin check will fail this film`);
  if (MODE && MODE !== filmCfg.mode) pin = modePin(MODE);
} else if (MODE) pin = modePin(MODE);
const BIN = pin ? pin.chrome : chromiumBinOrExit('render');
const [sceneFile, sceneQuery] = SCENE.split('?');
let urlQuery = sceneQuery || '';
const addQ = (k, v) => { urlQuery = (urlQuery ? urlQuery + '&' : '') + k + '=' + encodeURIComponent(v); };
if (WORK) addQ('work', pathToFileURL(resolve(WORK)).href);
if (RANGE) addQ('t0', String(RANGE).split(',')[0]);   // SPIKE CHANGE (9a): hosts that seek a film on its own clock need the window start
const sceneUrl = 'file://' + join(ROOT, sceneFile) + (urlQuery ? '?' + urlQuery : '');
console.log('[chromium]', BIN, pin ? `(mode ${pin.mode})` : '(legacy headless shell, --disable-gpu)');

/* port guard 1: a port someone already owns is refused (a second Chrome cannot bind it, and CDP would attach to the FIRST browser's page) */
if (!process.env.RENDER_SKIP_PORT_CHECK && !(await isPortFree(PORT))) {
  console.error(`[render] port ${PORT} is already in use - another render owns it. Give this render its own --port.`);
  process.exit(3);
}
const profileDir = mkdtempSync(join(os.tmpdir(), 'render-profile-'));   // own profile: a second Chrome must never hand off to a running one
const flagsUsed = pin
  ? [...pin.flags, `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`]
  : ['--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files',
     '--disable-lcd-text', '--font-render-hinting=none', `--remote-debugging-port=${PORT}`, '--window-size=1920,1080'];
const proc = spawn(BIN, [...flagsUsed, sceneUrl], { stdio: 'ignore' });

let exitCode = 0;
try {
  const cdp = await connect(PORT);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });

  // wait for the scene to finish building
  const meta = await (async () => {
    for (let i = 0; i < 80; i++) {
      const r = await cdp.send('Runtime.evaluate', {
        expression: 'JSON.stringify(window.VIDEO_META || null)', returnByValue: true,
      });
      const v = r.result.value;
      if (v && v !== 'null') return JSON.parse(v);
      await sleep(150);
    }
    throw new Error('scene.html never exposed window.VIDEO_META');
  })();
  console.log(`[scene] ${meta.width}x${meta.height} @ ${meta.fps}fps, ${meta.total}s`);
  /* WRONG-VIDEO GUARD (D22): the page we are talking to must be the scene this render was asked for. */
  if (SCENE_KEY && meta.scene !== SCENE_KEY) {
    exitCode = 4;
    throw new Error(`wrong-video guard: the page on port ${PORT} reports scene "${meta.scene}", this render was asked for "${SCENE_KEY}" (two renders on one port?)`);
  }
  if (SCENE_KEY) console.log(`[guard] page reports scene "${meta.scene}" = expected, port ${PORT}`);
  const webgl = await cdp.send('Runtime.evaluate', { returnByValue: true, expression: `(() => { try { const c = document.createElement('canvas'); const g = c.getContext('webgl'); const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch (x) { return 'no webgl'; } })()` });
  const WEBGL = webgl.result.value;
  console.log('[webgl]', WEBGL);

  const screenshot = async () => Buffer.from(
    (await cdp.send('Page.captureScreenshot',
      { format: FORMAT === 'jpeg' ? 'jpeg' : 'png', ...(FORMAT === 'jpeg' ? { quality: JPEG_Q } : {}), fromSurface: true, captureBeyondViewport: false })).data, 'base64');
  /* SPIKE CHANGE (9a, D34): awaitPromise:true, so an async renderAt has settled before the screenshot (spike 1: 15 of 60 stale first shots without it) */
  const shoot = async (t) => {
    await cdp.send('Runtime.evaluate', { expression: `window.renderAt(${t})`, returnByValue: true, awaitPromise: true });
    return screenshot();
  };
  const evaluate = async (expr) =>
    (await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;
  const EXT = FORMAT === 'jpeg' ? 'jpg' : 'png';

  /* ---- QA mode: a handful of stills ---- */
  if (SHOTS) {
    const dir = resolve(SHOT_DIR || (WORK ? join(WORK, 'preview') : 'preview'));
    mkdirSync(dir, { recursive: true });
    const times = String(SHOTS).split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
    const tShots = Date.now();
    for (const t of times) {
      const buf = await shoot(t);
      const p = join(dir, `t${String(t).padStart(6, '0')}.${EXT}`);
      writeFileSync(p, buf);
      console.log(`[shot] t=${t}s -> ${(buf.length/1024).toFixed(0)}KB`);
    }
    cdp.close();
    if (RENDERS_LOG) {   // one row per render, stills included (sha256 = hash of the sorted per-file hashes)
      const files = readdirSync(dir).filter(f => f.endsWith('.' + EXT)).sort();
      const sha = createHash('sha256').update(files.map(f => f + ':' + sha256File(join(dir, f))).join('\n')).digest('hex');
      mkdirSync(dirname(resolve(RENDERS_LOG)), { recursive: true });
      appendFileSync(RENDERS_LOG, JSON.stringify({ ts: new Date().toISOString(), role: ROLE, kind: 'stills', segment: SCENE_KEY, mode: pin ? pin.mode : 'legacy-software-shell',
        chrome: BIN, flags: flagsUsed.filter(f => !f.startsWith('--user-data-dir')), webgl: WEBGL, format: FORMAT, frames: times.length,
        wall_s: +((Date.now() - T_START) / 1000).toFixed(2), capture_s: +((Date.now() - tShots) / 1000).toFixed(2), fps: +(times.length / ((Date.now() - T_START) / 1000)).toFixed(2),
        port: PORT, out: dir, sha256: sha, note: NOTE }) + '\n');
    }
  } else {
    /* ---- full render ---- */
    const dir = resolve(flag('frames-dir', WORK ? join(WORK, 'frames') : 'frames'));   // SPIKE CHANGE (9c): --frames-dir, one per concurrent render
    /* Wipe, never inherit. frame_%05d.png is numbered from 1 on every run, so leftover
       frames from an earlier render in this dir would otherwise be encoded into this
       one — the frames dir is derived, so nothing here is worth keeping. */
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const slice = RANGE ? String(RANGE).split(',').map(Number) : [0, meta.total];
    const tStart = slice[0];
    /* SPIKE CHANGE (9c): --frames N pins the frame count of this window. The windows are 2-decimal seconds that do not sit on the 30 fps grid; rounding
       each one separately can add up to a frame per segment to the film, so the caller gives cumulative-rounded counts (assembly then sums to the track). */
    const tEnd = flag('frames', null) ? tStart + parseInt(flag('frames'), 10) / FPS : (slice[1] == null ? meta.total : slice[1]);
    const total = Math.max(1, Math.round((tEnd - tStart) * FPS));
    console.log(`[render] ${total} frames @ ${FPS}fps  (t ${tStart}s -> ${tEnd}s)`);
    /* Capture only the frames that actually change; repeat frames are hardlinked from
       their predecessor. See tools/frame-dedup.mjs for the probe, the animation gate,
       and the sampled audit that makes a wrong answer impossible to ship silently. */
    const stats = await runFrames({ dir, fps: FPS, tStart, tEnd, evaluate, screenshot, dedup: DEDUP, ext: EXT });
    console.log(`[dedup] ${stats.screenshots}/${stats.total} screenshots · ` +
      `${(100 * stats.reused / stats.total).toFixed(1)}% reused · ${stats.distinct} distinct states · ` +
      `audits ${stats.audits} (${stats.mismatches} mismatched) · capture ${stats.captureSec.toFixed(1)}s`);
    console.log(`[ms] seek ${stats.ms.seek} probe ${stats.ms.probe} shot ${stats.ms.shot}`);
    cdp.close();

    /* ---- encode ---- */
    requireCmd('ffmpeg');
    const outDir = resolve(OUTDIR);   // cwd-relative, so an absolute --outdir is honoured
    mkdirSync(outDir, { recursive: true });
    const silent = join(outDir, 'video-silent.mp4');
    console.log('[ffmpeg] encoding H.264…');
    const tEnc = Date.now();
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS),
      '-i', join(dir, `frame_%05d.${EXT}`),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', String(QUALITY),
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], { stdio: 'inherit' });

    /* ---- mux narration ---- */
    const narr = resolve(NARR);
    const final = join(outDir, OUT_NAME + '.mp4');
    if (existsSync(narr)) {
      console.log('[ffmpeg] muxing narration…');
      // apad + -shortest: silence extends the audio, then -shortest cuts at the
      // VIDEO. Plain -shortest would instead truncate a 52s scene to 45s of audio.
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', silent, '-i', narr,
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-af', 'apad', '-shortest',
        '-movflags', '+faststart', final], { stdio: 'inherit' });
      rmSync(silent, { force: true });
      console.log('[done]', final);
    } else {
      // silent cut (e.g. a review pass before audio exists) — still ship the named output
      rmSync(final, { force: true });
      renameSync(silent, final);
      console.log('[done]', final, '(silent — no narration.wav found)');
    }
    const encodeSec = (Date.now() - tEnc) / 1000;

    /* SPIKE CHANGE (9b, 9c): the sidecar that makes an output self-identifying. The assembler refuses a file whose recorded scene is not the
       segment it expects, whose sha does not match, or whose mode differs from the film's pin. And the renders ledger row. */
    const wall = (Date.now() - T_START) / 1000;
    const rec = { segment: SCENE_KEY, scene_reported_by_page: meta.scene, page_film: meta.film || null, port: PORT, pid: proc.pid, role: ROLE,
      mode: pin ? pin.mode : 'legacy-software-shell', chrome: BIN, flags: flagsUsed.filter(f => !f.startsWith('--user-data-dir')), webgl: WEBGL,
      film_config: FILM_CONFIG ? resolve(FILM_CONFIG) : null, format: FORMAT, jpeg_quality: FORMAT === 'jpeg' ? JPEG_Q : null, dedup: DEDUP,
      range: [tStart, tEnd], fps: FPS, frames: total, screenshots: stats.screenshots, reused: stats.reused, dedup_audits: stats.audits, dedup_mismatches: stats.mismatches,
      capture_s: +stats.captureSec.toFixed(2), encode_s: +encodeSec.toFixed(2), wall_s: +wall.toFixed(2), ms: stats.ms,
      render_fps: +(total / wall).toFixed(2), out: final, sha256: sha256File(final), ended_at: new Date().toISOString(), note: NOTE };
    writeFileSync(final.replace(/\.mp4$/, '.render.json'), JSON.stringify(rec, null, 1) + '\n');
    if (RENDERS_LOG) { mkdirSync(dirname(resolve(RENDERS_LOG)), { recursive: true }); appendFileSync(RENDERS_LOG, JSON.stringify({ ts: rec.ended_at, kind: 'video', load_avg: os.loadavg().map(v => +v.toFixed(2)), ...rec }) + '\n'); }

    // Frames are worthless once the MP4 is muxed: fully deterministic, free to
    // regenerate (~6 min CPU, no API calls), and invalidated by any change to the
    // narration timing anyway. The scarce artefact is narration/, not frames.
    if (!KEEP_FRAMES) {
      rmSync(dir, { recursive: true, force: true });
      console.log('[clean] frames removed (use --keep-frames to retain)');
    }
  }
} catch (err) {
  console.error('\n[error]', err.message);
  exitCode = exitCode || 1;
} finally {
  proc.kill();
  try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
}

process.exit(exitCode);
