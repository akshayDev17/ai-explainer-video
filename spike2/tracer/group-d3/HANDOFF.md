# HANDOFF: spike 2 tracer, stage group D3 done: pipeline fixes (7b) and SEGMENT 2 (scene m08s3-02 built, checked, reviewed on stills; no render). Segments 1 and 2 are finished. NEXT: segment 3 only. PROTOTYPE - throwaway.

Written for a fresh agent that builds segment 3 (4 lines, `m08s3-03`) as the stop-and-resume test. Repo `/Users/aprabhak/Documents/my_github/ai-explainer-video`, worktree `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt` on branch `spike/tracer-1` (pushed, never merge). Rules that bite (unchanged): no co-author trailer; `git fetch` before every commit; videos only under `videos/`; tokens read, never estimated; ledger per stage with `begin` and `rev-begin` called LIVE (D3 forgot `begin` for 7b: retroactive entry flagged); full absolute paths; never edit or read `~/.claude/skills`; do not open the CNN repo `videos/` folder; build only from the absorbed copy under `wt/spike2/tracer/motionmaxed/`; do not render (render is a later group). The Bash tool runs zsh: run commands under `bash -c` or from a script (zsh does not word-split variables, and a failed `cp &&` silently skipped a patch once).

## Finished
- 7a resume check of segment 1: all PASS (beat, layout, text, look, lint G5, selftest).
- 7b pipeline fixes (`wt/spike2/tracer/group-d3/pipeline-fixes-7b.md`): (a) layout-check OCCLUDED/VEILED test (seeded fault `fixtures/layout-occluded`, fix `layout-occluded-fixed`, draft-1 of segment 1 reconstructed and caught); (b) per-line word times in `work/audio/beats-input.json` (`lines[i].words`), sub-beats `{ id, line, word }` in `checks/scene-kit/beats.js`, beat-check B8/B9, five `fixtures/beat-word-*`. `checks/run-check-tests.sh`: expectations met 69, not met 0 (was 58).
- Segment 1: `work/scenes/m08s3-01/` (D2, unchanged; still passes after the component extensions).
- Segment 2: `work/scenes/m08s3-02/` (`index.html` 236 lines, `storyboard.md`, `component-log.md`, `gate-flags.md`, `review-notes.md`, `scene-trace.md`, `metrics.md`, `checks-output.txt`, `review-contact-sheet.png`, `review-detail-final.png`, `seam-sheet.png`). All four checks, lint G5 and selftest PASS. Committed copy: `wt/spike2/tracer/group-d3/`.
- Ledger stages 7a, 7b, 7c (attempt 1 storyboard, 2 build), 7d in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/ledger/ledger.jsonl`. D3's transcript: `ledger/config.json` (last entry) and `work/my-transcript-path-groupD3.txt`. Add yours to `config.json`; find it with `grep -l "<first words of your prompt>"` in the session's `subagents/` folder.

## Next (segment 3, NOT built): `m08s3-03`, 4 lines, from `work/audio/script.json` segment 3 and `work/audio/beats-input.json` segments[2]
Add stage ids of the orchestrator's choosing to `wt/skills/explainer-video-from-coursework/tools/stamp.mjs` STAGES if they are not there yet (6, 6b, 6c, 7, 7a to 7d, 8 exist).
Hold on `window.SCENE_BEATS`: declare sub-beats as `{ id, line, word }`; every declared beat must be used (B6); a line with sub-beats needs no line beat. Word 22 of line 0 ("colour") has no aligned time: pick a neighbour. Segment 3 is where the `--ch-r/g/b` channel colours are for (red, green and blue maps of a colour image) and where weight counts appear (accent = kernel weights, bars as in segment 1; `Chip` is now a component). Numbers on screen must be narrated or allow-listed (`work/trace-table.md`, `work/numbers.json`); segment 2 printed none beyond the narrated ones.
Continue the series look: same paper, slab, ghost, kernel props, right-hand column at x 1240 (segment 2's column of six slots ends with m, 3 × 3, 1, 1, none, C in / C out: segment 3 counts weights with that setting, so a returning ledger or a pointer to it would be continuity). Seam sheets: last frame of segment 2 beside the first of segment 3 (`work/scenes/m08s3-02/seam-shots.mjs` is the pattern).

## What a successor must read, in order
1. `/Users/aprabhak/Documents/my_github/ai-explainer-video/CLAUDE.md`, `docs/decisions.md` (D34, D35), `docs/spike-coverage.md`.
2. `work/scene-guide.md` (section 6 is new: sub-beats, occlusion, bash note), then this file, then the D2 and D1 sections below if a check misbehaves.
3. The finished scenes as RECORDS OF A WORKING CALL PATTERN: segment 2 first (`index.html` shows sub-beats, `component-log.md`, `gate-flags.md`, `review-notes.md`, `metrics.md`), then segment 1.
4. Components: `work/scenes/_components/{pixel-grid,kernel,annot,chip}.js` (pixel-grid has `skip`, kernel has `lines`, chip is new).
5. Do NOT read `work/scenes/_scratch/` (a reconstruction of segment 1 draft 1 used as the occlusion test case).

## Verify D3 first (cheap, offline; from the worktree, under bash)
```
cd /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt
for s in m08s3-01 m08s3-02; do S=../work/scenes/$s/index.html; for c in beat-check layout-check text-check look-check; do node spike2/tracer/checks/$c.mjs $S | tail -1; done; node spike2/tracer/motionmaxed/scripts/lint.mjs $S --times 1,5,9 | grep GATE; node spike2/tracer/selftest-runtime.mjs $S | tail -1; done   # all PASS
spike2/tracer/checks/run-check-tests.sh | tail -1                                                                                                          # expectations met: 69   not met: 0
```
`work/audio/beats-input.json` and `beats.js` were regenerated by `wt/spike2/tracer/make_beats_input.py <work/audio>` (old line fields verified identical); a copy of the json is in `group-d3/beats-input.json`.

## Open issues carried
1. Segment 3 not built. The renderer contract mismatch (D34, D35: `renderAt`/`VIDEO_META` versus `__seek`, Chrome mode) is untouched; render is a later group.
2. Not seen by the user. Questions after the first render of segments 1 and 2: is the right-hand ledger of six slots (segment 2) a useful anchor or the most deck-like element; are lines 2 and 3 too sparse (small 5 × 4 map, empty middle); is the crossed-out half-height slab a fair picture of "no pooling"; is segment 1's 11 × 11 weight block too dense (D2 question).
3. look.py G0 G2 G3 G6 not run (no render). Segment 2: frames 0 to 8 are blank paper (G2 watch), ring cascade is 22 frames of continuous change (G6 watch).
4. Suggestions for the skill (not applied): `begin --at` in stage-ledger, a contact-sheet command in `checks/` (the review-shots and seam-shots here), say when a computed number may be shown, say where a handoff lists which transcript file is yours (`metrics.md` of segment 2, items 1 to 9).

---
# HANDOFF: spike 2 tracer, stage group D2 done for SEGMENT 1 ONLY (scene m08s3-01 built, checked, reviewed on stills; no render). PROTOTYPE - throwaway.

Written for a different model to build segments 2 and 3 (and for a stop-and-resume test). Repo `/Users/aprabhak/Documents/my_github/ai-explainer-video`, worktree `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt` on branch `spike/tracer-1` (pushed, never merge). Rules that bite (unchanged): no co-author trailer; `git fetch` before every commit; videos only under `videos/`; tokens read, never estimated; ledger per stage with `rev-begin` called LIVE; full absolute paths; never edit `~/.claude/skills/motionmaxxing` and do not read `~/.claude/skills` at all (independence test); do not open the CNN repo `videos/` folder; build only from the absorbed copy under `wt/spike2/tracer/motionmaxed/`. Run commands under bash (zsh does not word-split variables).

## What a successor must read, in order
1. `/Users/aprabhak/Documents/my_github/ai-explainer-video/CLAUDE.md`, `docs/decisions.md`, `docs/spike-coverage.md` (as before).
2. `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scene-guide.md` (how to build a scene, commands, quality bar). Then the D1 section further down this file only if a check misbehaves.
3. The finished scene as a RECORD OF A WORKING CALL PATTERN, not a template to copy for its look of content: `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scenes/m08s3-01/` (`storyboard.md` shows the shape of the storyboard that worked: line index, phrase, what changes, element, beat id and offset; `index.html` shows the call pattern of beats, offsets, components; `component-log.md`, `gate-flags.md`, `review-notes.md`, `metrics.md` carry what was learned). Segments 2 and 3 need their own storyboards from their own text (`work/audio/script.json`).
4. The three component files (below).

## What exists now (new in D2, all under `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scenes/`)
- `m08s3-01/index.html` (220 lines), `storyboard.md`, `component-log.md`, `gate-flags.md`, `review-notes.md`, `scene-trace.md`, `metrics.md`, `checks-output.txt`, review stills and sheets (`review-contact-sheet.png` is the D25 sheet; `review-detail-r0/r1/r2.png`; `review/`), helpers `review-shots.mjs` (many stills, one browser session), `make-sheet.sh` (ffmpeg tile, no drawtext), `dump-values.mjs` (the numbers the page shows, for an independent recomputation).
- `_components/pixel-grid.js`: `PixelGrid.build(parent, { id, left, top, cols, rows, cell, level: (r,c) => n, shade?: [px index per level] })` builds a `data-grid` container of look `cell` divs.
- `_components/kernel.js`: `Kernel.build(parent, { id, left, top, n, cell, weights })` returns `{ el, wl, rows }` (amber window `data-box`, weights layer `#<id>-w`, row elements `#<id>-r<i>` that you reveal with `M.cascade`); `Kernel.hops(M, '#id', [{ f, x, y, frames?, ease?, cut? }])` sets the x and y `kf` tracks (hold, hop of `frames` default 8 with `softLand`, `cut: true` = hard step); `Kernel.sum(level, weights, r0, c0, n)`; `Kernel.fmt(v)` (U+2212 minus).
- `_components/annot.js`: `Annot.arrow(parent, { id, x, y, len, dir: 'h'|'v', heads: 1|2 })`.
- Scene-only, inline in `m08s3-01/index.html` (extract if segments 2 or 3 repeat them): output map, ruler, chips (class `chip`, paper plate over a busy image), bars (class `bar`, accent rectangle, length = weights x 4 px), intro slabs, reach squares.
- Load them from a scene in `work/scenes/<key>/index.html` with `<script src="../_components/pixel-grid.js">` etc. AFTER motion.js and beats.js, BEFORE the inline script; build DOM first, then the Motion calls.
- Stage ids: `6` storyboard, `6b` build and checks, `6c` review are now in `wt/skills/explainer-video-from-coursework/tools/stamp.mjs` (`6c` added, one word, additive). This agent's transcript is in `ledger/config.json` and `work/my-transcript-path-groupD2.txt`. For segments 2 and 3 use new attempts of the same stage ids (the ledger counts attempts), and add the new agent's transcript to `ledger/config.json`.

## How to call the pattern (what worked)
```js
window.SCENE_BEATS = { segment: 'm08s3-02', beats: [ { id: 'x', line: 0 }, ... ], allow: [ ... ] };   // one beat per line
const B = Beats.use(window.SCENE_BEATS, 30);  const M = Motion.film({ fps: 30, duration: B.duration, width: 1920, height: 1080, clock: 'smooth' });
const OFS = { x: { thing: 36 } };               // frames after a line starts, read off work/audio/narration/<key>.words.json (word onset seconds x 30 minus the line's offset into the segment)
const f = (id, k) => B.f(id, k == null ? 0 : (typeof k === 'number' ? k : OFS[id][k]));    // negative offsets are fine: enter in the silence BEFORE a line so the onset frame is not empty
```
Per-word times (to type the offsets) come from `work/audio/narration/<key>.words.json` and the line's `wordFrom` in `beats-input.json`; scene time of a word = word.s + 0.6 (lead). Segment 2 lines and times: `work/audio/beats-input.json` segments[1].

## Verify D2 first (cheap, offline; from the worktree, under bash)
```
cd /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt
S=../work/scenes/m08s3-01/index.html
for c in beat-check layout-check text-check look-check; do node spike2/tracer/checks/$c.mjs $S | tail -1; done      # four PASS
node spike2/tracer/motionmaxed/scripts/lint.mjs $S --times 1,5,9 | grep GATE                                       # G5 PASS
node spike2/tracer/selftest-runtime.mjs $S | tail -1                                                              # SELFTEST PASS
node ../work/scenes/m08s3-01/dump-values.mjs $S | head -c 300                                                       # numbers the page shows
```
Expected: `checks-output.txt` in the scene folder has the same lines.

## Results of D2 (segment 1)
- Passed: beat-check (6 beats, shift test 0 moved), layout-check, text-check (narrated numbers {1, 4, 11}, dimension {11 × 11}, allow-list empty), look-check, lint G5 (after revision 1), selftest (564 elements, 0 mismatches). Independent Python recomputation of all 121 weights, 345 image shades and the 8 output numbers: identical.
- Failed or open (details `gate-flags.md`, `review-notes.md`): the draft passed all automated checks while three labels were invisible (layout-check has no occlusion test; fixed by z-index, suggestion in `metrics.md` item 1); lint D1 left-anchored headline (real, fixed); look.py G0 G2 G3 G6 NOT RUN (no render); line 4 is the thinnest picture; the integer weights, the 23 x 15 image and the output numbers are illustrative values for the user to judge; three amber things at the last frame.
- Time and tokens (ledger `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/ledger/ledger.jsonl`): stage 6 324.1 s (output 39,336 tokens), 6b 214.7 s (30,169), 6c 277.9 s (31,634) with 2 revisions (72.6 s, 48.2 s); first passing draft 8 min 54 s after stage 6 began; harness claude-code, model claude-sonnet-5-5.

## Open issues carried (D2 adds to D1's list below)
1. Segments 2 and 3 are NOT built. The renderer contract mismatch (D1 open issue 1: `window.renderAt`, `VIDEO_META`, `--disable-gpu`) is still unresolved: render is the next group and needs it.
2. The sub-beat offsets in a scene are typed by hand from words.json and checked by nothing (`metrics.md` items 2 and 3).
3. The user has not seen the scene (no video yet). Questions for the user after the first render: is the 11 × 11 weight block too dense; do the hops of the flurry read at 9 frames apiece; is line 4 too quiet; is amber on the small kernel stack and bars one meaning ("a kernel and its weights") or two.
4. Items 1 to 9 in `metrics.md` are suggestions for the skill, not applied (the skill folder was not touched except the one-word stamp.mjs stage id).

---
# HANDOFF: spike 2 tracer, stage group D1 done (absorbed runtime, look, pre-render checks, scene guide). PROTOTYPE - throwaway.

Written for the scene authors (group D2) and any model resuming from files only. Repo `/Users/aprabhak/Documents/my_github/ai-explainer-video`, worktree `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt` on branch `spike/tracer-1` (pushed, never merge). Rules that bite: no co-author trailer; `git fetch` before every commit; videos only under `videos/`; tokens read, never estimated; per-stage ledger with `rev-begin` called LIVE (group D1 did not in 5a and 5c: those entries are retroactive); full absolute paths; never edit `~/.claude/skills/motionmaxxing`; do not open the CNN repo's `videos/` folder. No scene was built in D1: the three scenes (m08s3-01..03) are D2's.

## Read first (in this order)
1. `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scene-guide.md` (how to build a scene, the commands, the quality bar).
2. `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/look/look.md` and `look.json` (the series look: paper ground, amber accent = the kernel, props, rules for numbers and formulas).
3. `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/decisions-local.md`, section "Stage group D1" (D1-L1..L13; D1-L2 is open for the user).

## What exists (all under `WT=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt/spike2/tracer`)
- `$WT/motionmaxed/`: the absorbed copy (runtime, hero3d kept not built, retuned `scripts/lint.mjs` G5, `scripts/look.py` with no timecodes and the new G6 holds-not-creep gate, references, `taste-rules.md`, `templates/scene.html`, LICENSE verbatim, NOTICE, README). Proofs: `$WT/absorb-proof.sh` (no `$SKILL`, `~/.claude/skills`, provider script, ElevenLabs, brand capture, image plates, phone kit: PASS), `$WT/verify-copy.sh` (13 changed files all marked "CHANGED FOR EXPLAINERS:", 2 new files, 42 verbatim), `$WT/absorb-tests.sh` (5 seeded references and an unmarked edit are caught), `$WT/selftest-runtime.mjs` (runtime regression page: SELFTEST PASS; also run it on a scene).
- `$WT/checks/`: `beat-check.mjs`, `layout-check.mjs`, `text-check.mjs`, `look-check.mjs`, `make-look.mjs`, `look-lib.mjs`, `page-lib.mjs`, `spoken.mjs` (spoken numbers to digits), `shot.mjs`, `scene-kit/beats.js` (`window.Beats`), `run-check-tests.sh` (24 fixtures x 4 tools: 58 expectations, all met), `look-seeded-fault.sh`.
- `$WT/fixtures/`: generators `gen_lint_fixtures.py`, `gen_check_fixtures.py` and their output folders. Regenerate with those; do not hand-edit generated HTML.
- Look: `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/look/{look.json,look.css,look.md,look-sample.png}`. Edit `look.json` then `node $WT/checks/make-look.mjs`.
- Evidence: `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/d1/` (`absorb/`, `gates/`, `checks/`, `checks-matrix.txt`, `lint-all/`, `look-seeded-fault.txt`, `gate-flag-log.md`); committed copy in `$WT/group-d1/`.

## How to run (from the worktree, `cd /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt`)
```
node spike2/tracer/checks/beat-check.mjs <scene/index.html>      # exit 1 on a fault
node spike2/tracer/checks/layout-check.mjs <scene/index.html>
node spike2/tracer/checks/text-check.mjs <scene/index.html>
node spike2/tracer/checks/look-check.mjs <scene/index.html>
node spike2/tracer/motionmaxed/scripts/lint.mjs <scene/index.html> --times 1,5,9
spike2/tracer/checks/run-check-tests.sh                           # the checks' own tests (expect: expectations met: 58, not met: 0)
```
Verify D1 first (cheap, offline): the line above, `spike2/tracer/absorb-proof.sh | tail -1` (PASS), `spike2/tracer/verify-copy.sh | tail -1` (PASS), `spike2/tracer/checks/look-seeded-fault.sh` (baseline PASS, edited accent FAIL with STALE, regenerated PASS, restored PASS and byte-identical).

## Open issues (with evidence)
1. **D14 contract mismatch for the renderer (not fixed, not tested).** The coursework `tools/render.mjs` waits for `window.VIDEO_META` (`{width,height,fps,total}`) and draws with `window.renderAt(t)` without awaiting (lines 106 and 121), launches Chrome with `--disable-gpu`, and takes `--scene src/scene-diagram.html?...` relative to the repo root. The absorbed runtime exposes `window.__seek(t)` (may be async), `__duration`, `__ready`, `__events` and its own renderer launched with `--enable-unsafe-swiftshader --ignore-gpu-blocklist`. A scene will not render with the coursework renderer until one side adapts (the neutral renderer should read both; a 3-line shim `window.renderAt = t => window.__seek(t)` plus a `VIDEO_META` is the obvious bridge, unverified). D22 (one pinned Chrome mode) is also open.
2. **Two browser locators.** `_cdp.mjs findChrome` wants `/Applications/Google Chrome.app` (or CHROME_PATH); coursework `chromium.mjs` wants the Playwright headless shell. The checks use the first, the renderer the second. The neutral library should have one.
3. **Gates are calibrated on fixtures only.** G6 thresholds (0.02, 1.0, 0.8 s), the G3 hold 2.4 s and the lint exemption thresholds (2 percent, 3 blocks) are mine; re-check on the first real renders (D1-L5, L6, L1).
4. **No reading-time check** for on-screen text (D1-L4). pacing-check.mjs does not apply to free HTML.
5. **Accent meaning (D1-L2) is open for the user.**
6. **GSAP is not Apache-2.0** (GreenSock "No Charge" licence, see `$WT/motionmaxed/NOTICE`); a shared plugin library that others install needs that licence read first.
7. **Text-check limits**: set matching per segment, "one" and ordinals count as numbers, no fractions, formulas only allow-listed (header of `checks/text-check.mjs`).
8. **Ledger**: 5a and 5c revisions retroactive; token totals are a floor by one message per stage and cover this agent only (no subagent spawned); stage ids 5a to 5d were added to stamp.mjs.
9. Groups A and B open issues below still stand (script length over the cap, the slice has no split segment, two pronunciation mismatches, voice not in the audio cache key, and so on).

## Next: stage group D2 (scenes)
Build the three scenes from the template, one per segment, saved per segment; run the four checks plus lint and the seek self-test after each; render with the shared renderer (resolve open issue 1 first); log every gate flag as real or false alarm; `rev-begin` live for each revision; contact sheets (D25) need a vision model.

---
# HANDOFF: spike 2 tracer, stage group B done (audio and alignment for a 3-segment slice). PROTOTYPE - throwaway.

Written for a different model to resume from files only (group A's handoff is kept verbatim below, and at `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/HANDOFF-groupA.md`). Repo `/Users/aprabhak/Documents/my_github/ai-explainer-video`, worktree `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt` on branch `spike/tracer-1` (pushed, never merge). Rules that bite: read CLAUDE.md, docs/decisions.md, docs/spike-coverage.md first; videos only under `videos/`; no co-author trailer; tokens read from the transcript never estimated; ledger per stage, rev-begin/rev-end called live; full absolute paths; do not open the CNN repo `videos/` folder (development set).

## Next: stage group C (scenes)
1. Verify group B first (all cheap, offline, no API): `python3 /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt/spike2/tracer/make_beats_input.py /Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio` must print `lead 0.6 gap 0.75 tail 1.6`, three segments with coverage 96/99, 98/99, 87/88, and t0/t1 `0/40.09`, `40.09/75.51`, `75.51/112.13`. Check `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio/narration.wav` is 112.130068 s with `ffprobe -v error -show_entries format=duration -of csv=p=0`. Do NOT rerun align.mjs (one transcription request is spent; the cache in `narration/*.words.json` is valid) and do NOT rerun build-audio without need (a rerun is free while text is unchanged: 3 "reused" lines, 0 calls).
2. Build the three scenes (slice is segments m08s3-01..03, about 112 s) from `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio/beats-input.json` (browser-loadable twin: `beats.js`, `window.BEATS_INPUT`). Anchor every beat to a line index of its segment (segment 1: 6 lines, segment 2: 6, segment 3: 4); time of a beat in scene time = `lines[i].start` (already includes the 0.6 s lead, relative to the segment window start t0). Do not hand-type seconds.
3. Segment text is in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio/script.json` (3 segments; full 43-segment script in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/script/script.json`).

## What group B did (stage ids 4 and 4b in the ledger)
- **Re-verified group A**: `run_script_stage_checks.sh` gave numbers mismatches 0, trace flags=0, split 43 segments max 129 over cap [], splitcheck differences 0, script-check `--max-min 30` valid (exit 0). Nothing changed in git.
- **Stage 4 audio**: `build-audio.mjs --voice Aoede` (Gemini TTS, model gemini-3.8-flash-lite-tts, batch, defaults lead 0.6 gap 0.75 tail 1.6) on `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio/script.json` (first 3 of 43 segments, same videoIndex 2). Durations measured by ffprobe: **m08s3-01 39.34 s (99 words), m08s3-02 34.67 s (99 words), m08s3-03 34.42 s (88 words)**; narration track 112.13 s. Windows tile: 0-40.09, 40.09-75.51, 75.51-112.13. Log `build-run1.log`. Key came from the keychain, never printed (log shows only "secret store (Keychain), 53 chars").
- **Cache seeded faults** (full evidence `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio/cache-test-results.md`, committed copy in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt/spike2/tracer/group-b/`): (a) one word changed in segment 2: only that segment re-synthesised (1 batch job), others reused, md5 of the others unchanged: PASS. (b) Voice flag changed to Kore only: all 3 segments silently reused, 0 calls, wav md5 identical, but `timeline.json` says `"voice": "Kore"` while the audio is Aoede: **FAIL, gap confirmed** (cache key = segment text only; voice, model, style are not keyed). Tests ran on copies `work/audio-faulttest-A/` and `-B/`; `work/audio/` holds the accepted run 1.
- **Stage 4b alignment**: `align.mjs --whole-track` (forced, because with 3 or fewer pending segments the tool picks per-segment mode = 3 requests) = **1 transcription request** (285 words back). Coverage (script words aligned): **01 96/99 = 97.0%, 02 98/99 = 99.0%, 03 87/88 = 98.9%**; lines aligned 16 of 16. The tool clamped 8, 4 and 4 out-of-order word offsets (tiny words: "a", "the" got 0.05 s). Log `align-run1.log`; raw output `lines.json`, `narration/*.words.json`.
- **Repair (own copy only; skills/ untouched)**: `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt/spike2/tracer/make_beats_input.py` derives each line's span from every transcript word assigned to the line (unmatched transcript words inherit the previous aligned word's line), clamps to [0, wav duration], forces monotonic. Effect on this slice is negligible: 2 of 32 line times differ from the tool's (seg 3 line 0 start -0.01 -> 0.0; seg 2 line 5 end 34.71 -> 34.67). The slice had no lost line edges, so the repair is not stress-tested here.
- **Beats input**: `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio/beats-input.json` and `beats.js` (per segment: key, index, t0, t1, windowDur, speechStart, speechEnd, speechDur, lead, scriptWords, alignedWords, coverage, lines[ line, text, start, end (scene time = relative to t0), wavStart, wavEnd (relative to the WAV), wordFrom, wordTo, nScriptWords, nMatched, toolStart, toolEnd ]; top level lead, gap, tail, total, voice, ttsModel). Validated: windows tile, lines monotone and inside the window, line count equals sentence count.
- **Pronunciation round-trip** (`pronunciation-roundtrip.md`, same transcript, no extra request): 4 mismatches in 286 words, none confirmed: "eleven by eleven" heard as "11 by 1"; "keeps" heard as "meets" (seg 2); "here is" as "here's"; "colour" as "color" (spelling). Handoff risk terms present and heard right: ZFNet, VGG, AlexNet, ReLU, m, C. Not testable (not in slice): VGG-sixteen, w, b, x, e i, c i, rho, C prime, NVIDIA.
- **Ledger** (`/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/ledger/ledger.jsonl`): stage 4 attempt 1 346.8 s, stage 4b attempt 1 96.3 s with one live revision (8.5 s). Summary in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/ledger-summary.md` (group B section). Transcript added to `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/ledger/config.json`.

## Open issues (group B), with evidence
1. **Voice/model/style not in the audio cache key** (above). Real consequence: a voice change in a run is silently ignored and the timeline mislabelled. Proposed fix, not applied: write voice, model and style into `<key>.src` and compare. Needs a decision whether the spike fixes it in the skill.
2. **The slice contains no split segment** (decisions-local D-B1): the matrix's "one long section" is not met. Segments 12-13 (step two's weights) or 37-38 (VGG-16 working) would be the ones to add; each needs 2 TTS segments and, because align.mjs caches by segment, one more transcription request for the extension (the whole-track pass would re-request only the segments still missing).
3. **Two unresolved pronunciation mismatches** ("eleven by eleven" heard "11 by 1" at 8.6-9.5 s of m08s3-01; "keeps" heard "meets" at 25.3 s of m08s3-02). Cannot be settled without listening or a second transcript; the on-screen text for segment 1 must still say 11 by 11 (the script and trace say so).
4. **align.mjs auto-mode picks per-segment (3 requests) when 3 or fewer segments are pending** (AUTO_WHOLE_TRACK_ABOVE=3); I forced `--whole-track`. For the real 43-segment run it picks the whole track (one request, the track is about 26 min under the 28 min pass cap, so ONE request: but 26 minutes is close to the model's 30 min word-timestamp limit; script is 3,622 words).
5. **Transcriber outliers**: 16 of 285 word offsets came back out of order and were clamped by the tool (they hit only short function words); line spans were unaffected.
6. **Measured pace**: 151, 171 and 153 words per minute (segment 2 is 171, the fastest); `script-check` estimates 26.0 min for 3,622 words, so expect the real total to be near 3,622 / 155 = 23 min speech plus gaps (0.75 s x 42 = 31 s).
7. Group A open issues 1-10 below still stand (length over the 25 min cap; trace blind spots; student test not run; and so on).
8. Token totals are a floor by one message per stage and cover this agent only (no subagent spawned). Batch TTS and transcription time is wall clock, not tokens; Gemini API token usage is not recorded by any adapter here (unavailable).

---
# (group A's handoff, kept verbatim)

# HANDOFF: spike 2 tracer, stage group A done (instrument, plan, script). PROTOTYPE - throwaway.

Written for a different model to resume from files only. Repo `/Users/aprabhak/Documents/my_github/ai-explainer-video`, worktree `videos/spike2-tracer/wt` on branch `spike/tracer-1` (from origin/main 3e8d6f0, pushed, never merge). Read first: CLAUDE.md, GLOSSARY.md, docs/decisions.md, docs/spike-coverage.md, docs/adr/0001-*.md. Rules that bite: videos only under `videos/`; no co-author trailer; tokens are read, never estimated ("unavailable" with a reason if unreadable); the CNN repo's `videos/` folder (M1) is the development set and must not be opened; only the module-08 README may be read from the CNN repo, and not edited.

## Drawn material
- Module `08-classic-architectures` (`work/../draw.json`). Section drawn with `random.Random(20261215).choice` over the seven `## N ·` headings: **`## 3 · ZFNet and VGG: smaller kernels, more depth`** (README lines 237-372). Content section, no redraw.
- Scratch copy of the README (identical, line numbers match): `work/scratch/notes/08-classic-architectures.md`.

## Done
1. **Instrument.** `wt/spike2/tracer/stage-ledger.mjs` (wraps `skills/explainer-video-from-coursework/tools/stamp.mjs`; stamp's stage set widened by `'0','1','2'`, additive) and `token-reader.mjs`. Ledger: `ledger/ledger.jsonl` (one row per stage attempt: seconds, attempt, harness, model, 4 token fields, revisions with reason and tokens), `ledger/events.jsonl`, `ledger/timing.jsonl`, `ledger/config.json` (transcript list), summary `work/ledger-summary.md`. Token reader proof: `work/token-proof/` (synthetic fixture with hand-computed sums, plus a real 14-message stretch of another agent's transcript recomputed by independent Python: identical). Facts about the harness's transcript: `work/token-reader-notes.md`. **This agent's own usage is readable** from `~/.claude/projects/-Users-aprabhak-Documents-my-github-My-Courseworks-CNN-Computer-Vision/b289625b-.../subagents/agent-af7674edbedf11f82.jsonl` (path in `work/my-transcript-path.txt`).
2. **Plan.** `planner.mjs` run on a scratch dir holding only the module-08 README: `work/plan/plan.md`, `plan.json` (6 videos; coverage `17 assigned, 0 excluded, 0 orphaned`, parser self-check 18 headings seen = 18 parsed). Section 3 is plan video index 2 (14.8 min, 2,064 narratable words). Not run: Stage 2 (retitle/enrich); the planner's titles are rough (video 2 is titled `· ZFNet and VGG: ...`, the number dropped; videos 1, 3, 4 are all titled with the module title).
3. **Script.** `work/script/`: `narration.tpl.txt` (hand-written, number placeholders, every sentence ends with trace tags), `narration.txt` (plain voice-over text, 3,622 words, 37 paragraphs), `segments/seg-NN.txt` + `segments/segments.json` (**43 segments**, max 129 words, cap 130), `script.json` (the coursework skill's script format, `videoIndex 2`, ready for `build-audio.mjs`; `covers` = the plan's section id), `sentences.json`, `number-audit.tsv`, `script-check-*.txt`. Also in `work/`: `coverage-ledger.md`, `added-claims.md` (39 ADDED rows with type), `trace-table.md` (83+1 source rows, every sentence mapped), `numbers.log` / `numbers.json` (57 lines recomputed in Python, 0 mismatches; includes VGG-16/19 parameter counts 138,357,544 / 143,667,240), `seeded-fault-results.md`, `decisions-local.md`, `ledger-summary.md`.
4. **Seeded faults.** Trace check caught an untagged claim, a wrong number under a valid tag (150 vs 138 million), and a corrupted source citation. Split check caught one deleted word. Each control passes. Limits are stated at the end of `seeded-fault-results.md`.
- Re-run everything: `cd work/script && ../../wt/spike2/tracer/run_script_stage_checks.sh` (numbers, build, trace, split, split-equality, audit, ledgers); `../../wt/spike2/tracer/make_script_json.py . ../plan/plan.json` then `node ../../wt/skills/explainer-video-from-coursework/tools/script-check.mjs --script script.json --plan ../plan/plan.json [--max-min 30]`; `../../wt/spike2/tracer/seeded_faults.sh`. Edit narration only in `narration.tpl.txt`, then re-run (never edit `narration.txt` or the segments by hand).

## Next: stage group B (audio and alignment)
- Verify this stage first: run the commands above and expect `flags=0`, `differences: 0`, `mismatches: 0`.
- Stage `4` audio: `node skills/explainer-video-from-coursework/tools/build-audio.mjs --script <script.json> --out <workdir> --voice Aoede` (Gemini TTS only; key from the OS keychain, `security find-generic-password -s gemini-tts -w`, never printed). All 43 segments cost 43 TTS calls; the spike needs "at least two segments and one long section", so choose the subset deliberately and record which (the long-section requirement is met by paragraphs the splitter had to cut at sentence ends: paragraphs 2, 8, 10, 11, 33, 36 each became 2 segments, e.g. step two's weights = segments 12-13 and the VGG-16 working = segments 37-38). Use `--only <key>` for a smoke test. Then Stage `4b` align.
- Use the ledger for every stage: `node wt/spike2/tracer/stage-ledger.mjs begin|rev-begin|rev-end|end --dir ledger --stage <id>` (call rev-begin live; the `--at` form is only for after-the-fact entries and is flagged retroactive). Add the transcript of any subagent you spawn to `ledger/config.json` `transcripts`, or its tokens are not counted. Stage ids 4 and 4b are already in stamp's set.
- Listen for pronunciation risks (decisions-local D-A15): "VGG-sixteen", "ReLU", single letters m, C, w, b, x, "e i", "c i", "rho", "C prime".

## Open issues (with evidence)
1. **Length versus cap.** The script is 3,622 words = 26.0 estimated video minutes; `script-check` at the default 25-minute cap exits 2 (`work/script/script-check-default-cap25.txt`), exits 0 with `--max-min 30` (`...-cap30.txt`). The plan estimated 14.8 minutes, so definitions plus worked arithmetic made it 1.75x the plan; the planner cannot split inside a section. Decision for the user: ship as one long video, or split into two videos between segment 20 and 21 (before "Now what the stack can compute"; segments 1-20 = 1,715 words, about 12.3 estimated minutes, segments 21-43 = 1,907 words, about 13.7), or raise the cap. Not trimmed.
2. **Trace check blind spots.** A wrong tag on a sentence with no numbers passes; hand-typed number words bypass the placeholder check (reviewed by hand, list in `coverage-ledger.md`). CLAUDE.md lists "faithfulness check" as undecided for the skill (D32/D33); this tooling is spike-only.
3. **Student test (step 7) not run** (out of this group's scope; spike-only, needs an independent key writer).
4. **Coverage ledger was generated after the draft**, not written first (decisions-local D-A11).
5. **Stage 3 revisions were recorded retroactively** (`retroactive: true`), windows from the transcript's own timestamps of the check runs, not live.
6. **Token totals are a floor by one message per stage** (the in-flight message that issues `end`), and cover this agent only (no subagents spawned).
7. **Planner titles** (above) and **stamp.mjs stage set** lacked stages 0-2 (fixed additively here; the same would be needed in the neutral library, D14).
8. A35 uses VGG-16's per-stage layer counts, an external fact not in the README (tagged ADDED; corroborated by the source's own 3,913,728).
9. Acronym warnings from script-check (VGG, NVIDIA): 14 warnings, not errors.
10. **Planner side effect.** Run from a scratch dir inside the repo, `planner.mjs` appended `/videos/spike2-tracer/work/scratch/out/` to the main checkout's `.gitignore` (documented behaviour of Stage 0). I reverted that uncommitted edit (`videos/` is already ignored). Expect the same if the planner is run again from inside the repo.
