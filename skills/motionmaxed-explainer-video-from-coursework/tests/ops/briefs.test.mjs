import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { node, tmp, stubSkill, beatsFixture, OPS } from './helpers.mjs';
import { placeholdersOf, readTemplate, fill, lineWordTable } from '../../tools/ops/brief-lib.mjs';

function setup(keys) {
  const stub = stubSkill(), work = join(tmp(), 'run');
  node(join(stub.ops, 'init-work.mjs'), ['--work', work, '--name', 'demo-video']);
  writeFileSync(join(work, 'audio', 'beats-input.json'), JSON.stringify(beatsFixture(keys)));
  return { stub, work };
}
const sceneBrief = (s, args) => node(join(s.stub.ops, 'scene-brief.mjs'), ['--work', s.work, ...args]);

test('scene-brief fills the key, line count, duration and paths, and leaves no placeholder', () => {
  const s = setup();
  const r = sceneBrief(s, ['--segment', 'v-02']);
  assert.equal(r.code, 0, r.err);
  const file = join(s.work, 'scenes', '_briefs', 'v-02.md'), text = readFileSync(file, 'utf8');
  assert.deepEqual(placeholdersOf(text), []);
  assert.match(text, /scene author 02 of 3/); assert.match(text, /\*\*v-02\*\*/); assert.match(text, /3 narration lines/); assert.match(text, /11\.00 s window/);
  assert.ok(text.includes(join(s.work, 'scenes', 'v-02')));                       // scene folder
  assert.ok(text.includes(join(s.work, 'ledger-seg02')));                         // private ledger dir
  assert.ok(text.includes(join(s.work, 'audio', 'line-word-table.md')));
  assert.match(text, /--stage 23a/); assert.match(text, /--stage 23b/); assert.match(text, /--stage 23c/);
  assert.match(text, /If you cannot see images, STOP/);
  assert.match(text, /Do NOT read the other authors' scene folders/);
  assert.match(text, /joined to 2 other independently authored segments/);
  const cfg = JSON.parse(readFileSync(join(s.work, 'ledger-seg02', 'config.json'), 'utf8'));
  assert.equal(cfg.label, 'v-02'); assert.deepEqual(cfg.transcripts, []);
  assert.ok(!existsSync(join(s.work, 'scenes', 'v-02')), 'the brief must not create the scene folder (scene-status would call it started)');
});

test('--all writes one brief per segment, each with its own marker and ledger; the first is the kit author, the last is the closing scene', () => {
  const s = setup(['a-01', 'a-02', 'a-03', 'a-04']);
  assert.equal(sceneBrief(s, ['--all']).code, 0);
  const dir = join(s.work, 'scenes', '_briefs');
  assert.deepEqual(readdirSync(dir).sort(), ['a-01.md', 'a-02.md', 'a-03.md', 'a-04.md']);
  const texts = readdirSync(dir).sort().map((f) => readFileSync(join(dir, f), 'utf8'));
  const markers = texts.map((t) => /--marker (mk-\S+)/.exec(t)[1]);
  assert.equal(new Set(markers).size, 4);
  markers.forEach((m, i) => assert.match(m, new RegExp(`^mk-demo-video-ledger-seg0${i + 1}-[0-9a-f]{8}$`)));            // holds the ledger dir name and a random hex nonce: what stage-ledger register requires
  const printed = [...sceneBrief(s, ['--segment', 'a-02']).out.matchAll(/marker (mk-\S+)/g)].map((m) => m[1]);        // the generator prints the exact marker of the brief it just wrote
  assert.equal(printed.length, 1); assert.match(printed[0], /ledger-seg02-/);
  assert.ok(readFileSync(join(dir, 'a-02.md'), 'utf8').includes(`--marker ${printed[0]}`));
  assert.match(texts[0], /KIT AUTHOR/); assert.match(texts[0], /OPENING of the video/);
  assert.doesNotMatch(texts[1], /KIT AUTHOR/); assert.match(texts[1], /copy it into your own scene folder/);
  assert.match(texts[3], /LAST segment/);
  for (const t of texts) assert.deepEqual(placeholdersOf(t), []);
  assert.equal(readdirSync(s.work).filter((n) => n.startsWith('ledger-seg')).length, 4);
});

test('scene-brief --table writes the line and word table, interpolating untimed words with a ~', () => {
  const s = setup();
  assert.equal(sceneBrief(s, ['--table']).code, 0);
  const t = readFileSync(join(s.work, 'audio', 'line-word-table.md'), 'utf8');
  assert.match(t, /## v-01 {2}window 0 to 10 s/);
  assert.match(t, /- line 0 {2}start 0\.60 {2}end 3\.00: 0 a@0\.60 {2}1 b@~1\.30 {2}2 c@2\.00/);      // b sits halfway between a (0.6) and c (2.0)
  assert.ok(lineWordTable(beatsFixture(['x'])).includes('~'));
  // a beats-input.json made with estimates: the table prints the estimate, not its own interpolation
  const b = beatsFixture(['y']); b.segments[0].lines[0].words[1].startEst = 1.9; b.segments[0].lines[0].words[1].endEst = 2.1;
  assert.match(lineWordTable(b), /1 b@~1\.90/); assert.match(lineWordTable(b), /B\.fEst/);
});

test('an unknown segment, or no beats-input.json, is an error with a clear message', () => {
  const s = setup();
  const bad = sceneBrief(s, ['--segment', 'nope']);
  assert.equal(bad.code, 2); assert.match(bad.err, /segment 'nope' is not in/);
  const empty = node(join(s.stub.ops, 'scene-brief.mjs'), ['--work', tmp(), '--all']);
  assert.equal(empty.code, 2); assert.match(empty.err, /no .*beats-input\.json/);
});

test('fill refuses an unfilled placeholder and names it', () => {
  assert.throws(() => fill('a {{ONE}} b {{TWO}}', { ONE: 1 }), /unfilled placeholder\(s\): TWO/);
  assert.equal(fill('{{A}}-{{A}}', { A: 'x' }), 'x-x');
});

test('agent briefs: audio and render fill from the run; script needs the source range and section, and says which are missing', () => {
  const s = setup();
  const agent = (args) => node(join(s.stub.ops, 'agent-brief.mjs'), ['--work', s.work, ...args]);
  const audio = agent(['--role', 'audio']); assert.equal(audio.code, 0, audio.err);
  const a = readFileSync(join(s.work, 'briefs', 'audio.md'), 'utf8');
  assert.deepEqual(placeholdersOf(a), []); assert.match(a, /--concurrent 6/); assert.ok(a.includes(join(s.work, 'ledger-audio')));
  const render = agent(['--role', 'render']); assert.equal(render.code, 0, render.err);
  const r = readFileSync(join(s.work, 'briefs', 'render.md'), 'utf8');
  assert.deepEqual(placeholdersOf(r), []); assert.match(r, /v-01, v-02, v-03/); assert.match(r, /33\.00 s/);        // total of the three windows 10+11+12
  const noRange = agent(['--role', 'script']);
  assert.equal(noRange.code, 2); assert.match(noRange.err, /SOURCE/); assert.match(noRange.err, /SOURCE_RANGE/);
  const script = agent(['--role', 'script', '--source', join(s.work, 'src.md'), '--set', 'SOURCE_RANGE=lines 5 to 40', '--set', 'SECTION=section one']);
  assert.equal(script.code, 0, script.err);
  const sc = readFileSync(join(s.work, 'briefs', 'script.md'), 'utf8');
  assert.deepEqual(placeholdersOf(sc), []); assert.match(sc, /lines 5 to 40/); assert.match(sc, /demo-video-01/);
});

test('every placeholder in every template is one the generators know how to fill', () => {
  const known = new Set(['RUN_NAME', 'WORK', 'SKILL', 'OPS', 'SCENE_TOOLS', 'SCRIPT_TOOLS', 'SHARED_TOOLS', 'AUDIO_DIR', 'SCRIPT_DIR', 'RENDER_DIR', 'FINAL_DIR', 'KIT_DIR', 'LOOK_DIR', 'SCRIPT_JSON', 'BEATS_INPUT', 'BEATS_JS',
    'LINE_WORD_TABLE', 'TRACE_TABLE', 'NUMBERS', 'SCENE_GUIDE', 'LEDGER_DIR', 'LEDGER_CMD', 'MARKER', 'STAGE_SCRIPT', 'STAGE_AUDIO', 'STAGE_ALIGN', 'STAGE_RENDER', 'STAGE_GATES', 'STAGE_ASSEMBLE', 'STAGE_STORYBOARD', 'STAGE_BUILD', 'STAGE_REVIEW',
    'KEY', 'NN', 'COUNT', 'OTHERS', 'LINES', 'DURATION', 'SPEECH', 'WORDS', 'POSITION', 'KIT_RULE', 'SCENE_DIR', 'SOURCE', 'SOURCE_RANGE', 'SECTION', 'KEY_PREFIX', 'WORD_CAP', 'VOICE', 'TTS_MODEL', 'CONCURRENT', 'PORT0', 'FPS', 'SEGMENT_KEYS', 'TOTAL']);
  for (const t of ['scene-author.md', 'script-agent.md', 'audio-agent.md', 'render-agent.md']) for (const p of placeholdersOf(readTemplate(t))) assert.ok(known.has(p), `${t}: ${p}`);
  assert.ok(existsSync(join(OPS, 'brief-lib.mjs')));
});

test('the audio brief fills BEFORE alignment (COUNT from audio/script.json) and aligns with --work set to the audio folder', () => {
  const stub = stubSkill(), work = join(tmp(), 'run');
  node(join(stub.ops, 'init-work.mjs'), ['--work', work, '--name', 'demo-video']);
  assert.ok(!existsSync(join(work, 'audio', 'beats-input.json')));
  writeFileSync(join(work, 'audio', 'script.json'), JSON.stringify({ segments: [{ key: 'demo-video-01', text: 'a.' }, { key: 'demo-video-02', text: 'b.' }] }));
  const r = node(join(stub.ops, 'agent-brief.mjs'), ['--work', work, '--role', 'audio']);
  assert.equal(r.code, 0, r.err);
  const text = readFileSync(join(work, 'briefs', 'audio.md'), 'utf8');
  assert.deepEqual(placeholdersOf(text), []); assert.match(text, /\(2 segments, written by another agent/);
  assert.ok(text.includes(`align.mjs --script ${join(work, 'audio', 'script.json')} --work ${join(work, 'audio')} --whole-track`), 'align.mjs must be given the audio folder');
  assert.ok(!text.includes(`--work ${work} --whole-track`));
  assert.match(text, /make_beats_input\.py --work /);
  // no script.json yet and no beats: still a clear error naming COUNT, and --set COUNT works
  const bare = join(tmp(), 'bare'); node(join(stub.ops, 'init-work.mjs'), ['--work', bare, '--name', 'x']);
  const e = node(join(stub.ops, 'agent-brief.mjs'), ['--work', bare, '--role', 'audio']);
  assert.equal(e.code, 2); assert.match(e.err, /COUNT/);
  assert.equal(node(join(stub.ops, 'agent-brief.mjs'), ['--work', bare, '--role', 'audio', '--set', 'COUNT=5']).code, 0);
});

test('the agent briefs print their marker and tell the agent to wrap fix loops with rev-run; the scene brief gives the order new-scene, storyboard, build, and forbids rm -rf', () => {
  const s = setup();
  const a = node(join(s.stub.ops, 'agent-brief.mjs'), ['--work', s.work, '--role', 'audio']);
  assert.match(a.out, /marker mk-demo-video-ledger-audio-[0-9a-f]{8}/);
  sceneBrief(s, ['--segment', 'v-01']);
  const t = readFileSync(join(s.work, 'scenes', '_briefs', 'v-01.md'), 'utf8');
  assert.match(t, /rev-run --ledger \S+ --stage 23b/); assert.match(t, /Wrap every check-driven fix loop with `rev-run`/);
  assert.match(t, /Never `rm -rf` a scene folder/); assert.ok(t.indexOf('new-scene.mjs') < t.indexOf('Then write `storyboard.md` BEFORE you touch `index.html`'));
  assert.match(t, /review-shots\.mjs v-01 --onsets --work \S+\)? \(stills/); assert.doesNotMatch(t, /--sheet /);
  assert.match(t, /ALREADY ON SCREEN at frame 0/); assert.match(t, /B\.fEst/); assert.match(t, /sed -i ''/);
  for (const role of ['audio', 'render']) { const r = node(join(s.stub.ops, 'agent-brief.mjs'), ['--work', s.work, '--role', role]); assert.equal(r.code, 0, r.err); assert.match(readFileSync(join(s.work, 'briefs', `${role}.md`), 'utf8'), /rev-run --ledger/); }
});

test('the script brief names the guide, the section settings file and script_tools.py init, and leaves locking to the conductor', () => {
  const s = setup();
  const r = node(join(s.stub.ops, 'agent-brief.mjs'), ['--work', s.work, '--role', 'script', '--source', join(s.work, 'src.md'), '--set', 'SOURCE_RANGE=lines 5 to 40', '--set', 'SECTION=one']);
  assert.equal(r.code, 0, r.err);
  const t = readFileSync(join(s.work, 'briefs', 'script.md'), 'utf8');
  assert.match(t, /references\/script-guide\.md/); assert.match(t, /script_tools\.py init --work /); assert.match(t, /section\.json/);
  assert.match(t, /check-all\.py --work \S+ --require-resolved/); assert.match(t, /Do NOT run `freeze-text\.py lock`/);
  assert.match(t, /sed -i ''/); assert.match(t, /rev-run --ledger/);                                          // the macOS sed note and the rev-run form
});

test('the auditor brief (D56): stage 20b, writes only AUDIT.md, names the categories, the fix and packaging rounds, and its own ledger', () => {
  const s = setup();
  const r = node(join(s.stub.ops, 'agent-brief.mjs'), ['--work', s.work, '--role', 'auditor', '--source', join(s.work, 'src.md'), '--set', 'SOURCE_RANGE=lines 5 to 40', '--set', 'SECTION=one']);
  assert.equal(r.code, 0, r.err);
  const t = readFileSync(join(s.work, 'briefs', 'auditor.md'), 'utf8');
  assert.deepEqual(placeholdersOf(t), []);
  assert.match(t, /--stage 20b/); assert.match(t, /AUDIT\.md/); assert.match(t, /must not edit it/);
  for (const c of ['MISSING', 'DISTORTED', 'CHAIN', 'POINTER', 'UNNATURAL', 'SLOP', 'HOOK', 'RETENTION', 'OVERREACH']) assert.match(t, new RegExp(c));
  assert.match(t, /FIX-ROUND-<n>\.md/); assert.match(t, /## Packaging round/);
  assert.ok(existsSync(join(s.work, 'ledger-auditor', 'config.json')));
  assert.match(t, /lines 5 to 40/);
});
