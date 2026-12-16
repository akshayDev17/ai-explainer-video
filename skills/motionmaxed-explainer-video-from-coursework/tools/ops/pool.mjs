#!/usr/bin/env node
// pool.mjs: the scene-author pool, enforced in code (D50 follow-up). At most POOL_MAX (6) scene authors are active at once.
// Not a setting: the number is a constant here, and `stage-ledger.mjs begin` of a scene stage (23a, 23b, 23c) in a scene-author ledger
// (W/ledger-segNN) refuses with exit code 4 when six OTHER authors are active, so a conductor that spawns a seventh cannot get it started.
//
//   node pool.mjs status  --work W                         who is active, how many of 6
//   node pool.mjs release --work W --agent segNN --reason "<why>"   conductor only: free the slot of an author that died or hung
//
// An author is ACTIVE from its first begin of 23a, 23b or 23c until its end of 23c (or a release). Replayed from the ledger's events.jsonl,
// so it needs no extra state. The count and the begin are done under one lock, so two authors starting at once cannot both take the sixth slot.
// LIMIT, stated: this stops an author from STARTING its work, it does not stop a harness from creating the agent process, and an agent
// that edits the ledger files by hand can get round it. It catches an over-eager conductor, which is the case that happens.
import { readFileSync, existsSync, mkdirSync, rmdirSync, statSync, appendFileSync, readdirSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { parseArgs, workDir, isMain } from './ops-lib.mjs';

export const POOL_MAX = 6;
export const SCENE_STAGES = ['23a', '23b', '23c'];
export const isAuthorLedger = (dir) => /^ledger-seg\d+$/.test(basename(dir));

const readEvents = (dir) => {
  const f = join(dir, 'events.jsonl');
  if (!existsSync(f)) return [];
  return readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
};

// active = the last event that matters is a begin of a scene stage (not the end of 23c, not a release)
export function isActive(dir) {
  let active = false;
  for (const e of readEvents(dir)) {
    if (e.after_end) continue;
    if (e.ev === 'begin' && SCENE_STAGES.includes(e.stage)) active = true;
    else if ((e.ev === 'end' && e.stage === '23c') || e.ev === 'released') active = false;
  }
  return active;
}

export function activeAuthors(work) {
  let names; try { names = readdirSync(work); } catch { return []; }
  return names.filter((n) => /^ledger-seg\d+$/.test(n) && statSync(join(work, n)).isDirectory() && isActive(join(work, n))).sort();
}

// one lock for count-and-begin; a lock older than 30 s is a dead holder's and is taken over
export function withPoolLock(work, fn) {
  const lock = join(work, '.pool.lock');
  const t0 = Date.now();
  for (;;) {
    try { mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - statSync(lock).mtimeMs > 30000) { rmdirSync(lock); continue; } } catch { /* gone: retry */ }
      if (Date.now() - t0 > 20000) throw new Error(`the pool lock ${lock} stayed taken for 20 s`);
      const end = Date.now() + 40 + Math.random() * 60; while (Date.now() < end) { /* short spin: tool runs are short */ }
    }
  }
  try { return fn(); } finally { try { rmdirSync(lock); } catch { /* already gone */ } }
}

// null if the author may start (it is already active, or there is a free slot); else the refusal text
export function refusal(dir) {
  const work = dirname(dir), me = basename(dir);
  if (isActive(dir)) return null;
  const others = activeAuthors(work).filter((n) => n !== me);
  if (others.length < POOL_MAX) return null;
  return `POOL FULL: ${others.length} of ${POOL_MAX} scene authors are already active (${others.join(', ')}). At most ${POOL_MAX} scene authors work at the same time, always.\n`
    + `Do NOT start this scene and do NOT work around this. Stop now and report exactly: "pool full, ${me} not started". The conductor starts you again when a slot is free.`;
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2)), cmd = a._[0], work = workDir(a);
  if (cmd === 'status') {
    const act = activeAuthors(work);
    console.log(`pool: ${act.length} of ${POOL_MAX} scene authors active${act.length ? ': ' + act.join(', ') : ''}`);
  } else if (cmd === 'release') {
    if (!/^seg\d+$/.test(String(a.agent ?? '')) || typeof a.reason !== 'string') { console.error('usage: pool.mjs release --work W --agent segNN --reason "<why>"'); process.exit(2); }
    const dir = join(work, `ledger-${a.agent}`);
    if (!existsSync(dir)) { console.error(`no ledger dir ${dir}`); process.exit(2); }
    withPoolLock(work, () => appendFileSync(join(dir, 'events.jsonl'), JSON.stringify({ stage: '23c', ev: 'released', at: new Date().toISOString(), reason: a.reason }) + '\n'));
    console.log(`released ${a.agent} (${a.reason}); it will have to begin again to work`);
  } else { console.error('usage: pool.mjs status --work W | release --work W --agent segNN --reason "<why>"'); process.exit(2); }
}
