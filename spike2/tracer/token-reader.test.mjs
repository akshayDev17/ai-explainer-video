// PROTOTYPE - throwaway. node token-reader.test.mjs <fixture.jsonl>
import { readTokens } from './token-reader.mjs';
import assert from 'node:assert/strict';
const f = process.argv[2];
const r = readTokens({ files: [f], fromIso: '2026-01-01T00:00:00Z', toIso: '2026-01-01T00:00:03Z' });
assert.deepEqual(r, { available: true, messages: 3, input_tokens: 6, output_tokens: 60, cache_creation_input_tokens: 600, cache_read_input_tokens: 6000, models: ['m1', 'm2'] });
assert.equal(readTokens({ files: ['/nope'], fromIso: '2026-01-01T00:00:00Z', toIso: '2026-01-01T00:00:03Z' }).available, false);
console.log('token-reader: pass');
