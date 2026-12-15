#!/usr/bin/env node
// PROTOTYPE - throwaway (spike/tracer-1, stage 9a). The RENDER CHECK for decision D34 (stale first frame after a seek).
// Opens a scene through the shared html host (skills/explainer-video-from-coursework/src/scene-html.html), with the SAME Chrome flags a render
// uses (modePin), and for N consecutive frames: renderAt(t) -> screenshot A at once; wait 300 ms; screenshot B of the same page without a new seek.
// A frame is STALE when A differs from the settled B (PSNR < 60 dB; byte-equal frames are skipped, GPU raster noise sits above 77 dB, spike 1).
//   node settle-check.mjs --scene m08s3-01 [--mode gpu|software] [--await 1|0] [--from 2.5] [--frames 90] [--port 9390] [--json]
// Exit 0 = no stale frame, 1 = stale frames found (the check FAILS the scene), 2 = could not run.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { modePin } from '../../../skills/explainer-video-from-coursework/tools/chromium.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '../../../skills/explainer-video-from-coursework');
const WORK = resolve(here, '../../../../work');
const a = process.argv.slice(2);
const g = (n, d) => { const i = a.indexOf('--' + n); return i === -1 ? d : a[i + 1]; };
const KEY = g('scene'), MODE = g('mode', 'gpu'), AWAIT = g('await', '1'), FROM = parseFloat(g('from', '2.5')), N = parseInt(g('frames', '90'), 10), PORT = parseInt(g('port', '9390'), 10);
if (!KEY) { console.error('usage: settle-check.mjs --scene <key> [--mode gpu|software] [--await 1|0] [--from s] [--frames n]'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (await fetch(`http://127.0.0.1:${PORT}/json/version`).then(() => true, () => false)) { console.error(`[settle-check] port ${PORT} is already served by another Chrome; refusing to attach to it`); process.exit(2); }
const pin = modePin(MODE), profile = mkdtempSync(join(tmpdir(), 'settle-'));
const url = 'file://' + join(ROOT, 'src/scene-html.html') + `?scene=${KEY}&work=${encodeURIComponent(pathToFileURL(WORK).href)}&t0=0&await=${AWAIT}`;
const proc = spawn(pin.chrome, [...pin.flags, `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, url], { stdio: 'ignore' });
let ws;
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) { await sleep(250); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page' && t.webSocketDebuggerUrl); } catch {} }
  if (!target) throw new Error('no page target');
  ws = new WebSocket(target.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (m) => (m.error ? rej(new Error(method + ': ' + JSON.stringify(m.error))) : res(m.result))); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  let meta = null; for (let i = 0; i < 100 && !meta; i++) { meta = JSON.parse(await ev('JSON.stringify(window.VIDEO_META||null)')); if (!meta) await sleep(150); }
  if (!meta) throw new Error('host never exposed VIDEO_META: ' + (await ev('JSON.stringify([location.href, window.HOST_ERROR, document.readyState])')));
  const shot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })).data, 'base64');
  const psnrVal = (x, y) => { const dx = join(profile, 'x.png'), dy = join(profile, 'y.png'); writeFileSync(dx, x); writeFileSync(dy, y);
    const r = spawnSync('ffmpeg', ['-hide_banner', '-i', dx, '-i', dy, '-lavfi', 'psnr', '-f', 'null', '-'], { encoding: 'utf8' }); return r.stderr || ''; };
  let stale = 0, bytewise = 0, checked = N; const worst = [];
  for (let k = 0; k < N; k++) {
    const t = FROM + k / meta.fps;
    await ev(`window.renderAt(${t})`);
    const A = await shot(); await sleep(300); const B = await shot();
    if (createHash('sha1').update(A).digest('hex') === createHash('sha1').update(B).digest('hex')) continue;
    bytewise++;
    const out = psnrVal(A, B); const m = /average:(\S+)/.exec(out); const db = m ? (m[1] === 'inf' ? Infinity : parseFloat(m[1])) : NaN;
    if (!(db >= 60)) { stale++; worst.push({ k, t: +t.toFixed(3), psnr_db: db }); }
    if (stale >= 15) { checked = k + 1; break; }   // decided: the scene fails; stop early
  }
  const res = { scene: KEY, mode: MODE, awaited: AWAIT !== '0', chrome: pin.chrome, from: FROM, frames_checked: checked, byte_different: bytewise, stale, verdict: stale === 0 ? 'PASS (no stale frame)' : `FAIL (${stale} of ${checked} first screenshots differ from the settled one)`, first_stale: worst.slice(0, 5) };
  console.log(JSON.stringify(res));
  process.exitCode = stale === 0 ? 0 : 1;
} catch (e) { console.error('[settle-check] ' + e.message); process.exitCode = 2; }
finally { try { ws && ws.close(); } catch {} const gone = new Promise((r) => proc.once('exit', r)); proc.kill(); await Promise.race([gone, sleep(3000)]); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
