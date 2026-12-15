# Scene-author guide (group D2 reads this first)

PROTOTYPE - throwaway (spike/tracer-1). Build ONE scene per narration segment. Slice: segments `m08s3-01..03` (6, 6 and 4 narration lines). Do not read the held-out source beyond `work/audio/script.json`.
Worktree `WT=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt`, work dir `W=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work`. Run every command from `$WT`.

## 1. Where things are
- Scene: `$W/scenes/<segment key>/index.html`, copied from `$WT/spike2/tracer/motionmaxed/templates/scene.html` (paths in it already fit that place). One folder per segment; save per segment (D13).
- Look: `$W/look/look.json` (tokens, roles, rules, props), `look.css` generated from it, `look.md` (why). Never type a colour or a font: use `var(--ink)`, `var(--accent)`, classes `t-label t-body t-statement t-number eq var accent cell kernel ghost slab ch-r ch-g ch-b`. The accent means ONE thing: the kernel (its window, weights, weight counts).
- Beat times: `$W/audio/beats-input.json` (browser twin `beats.js`, `window.BEATS_INPUT`): per segment, 0-based `lines[i] = { text, start, end }` in scene time (the 0.6 s lead is already in `start`).
- Numbers you may show: the narration text, plus derived values listed in `allow` with a source: trace-table id `T..` (`$W/trace-table.md`) or key of `$W/numbers.json` (`A17`, `A20`, ...).

## 2. How a scene is built
A scene is a pure function of time: `window.__seek(t)` draws the frame for time `t`, the same whether you jump to it or play to it. Author only through `Motion` (`M.enter, M.exit, M.kf, M.show, M.hide, M.cut, M.words, M.count, M.camera, M.snap, M.whip, M.dive, M.drift, M.wrap, M.cascade`; `M.hero3d` is kept for the later A/B, do not use it now). Never `setTimeout`, `Math.random`, `Date`, CSS animation or `gsap.set` outside the build. API: `$WT/spike2/tracer/motionmaxed/runtime/README.md`. Declare beats, then hang every tween on them:
```js
window.SCENE_BEATS = { segment: 'm08s3-01',
  beats: [ { id: 'kernel', line: 1 }, { id: 'say', lines: [2, 3] } ],        // line = narration line index; lines = a beat that holds over several lines
  allow: [ { text: '121', line: 1, source: 'A20', why: 'what it is' } ] };    // only for values not literally narrated
const B = Beats.use(window.SCENE_BEATS, 30);                 // reads BEATS_INPUT; a bare second or a missing line throws
const M = Motion.film({ fps: 30, duration: B.duration, width: 1920, height: 1080, clock: 'smooth' });
M.enter('#k', { at: B.f('kernel'), frames: 12, ease: 'softLand', from: { y: 40, opacity: 0 } });   // at: B.f(id, +frames after the line starts)
```
Never write a bare second or frame number as a time. Text 28 px or larger. A grid that prints numbers at its edges goes in `<div data-grid>`, an equation in `<span data-eq>` (kept whole: one element). Anything the layout check should treat as a box without text: `data-box`. Text that must stay below 28 px (a deliberate tiny annotation): `data-decor`, printed by the check and judged by the user.

## 3. Commands (all exit non-zero on a fault; each prints selector, time, what is wrong)
```
node spike2/tracer/checks/beat-check.mjs   <scene>   # declared against narration lines, order, coverage, resolve-beats, every beat used, shift test
node spike2/tracer/checks/layout-check.mjs <scene>   # overlaps, off-frame, clipped, text under 28 px at each beat time
node spike2/tracer/checks/text-check.mjs   <scene>   # every number, dimension and formula on screen is narrated or allow-listed
node spike2/tracer/checks/look-check.mjs   <scene>   # stylesheet generated from look.json, no own colours or fonts
node spike2/tracer/motionmaxed/scripts/lint.mjs <scene> --times 1,5,9   # gate G5, page chrome
node spike2/tracer/selftest-runtime.mjs <scene>      # seek-safety: Motion.selfTest must print SELFTEST PASS
node spike2/tracer/checks/shot.mjs <scene> <t> <out.png>   # a still; look at it, with the narration line next to it
python3 spike2/tracer/motionmaxed/scripts/look.py <render.mp4> --out <dir> --expect <window s> --strict   # after a render: G0 G2 G3 G6
```
Edit look: `look.json` then `node spike2/tracer/checks/make-look.mjs`; never edit `look.css`. Tests of the checks themselves: `spike2/tracer/checks/run-check-tests.sh` (58 expectations) and `spike2/tracer/gate-tests.sh`.

## 4. The quality bar (from `motionmaxed/taste-rules.md`)
- **Show the mechanism, do not caption it.** The fixtures in `spike2/tracer/fixtures/scene-clean` are check fixtures, a left-aligned stack of text: they are the thing NOT to build. Build the kernel sliding, the stride jump, the stack versus the single layer, the channels as offset sheets, ReLU snapping negatives to zero, the weight tally counting, from the look's props.
- **Every line of narration that explains something has something on screen that changes at that line** (beat-check fails a line with no beat; a transition line may share a beat by `lines: [from, to]`). Show it as the words are said: the thing appears 0 to 12 frames after its word starts.
- **One lit thing per frame**; accent only for kernel things; at most a quarter of beats are "the point"; big needs small around it.
- **Hold, do not creep (D22):** hold a picture still between beats; no slow drifts, no endless gentle scale (G6 fails them). Land decelerates (`softLand`), exits accelerate, nothing fades between scenes, no bounce.
- No page chrome, no deck layout, no card with a status dot, no numbers or formulas the narration does not support. A number is a digit string with `×` for dimensions (`11 × 11`).
- Log every gate flag you see as a real fault or a false alarm, with the reason, in the scene's note (D12, D15). A revision = one render-look-fix loop on one scene; call `stage-ledger.mjs rev-begin` when you start it, with the reason.

## 5. Limits you inherit (do not rely on what the checks cannot see)
Numbers are matched per segment as a set (the right number in the wrong place passes; `a × b` pairs are order-checked); "one" and ordinals count as numbers; fractions ("two thirds"), "twice", "half" are not parsed; a formula's structure is not verified, only its allow-list entry and its numbers; canvas/WebGL/CSS-content text and values between sample times are invisible to the text and layout checks. The shift test finds elements timed by a bare number only where they differ at the sample times. G6 sees drift only as a changing 96 x 54 luma copy. Full list: header of `spike2/tracer/checks/text-check.mjs`, `$W/decisions-local.md` (D1-L entries).

## 6. Added in stage 7b (group D3)
- **Sub-beats: "word N of line i".** `beats-input.json` now carries `lines[i].words = [{ n, w, start, end }]` (script words of that line, scene time; `start: null` = the aligner could not time that word). Declare `{ id: 'm', line: 1, word: 18 }` after the line's own beat (or instead of it: a line with a sub-beat counts as covered) and use `B.f('m', +landing frames)`; `B.f` then starts at that word. Do not type offsets read off words.json. beat-check B8 fails a word index outside its line, an untimed word, or `word` with `lines:[..]`; B9 fails sub-beats of one line declared out of word order; B6 fails a declared sub-beat the scene never uses. Segment 2 (`work/scenes/m08s3-02/index.html`) is the worked call.
- **Occlusion.** layout-check now fails OCCLUDED when something painted later covers a text (`document.elementFromPoint` at the centre and 4 inner points) and warns VEILED for a translucent cover. Script-built elements are appended after static markup and paint above it: give a label `z-index` (the `Chip` component does) or build it after the thing it sits on.
- Commands run under bash (`bash -c`, or the Bash tool's zsh will not word-split variables); stage ids for the ledger now include 7a to 7d.

## 7. Added in stage group D4
- `node spike2/tracer/checks/scene-status.mjs [--work <work dir>] [--no-rerun]` (stage 8b): per segment of `beats-input.json`, FINISHED / REDO / NOT STARTED; re-runs the six checks; exit 1 when a segment before the first NOT STARTED one is REDO. Run it first when you resume. A copy of the work folder must sit next to `work` (scene files link `../../../wt/...`).
- Ledger: stage ids by pattern (`8f`); `stage-ledger.mjs begin --at <iso>`; `stage-ledger.mjs register --dir ledger --stage <id> --marker <fresh string>` finds your own transcript (put the same string in the text of your first ledger call) and adds it to `config.json`.
- Segment 3 (`work/scenes/m08s3-03/`) is the third worked call: seam frame copied from the previous segment's last frame, a group scaled by a `kf` on a wrapper, hard step on `scaleY`, tint with `color-mix(... var(--ch-r) ...)` from script, a static CSS scale on an inner wrapper.
