// Shared helpers for the publish tool tests: a small three-segment work folder (script, beats input, timeline, a good SRT). Offline.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const PUBLISH = join(SKILL, 'tools', 'publish');
export const SHARED_PUBLISH = resolve(SKILL, '..', 'explainer-video-from-coursework', 'tools', 'publish.mjs');
export const tmp = (prefix = 'publish-test-') => mkdtempSync(join(tmpdir(), prefix));
export const node = (script, args) => { const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' }); return { code: r.status, out: r.stdout, err: r.stderr }; };

// windows tile 0 - 11.45 - 24.3 - 40; speech starts 0.6 s after each window start and ends 1 s before its end
export const SEGS = [
  { key: 'v-01', t0: 0, t1: 11.45, text: 'A deeper network can fit worse, and that is not overfitting.' },
  { key: 'v-02', t0: 11.45, t1: 24.3, text: 'Plain networks stack convolution and R e L U layers. The check is the training error.' },
  { key: 'v-03', t0: 24.3, t1: 40, text: 'Copy a shallow network, then add identity layers so the deeper one is never worse.' },
];
export const GOOD_SRT = `1
00:00:00,600 --> 00:00:04,000
A deeper network can fit worse,

2
00:00:04,200 --> 00:00:10,000
and that is not overfitting.

3
00:00:12,050 --> 00:00:16,000
Plain networks stack convolution

4
00:00:16,100 --> 00:00:20,500
and R e L U layers.
The check is the training error.

5
00:00:24,900 --> 00:00:30,000
Copy a shallow network,

6
00:00:30,100 --> 00:00:38,500
then add identity layers so the deeper one is never worse.
`;

export function makeWork({ srt = GOOD_SRT, segs = SEGS } = {}) {
  const work = join(tmp(), 'run');
  mkdirSync(join(work, 'audio'), { recursive: true });
  mkdirSync(join(work, 'final'), { recursive: true });
  const total = segs[segs.length - 1].t1;
  writeFileSync(join(work, 'audio', 'script.json'), JSON.stringify({ videoIndex: 1, title: 'A deeper network fits worse', segments: segs.map((s) => ({ key: s.key, text: s.text })) }));
  writeFileSync(join(work, 'audio', 'beats-input.json'), JSON.stringify({ video: 'v', total, segments: segs.map((s, i) => ({ key: s.key, index: i, t0: s.t0, t1: s.t1, speechStart: +(s.t0 + 0.6).toFixed(2), speechEnd: +(s.t1 - 1).toFixed(2), lines: [] })) }));
  writeFileSync(join(work, 'audio', 'timeline.json'), JSON.stringify({ total, segments: segs.map((s) => ({ key: s.key, start: +(s.t0 + 0.6).toFixed(2), end: +(s.t1 - 1).toFixed(2) })), windows: Object.fromEntries(segs.map((s) => [s.key, { start: s.t0, end: s.t1, dur: +(s.t1 - s.t0).toFixed(2) }])) }));
  writeFileSync(join(work, 'final', 'captions.srt'), srt);
  return work;
}
