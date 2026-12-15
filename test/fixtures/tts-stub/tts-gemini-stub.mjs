// Offline stand-in for tts-gemini.mjs. Behaviour comes from the JSON file named by STUB_PLAN:
//   { delayMs: { <key>: ms }, errors: { <key>: "daily" | "rate429" | "bad" } }
// Every call appends one JSON line to the file named by STUB_LOG, in the order events really happen:
//   {ev:"start"|"end", key} for a direct call, {ev:"batch", keys:[...]} for a batch job.
// A segment's audio length is fixed by its key (0.2 s + 0.1 s per trailing number), so the tests can tell
// which buffer was written under which key. The text of segment <key> is "text for <key>".
import { appendFileSync, readFileSync } from 'node:fs';

export const DEFAULT_MODEL = 'stub-model';
export const FALLBACK_MODEL = 'stub-fallback-model';

const plan = () => JSON.parse(readFileSync(process.env.STUB_PLAN, 'utf8'));
const log = e => appendFileSync(process.env.STUB_LOG, JSON.stringify(e) + '\n');
const keyOf = text => text.replace(/^text for /, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function wavFor(key) {
  const rate = 24000;
  const secs = 0.2 + 0.1 * Number(key.replace(/\D/g, ''));
  const data = Buffer.alloc(Math.round(rate * secs) * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

export async function synthesize({ text }) {
  const key = keyOf(text);
  const { delayMs = {}, errors = {} } = plan();
  log({ ev: 'start', key });
  await sleep(delayMs[key] ?? 0);
  log({ ev: 'end', key });
  const kind = errors[key];
  if (kind === 'daily') throw Object.assign(new Error('Daily quota exhausted (5h until reset, ~midnight Pacific).\n  per day limit'), { daily: true });
  if (kind === 'rate429') throw new Error('Gemini TTS 429: rate limit, retry in 5s');
  if (kind === 'bad') throw new Error('Gemini TTS 400: invalid argument\n  second line');
  return { wav: wavFor(key) };
}

export async function synthesizeBatch({ segments }) {
  log({ ev: 'batch', keys: segments.map(s => s.key) });
  return { segments: segments.map(s => ({ key: s.key, wav: wavFor(s.key) })), jobs: 1 };
}
