/* =============================================================================
   frame-dedup.mjs — capture each DISTINCT frame once; hardlink the repeats.

   WHY THIS EXISTS
   ---------------
   renderAt(t) is a pure function of time, so consecutive output frames are very
   often byte-identical (measured on this pipeline: 82.1% on a declarative diagram
   scene, 90.3% on an svg scene, 99.7% on a held card). Chromium cannot know that,
   so the old capture loop asked for a full 1920x1080 PNG screenshot — roughly 63 ms,
   ~94% of render wall time — for every one of the 30 frames per second, and threw
   away the ones that were mere re-photographs.

   The loop here asks the PAGE instead: it hashes the serialized #stage SVG after each
   renderAt(t) (~3.7 ms) and, when the markup is unchanged, hardlinks the previous
   frame to this frame number — same inode, zero extra bytes — so the existing ffmpeg
   encode path runs unchanged.

   THE ONE WAY THIS CAN BE WRONG
   -----------------------------
   The probe compares MARKUP. Anything that moves pixels without changing the SVG
   markup — a CSS @keyframes animation, a <canvas>, WebGL — would read as "unchanged"
   and freeze. Two independent guards make that impossible to ship silently:

     1. GATE   before frame 1, if `document.getAnimations().length > 0` the segment
               takes the plain capture path (cheap, decisive, no sampling involved).
     2. AUDIT  every AUDIT_EVERY frames, take a REAL screenshot and diff it against
               the frame that was written. On disagreement: write the truthful frame,
               REWIND and re-capture every frame since the last audit, then disable
               dedup for the remainder of the segment.

   So the fallback is the old behaviour, and it self-triggers. Worst case we pay the
   original price and stay correct.

   Measured: 2 real videos (72 scenes, ~54,000 frames) re-rendered to SSIM 1.000000
   against renders that photographed every frame, at 3.28x and 4.32x the speed.
   ========================================================================== */

import { writeFileSync, linkSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/* FNV-1a over the serialized stage + its length. Cheap, deterministic, and it covers
   every attribute scene-core mutates (opacity, transform, stroke, fill, text, count). */
const HASH_EXPR = `(() => {
  const el = document.getElementById('stage') || document.body;
  const s = el.outerHTML;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16) + ':' + s.length;
})()`;

/* html host adapter (D34/D35/D39): a host may expose window.__probe() (the html host does: it hashes the scene's body children, not the host's own body,
   which holds only an iframe) and window.__blindSpots() (canvas / video / web animations in the scene, which a markup hash cannot see). Hosts without them
   behave exactly as before: the probe falls back to HASH_EXPR and the blind-spot count is 0. */
const PROBE_EXPR = `(typeof window.__probe === 'function' ? window.__probe() : ${HASH_EXPR})`;
const BLIND_EXPR = `(() => { if (typeof window.__blindSpots !== 'function') return 0; const b = window.__blindSpots(); return b.canvas + b.video + b.anims; })()`;
const ANIM_EXPR = '(document.getAnimations ? document.getAnimations().length : 0)';
const AUDIT_EVERY = 30;   // ~1 s of video; 1 extra screenshot per 30 frames when active

let EXT = 'png';   // html host adapter (D34/D35/D39): the frame file extension follows the capture format (png default, or jpg)
const framePath = (dir, i) => join(dir, `frame_${String(i).padStart(5, '0')}.${EXT}`);

/**
 * Render [tStart, tEnd) at `fps`, writing frame_%05d.png, capturing only distinct states.
 * Returns stats; throws on a missing page (the caller already validated VIDEO_META).
 */
export async function runFrames({ dir, fps, tStart, tEnd, evaluate: rawEvaluate, screenshot: rawShot, log = console.log, dedup = true, ext = 'png' }) {
  EXT = ext;   // html host adapter (D34/D35/D39)
  /* html host adapter (D34/D35/D39): where the time goes (seek = the renderAt call, probe = the state hash, shot = the screenshot), returned in stats.ms */
  const ms = { seek: 0, probe: 0, shot: 0 };
  const evaluate = async (expr) => { const t = Date.now(); const v = await rawEvaluate(expr); ms[String(expr).startsWith('window.renderAt') ? 'seek' : 'probe'] += Date.now() - t; return v; };
  const screenshot = async () => { const t = Date.now(); const v = await rawShot(); ms.shot += Date.now() - t; return v; };
  const total = Math.max(1, Math.round((tEnd - tStart) * fps));
  let screenshots = 0, reused = 0, audits = 0, mismatches = 0;
  let prevHash = null, lastAudit = 0;
  let off = false, offAt = null, offWhy = null;
  const hashes = [];

  const disable = (why, at) => {
    if (off) return;
    off = true; offAt = at; offWhy = why;
    log(`[dedup] dedup off from frame ${at} (${why}) — plain capture for the rest of this segment`);
  };

  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    const t = tStart + i / fps;
    await evaluate(`window.renderAt(${t})`);
    if (!dedup) {   // html host adapter (D34/D35/D39): --dedup off, plain capture of every frame, no probe, no audit
      writeFileSync(framePath(dir, i), await screenshot()); screenshots++;
      if (i % 120 === 0 || i === total - 1) {
        const el = (Date.now() - t0) / 1000, rate = (i + 1) / Math.max(el, 0.001);
        process.stdout.write(`\r[render] ${i + 1}/${total}  ${rate.toFixed(1)} fps  plain capture  eta ${((total - i - 1) / Math.max(rate, 0.001)).toFixed(0)}s   `);
      }
      continue;
    }

    /* GATE — after frame 0 draws, because a scene may inject its CSS on first render. */
    if (i === 0) {
      const anims = await evaluate(ANIM_EXPR);
      if (anims > 0) disable(`scene declares ${anims} CSS/web animation(s)`, 0);
      const blind = await evaluate(BLIND_EXPR);   // html host adapter (D34/D35/D39): canvas / video the markup hash cannot see
      if (blind > 0) disable(`scene has ${blind} canvas/video/animation element(s) the probe cannot see`, 0);
    }

    const hash = await evaluate(PROBE_EXPR);   // html host adapter (D34/D35/D39): the host's own probe when it has one
    hashes.push(hash);

    const canReuse = !off && prevHash !== null && hash === prevHash && existsSync(framePath(dir, i - 1));
    if (canReuse) {
      try { linkSync(framePath(dir, i - 1), framePath(dir, i)); }
      catch { copyFileSync(framePath(dir, i - 1), framePath(dir, i)); }  // different filesystem
      reused++;
    } else {
      writeFileSync(framePath(dir, i), await screenshot());
      screenshots++;
    }
    prevHash = hash;

    /* AUDIT — only meaningful while dedup is live. Once it is off every frame is a real
       capture, so a disagreement could only mean the page animates on its own clock
       between the capture and the audit; re-capturing then would burn time for nothing. */
    if (!off && i > 0 && i % AUDIT_EVERY === 0) {
      audits++;
      const real = await screenshot();
      const { readFileSync } = await import('node:fs');
      if (!real.equals(readFileSync(framePath(dir, i)))) {
        mismatches++;
        log(`[dedup] audit mismatch at frame ${i} (t=${t.toFixed(2)}s): probe said unchanged, pixels differ`);
        writeFileSync(framePath(dir, i), real);
        const from = lastAudit + 1;
        for (let j = from; j < i; j++) {
          await evaluate(`window.renderAt(${tStart + j / fps})`);
          writeFileSync(framePath(dir, j), await screenshot());
          screenshots++; reused--;
        }
        if (i > from) log(`[dedup] re-captured frames ${from}..${i - 1} truthfully`);
        disable('audit caught a change the markup probe missed', i);
      }
      lastAudit = i;
    }

    if (i % 120 === 0 || i === total - 1) {
      const el = (Date.now() - t0) / 1000;
      const rate = (i + 1) / Math.max(el, 0.001);
      process.stdout.write(`\r[render] ${i + 1}/${total}  ${rate.toFixed(1)} fps  ` +
        `shots=${screenshots} reused=${reused}  eta ${((total - i - 1) / Math.max(rate, 0.001)).toFixed(0)}s   `);
    }
  }
  process.stdout.write('\n');
  return { total, screenshots, reused, audits, mismatches, distinct: new Set(hashes).size,
           disabledAt: offAt, disabledWhy: offWhy, captureSec: (Date.now() - t0) / 1000, ms };   // html host adapter (D34/D35/D39): ms
}
