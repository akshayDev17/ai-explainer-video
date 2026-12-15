// PROTOTYPE - throwaway. Window renderer for the `html` host: a trimmed copy of tools/render.mjs (CDP -> PNG -> ffmpeg)
// that loads host-html.html?film=...&t0=... and uses the DOM probe from frame-dedup-dom.mjs.
//   node render-html.mjs --film <index.html> --range 0,91.17 --outdir out/x --name s0 [--no-dedup] [--chrome system|playwright] [--flags coursework|mm]
//   node render-html.mjs --film <index.html> --shots 1.0,2.5 --shot-dir dir [--chrome ..]   (lossless PNG stills)
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { chromiumBinOrExit } from '../../skills/explainer-video-from-coursework/tools/chromium.mjs';
import { runFrames } from './frame-dedup-dom.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (n, d = null) => { const i = argv.indexOf('--' + n); return i === -1 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const FPS = parseInt(flag('fps', '30'), 10), PORT = parseInt(flag('port', '9344'), 10);
const FILM = resolve(String(flag('film'))), SHOTS = flag('shots'), NODEDUP = !!flag('no-dedup');
const OUTDIR = resolve(String(flag('outdir', 'out'))), NAME = String(flag('name', 'html')), RANGE = flag('range');
const sleep = ms => new Promise(r => setTimeout(r, ms));
if (flag('chrome') === 'system') process.env.CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BIN = chromiumBinOrExit('render-html');
const tStart0 = RANGE ? Number(String(RANGE).split(',')[0]) : 0;
const url = 'file://' + join(HERE, 'host-html.html') + '?film=' + encodeURIComponent(pathToFileURL(FILM).href) + '&t0=' + tStart0;
console.log('[chromium]', BIN);
const FLAVOR = flag('flags', 'coursework');
const flags = process.env.HH_FLAGS ? process.env.HH_FLAGS.split(' ') : FLAVOR === 'mm'
  ? ['--headless=new', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files']
  : ['--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files', '--disable-lcd-text', '--font-render-hinting=none'];
const udd = '/tmp/html-host-prof-' + process.pid;
const proc = spawn(BIN, [...flags, `--user-data-dir=${udd}`, `--remote-debugging-port=${PORT}`, '--window-size=1920,1080', url], { stdio: 'ignore' });

async function connect(port) {
  let target = null;
  for (let i = 0; i < 60; i++) { await sleep(250); try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); target = l.find(t => t.type === 'page' && t.webSocketDebuggerUrl); if (target) break; } catch {} }
  if (!target) throw new Error('no page target');
  const ws = new WebSocket(target.webSocketDebuggerUrl); let id = 0; const pending = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const myId = ++id; pending.set(myId, m => m.error ? reject(new Error(method + ': ' + JSON.stringify(m.error))) : resolve(m.result)); ws.send(JSON.stringify({ id: myId, method, params })); });
  return { send, close: () => { try { ws.close(); } catch {} } };
}
let exitCode = 0;
try {
  const cdp = await connect(PORT);
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  const evaluate = async e => (await cdp.send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.value;
  let meta = null;
  for (let i = 0; i < 200 && !meta; i++) { const v = await evaluate('JSON.stringify(window.VIDEO_META||window.HOST_ERROR||null)'); if (v && v !== 'null') meta = JSON.parse(v); else await sleep(150); }
  if (!meta || typeof meta === 'string') throw new Error('host never exposed VIDEO_META: ' + meta);
  console.log(`[scene] ${meta.width}x${meta.height} @ ${meta.fps}fps, ${meta.total}s`);
  console.log('[gl]', await evaluate(`(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl'); if (!g) return 'no webgl'; const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`));
  const screenshot = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })).data, 'base64');
  if (flag('probe-only')) {   // dedup ceiling without screenshots: seek + hash every frame, report reuse per 10 s bucket
    const n = Math.round(meta.total * FPS); let prev = null; const same = new Array(Math.ceil(n / 300)).fill(0); let tot = 0; const t0 = Date.now();
    for (let i = 0; i < n; i++) { await evaluate(`window.renderAt(${i / FPS})`); const h = await evaluate('window.__probeExpr()'); if (h === prev) { same[Math.floor(i / 300)]++; tot++; } prev = h; }
    console.log(`[probe-only] ${tot}/${n} frames unchanged vs previous = ${(100 * tot / n).toFixed(1)}% ceiling, ${((Date.now() - t0) / 1000).toFixed(1)}s for ${n} seek+hash`);
    console.log('[probe-only] unchanged % per 10 s bucket: ' + same.map((c, b) => `${b * 10}s:${Math.round(100 * c / Math.min(300, n - b * 300))}`).join(' '));
  } else if (flag('settle')) {   // does a second screenshot / two rAFs after a seek change the pixels?
    for (const t of String(flag('settle')).split(',').map(Number)) {
      await evaluate(`window.renderAt(${t})`); const s1 = await screenshot(); const s2 = await screenshot();
      await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))'); const s3 = await screenshot();
      console.log(`[settle] t=${t} shot1==shot2 ${s1.equals(s2)}  shot1==afterRAF2 ${s1.equals(s3)}  shot2==afterRAF2 ${s2.equals(s3)}`);
    }
  } else if (SHOTS) {
    const dir = resolve(String(flag('shot-dir', 'shots'))); mkdirSync(dir, { recursive: true });
    for (const t of String(SHOTS).split(',').map(Number)) {
      await evaluate(`window.renderAt(${t})`);
      writeFileSync(join(dir, `still_${t.toFixed(2)}s.png`), await screenshot());
    }
    console.log('[shots]', String(SHOTS).split(',').length, '->', dir);
  } else {
    const dir = join(OUTDIR, 'frames'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    const sl = RANGE ? String(RANGE).split(',').map(Number) : [0, meta.total];
    const [tStart, tEnd] = sl;
    console.log(`[render] ${Math.round((tEnd - tStart) * FPS)} frames @ ${FPS}fps (t ${tStart}s -> ${tEnd}s)`);
    const st = await runFrames({ dir, fps: FPS, tStart, tEnd, evaluate, screenshot, noDedup: NODEDUP });
    console.log(`[dedup] ${st.screenshots}/${st.total} screenshots · ${(100 * st.reused / st.total).toFixed(1)}% reused · ${st.distinct} distinct states · audits ${st.audits} (${st.mismatches} mismatched) · capture ${st.captureSec.toFixed(1)}s · ms seek/hash/shot/audit ${Object.values(st.ms).map(v => v.toFixed(0)).join('/')}` + (st.disabledAt != null ? ` · dedup off from ${st.disabledAt} (${st.disabledWhy})` : ''));
    cdp.close();
    const out = join(OUTDIR, NAME + '.mp4');
    const t0 = Date.now();
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(dir, 'frame_%05d.png'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' });
    console.log(`[ffmpeg] encode ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    if (!flag('keep-frames')) rmSync(dir, { recursive: true, force: true });
    console.log('[done]', out);
  }
} catch (e) { console.error('[error]', e.message); exitCode = 1; } finally { proc.kill(); await sleep(500); try { rmSync(udd, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
process.exit(exitCode);
