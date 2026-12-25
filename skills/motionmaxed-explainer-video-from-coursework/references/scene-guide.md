# Scene guide: building the scene of one narration segment

One scene per narration segment: a free-HTML page that is a pure function of time and shows the mechanism the narration explains, in step with the words. This guide is the contract between the scene author and the checks. If a tool and this guide disagree, report it; do not work around it.

## 1. Where things are

A run's work folder `<work>` (the tools take `--work <work>`, default the current folder):

| What | Path |
|---|---|
| your scene | `<work>/scenes/<key>/index.html` (make the folder FIRST with `node tools/scene/new-scene.mjs <key> --work <work>`: it writes `index.html` from the template, a `storyboard.md` with its table header and a stub of each record; it refuses a folder that already holds files) |
| beat times | `<work>/audio/beats-input.json`; browser twin `<work>/audio/beats.js` (`window.BEATS_INPUT`); human table `<work>/audio/line-word-table.md` |
| the text you may show | the segment's narration (`<work>/audio/script.json`, key `<key>`), `<work>/script/trace-table.md`, `<work>/script/numbers.json` |
| the look | `<work>/look/look.json` (tokens, roles, rules, props), `look.css` generated from it; copy used by scenes: `<work>/_kit/look/look.css` |
| the kit | `<work>/_kit/runtime/` (Motion runtime, Beats, fonts, GSAP), `<work>/_kit/components/` (components, `kit.css`, the template) |
| the runtime API | `<work>/_kit/runtime/README.md`; craft text `<work>/_kit/runtime/taste-rules.md` and `references/` |

`beats-input.json` holds, per segment: `windowDur`, and `lines[i] = { text, start, end, words: [{ n, w, start, end }] }` in **scene time** (the lead silence is already in `start`; segment time zero is the window start). A word the aligner could not time (a spoken number, a spelled-out `R e L U`, a hyphenated compound) has `start: null` and `end: null` but an ESTIMATE, `startEst` / `endEst` (`est: "digits"` when the transcriber wrote its digits and the estimate lies inside their span, `est: "gap"` when it is interpolated between its neighbours); the line-word table marks it `~` and prints the estimate.

Your scene links, relative to its folder: `../../_kit/runtime/fonts.css`, `../../_kit/look/look.css`, `../../_kit/components/kit.css`, the runtime scripts, `../../audio/beats.js` and `../../_kit/runtime/beats.js`. Do not edit anything under `_kit/`, the look, the beats or the tools: a change a scene needs goes to the kit by a note, and meanwhile is done in the scene.

## 2. How a scene is built

A scene is a pure function of time: `window.__seek(t)` draws the frame for time `t`, the same whether the renderer jumps to it or plays to it. Author only through `Motion` (`M.enter, M.exit, M.kf, M.show, M.hide, M.cut, M.words, M.count, M.camera, M.snap, M.whip, M.dive, M.drift, M.wrap, M.cascade`). Never `setTimeout`, `Math.random`, `Date`, CSS animation, or `gsap.set` outside the build. `Motion.selfTest` (run as the selftest check) fails a scene that breaks this.

```js
window.SCENE_BEATS = { segment: '<key>',
  beats: [ { id: 'kernel', line: 1 },                 // line = narration line index (0-based)
           { id: 'eleven', line: 1, word: 5 },        // word N of that line: the beat starts at that word
           { id: 'say', lines: [2, 3] } ],            // a beat that holds over several lines
  allow: [ { text: '121', line: 1, source: 'A20', why: 'what it is' } ] };   // values on screen that are not literally narrated
const B = Beats.use(window.SCENE_BEATS, 30);          // reads BEATS_INPUT; a bare second, a missing line or an untimed word throws at load
const M = Motion.film({ fps: 30, duration: B.duration, width: 1920, height: 1080, clock: 'smooth' });
M.enter('#k', { at: B.f('kernel'), frames: 12, ease: 'softLand', from: { y: 40, opacity: 0 } });
M.enter('#n', { at: B.f('eleven', 4), frames: 12, from: { opacity: 0 } });     // 4 frames after the word "eleven" starts
```

### Anchoring: line, word, offset
- **Everything hangs on a beat.** `B.f(id, offsetFrames)` is the frame at which the beat's line (or word) starts, plus an offset **in frames after the line or word, never a bare second or frame number**. `B.t(id)` seconds, `B.end(id)` the end of the line range or word, `B.fEnd(id)` its frame. `B.duration` is the window length.
- **A picture shown as a word is said lands 0 to 12 frames after that word starts** (a landing animation of 8 to 14 frames is normal). Anchor it to the word (`word: n`), not to the start of the line: a line of 30 words lasts 8 to 10 s, and a picture hung on the line start is 6 s early for its own word.
- **Word indices are the script's own words of that line** (0-based, as in `lines[i].words[n].n`). Read them from the line-word table; do not read times off the narration yourself and type them in.
- **Order.** Beats are declared in line order; sub-beats of one line in word order. `lines: [from, to]` lets one beat cover a transition line that explains nothing new.
- **Every narration line has a beat** (a line beat, a word beat on that line, or a range), and **every declared beat is used** (`B.f` or `B.t` called for it): a dead declaration is a failure, because it means a tween is timed by something else.
- **An untimed word** (marked `~` in the table, `start: null`) has no aligned time but has an ESTIMATE, accurate to a few tenths of a second (more for a long run of untimed words). A picture shown as such a word is said hangs on the estimate, explicitly: declare the sub-beat with `est: true` and read it with `B.fEst` / `B.tEst`:
  ```js
  beats: [ { id: 'six', line: 0, word: 3, est: true } ]          // word 3 of line 0 is "fifty-six": no aligned time
  M.enter('#n56', { at: B.fEst('six', 4), frames: 12, from: { opacity: 0 } });     // 4 frames after its ESTIMATED start
  ```
  `B.f` / `B.t` on an `est: true` beat throw, and `B.fEst` on a timed one, so an estimate is never used by accident; `est: true` on a word that HAS a time is refused. beat-check accepts estimated sub-beats and reports their number (`note: N estimated sub-beat(s)`). Do not hang a figure on a neighbouring word with a 14 to 80 frame offset to imitate the estimate (an offset typed from the table is a bare number in disguise); use the estimate, offset only by the 0 to 12 frames of the landing. A picture on an estimate can be a few tenths of a second off its word: look at it on the contact sheet, and write the residual risk in `gate-flags.md`. If the estimate is far off (a very long number said slowly), choose the neighbouring timed word that FOLLOWS it. See failure class 5.

### Markup rules
- Position with absolute px at 1920 x 1080. Give every element `position:absolute` (the `.abs` class of the template does): an element built with an inline style and no class falls into normal flow, lands in the wrong place, and no check notices a box without text.
- Text: the narration's own words and numbers, **28 px or larger** (the look's classes `t-label t-body t-statement t-number`; prefer 40 px and up for anything a viewer must read at a glance, 28 px reads small on a 1080p frame).
- A grid that prints numbers at its edges goes in `<div data-grid>`, an equation in `<span data-eq>` (kept whole: one element), the title of a diagram in `data-header` (section 5, class 9). All three are exempt from the page-chrome lint (the grid also from the number check); the exemption is refused (lint X1) for a lone label or a container too small to be a real grid. `PixelGrid.build` sets `data-grid` unless you pass `numbers: false`: a grid that prints no numbers must not wear it (X1 on a small grid with no text), `Kernel.build` sets it on the weights layer only when weights are printed. A box without text that the layout check should compare: `data-box` (a ROTATED one is measured by its rotated rectangle, not its bounding box). An intended strike-through line over a word: `data-strike` on the line (otherwise layout-check calls it OCCLUDED). Text that must stay below 28 px (a deliberate tiny annotation): `data-decor`; it is listed and judged by the user. `text-check` compares a formula with its allow-list entry after turning the true minus (U+2212) and the hyphen-minus into one sign, on both sides: write either.
- The kit: `Annot.arrow` takes `dir: 'right' | 'left' | 'down' | 'up'` (`'h'` and `'v'` still mean right and down); `M.cascade` throws on a selector that matches nothing (a bare id needs its `#`); `.w`, the printed kernel weights, is styled by `kit.css`.
- **Stacking.** A group with a transform (`scale`, `rotate`, `translate`) or an opacity under 1 is its OWN stacking context: a child's `z-index` only orders it inside the group, so a label inside a transformed group cannot be lifted above a sibling that sits outside it. Put the label outside the group (and move it with its own tween), or give the group the `z-index` the label needs.
- Never type a colour or a font: `var(--ink)`, `var(--accent)`, the look's classes. The accent means one thing (see the look); the look-check fails a colour literal, a `font-family`, a redefined token or a stale `look.css`.

## 3. Commands

All exit non-zero on a fault and say which selector, at what time, and what is wrong. `<key>` is the segment key. Full flags: `tools/scene/README.md`.

```
node tools/scene/new-scene.mjs   <key> --work <work>          # FIRST: the folder with index.html (template) and the record stubs; refuses a folder that holds files; never rm -rf a scene folder
node tools/scene/run-checks.mjs  <key> --work <work>          # all seven checks below; writes <scene>/checks-output.txt
node tools/scene/density-check.mjs <key> --work <work>        # pictures, not text (D55): runs of words, words visible at once, narration printed on screen
node tools/scene/beat-check.mjs   <key> --work <work>         # declared against lines and words, order, coverage, every beat used, shift test
node tools/scene/layout-check.mjs <key> --work <work>         # overlap, off-frame, clipped, text under 28 px, occluded text, at every word onset + 0.5 s
node tools/scene/text-check.mjs   <key> --work <work>         # every number, dimension and formula on screen is narrated or allow-listed
node tools/scene/look-check.mjs   <key> --work <work>         # stylesheet generated from look.json, no own colours or fonts
node tools/scene/lint.mjs <scene> --times 1,5,9               # gate G5, page chrome
node tools/scene/selftest-runtime.mjs <key> --work <work>     # seek-safety: must print SELFTEST PASS
node tools/scene/review-shots.mjs <key> --onsets --work <work>   # stills at the beat onsets + ONE contact sheet <scene dir>/review-contact-sheet.png (40 stills, 6 columns; more stills make -2, -3: look at all)
node tools/ops/stage-ledger.mjs rev-run --ledger <ledger dir> --stage 23b --reason "<what you fix>" -- <a check command>   # a fix loop around a command (see the revisions rule below)
node tools/scene/shot.mjs <key> <t> out.png --work <work>     # one still
node tools/scene/min-text-scan.mjs <key> --work <work>        # smallest effective text size over the whole scene
node tools/scene/scene-status.mjs --work <work>               # FINISHED / REDO / NOT STARTED per segment
```

The look is edited in `look.json`, then `node tools/scene/look-gen.mjs --work <work>`; never in `look.css`.

**The order, once.** (1) `new-scene.mjs` makes the folder; (2) write `storyboard.md` BEFORE you edit `index.html` (stage 23a); (3) edit `index.html` and run the checks (23b); (4) `review-shots.mjs` and look at the sheet (23c). A record file that still holds the line `new-scene stub` is not written: scene-status calls the segment REDO.

**Revisions.** A fix loop is a check that fails, a change, the check run again. Record it live: wrap the re-run of the check with `stage-ledger.mjs rev-run --ledger <dir> --stage <id> --reason "<what you fixed>" -- <command>` (the brief prints the exact command), which opens the revision, runs the command and always closes it; if the fix itself takes a while, `rev-begin` before you edit and `rev-end` after the re-check. A stage that has already ended still accepts a revision (it is recorded against its last attempt and flagged `after-end-revision`). Check-driven fix loops that were never opened are the usual hole in the run report.

The files a finished scene folder holds (scene-status checks them): `index.html`, `storyboard.md` (written first: line, phrase, what changes on screen, element, beat), `checks-output.txt` (written by run-checks), `component-log.md`, `gate-flags.md` (every flag from any gate, real or false alarm, with the reason), `review-notes.md`, `scene-trace.md` (each number and formula on screen with its source line), `metrics.md`, `review-contact-sheet.png`.

Layout-check and text-check sample densely by default (frame 0, each line start + 0.6 s and end - 0.05 s, every timed word onset + 0.5 s, the final hold). `--times a,b` replaces the list for a spot check; a still at any time is `shot.mjs`.

## 4. The quality bar for a YouTube explainer

The videos are the library of a channel, are used in an online class, and sections are played alone. They must be worth watching, not course notes read aloud.

- **Pictures, not text: the hard rules (D55).** A scene where text carries the explanation fails, even when every other check passes: the narration is heard and subtitled, so the screen's job is the picture. `density-check.mjs` (the seventh check) enforces the first two; the rest are judged on your storyboard and contact sheet, and the conductor sends a scene back for them.
  1. **Text is a label, never a sentence:** a name or a value on the thing it names. At most 6 words in one run of text (8 for a `data-header` diagram title), at most 15 words visible at once (warning above 12); values inside `data-grid` / `data-ui` are the picture and do not count.
  2. **Never print the narration:** no run may repeat 5 or more consecutive words of the segment's narration; no question cards, takeaway boxes, written-out definitions or on-screen chapter titles.
  3. **Every narrated idea is an object, a motion or a change of state.** In `storyboard.md`, "what changes on screen" describes something appearing, moving, splitting, filling, breaking, connecting or changing state; "text appears" alone is not a picture, and at most one row in five may be a text-only change, never two in a row.
  4. **Abstract ideas get a concrete picture,** taken first from the source's own metaphors and the running example, then built: a list of conditions becomes separate events with separate effects, a table becomes states that change as the narration walks it, a rule is shown as its case before (maybe) being named in a short label.
- **Show the mechanism, do not caption it.** A left-aligned stack of text is the thing not to build. Show the kernel sliding, the stride jump, the two quantities placed on one ruler, the stack against the single layer, the count tallying: the specific case the narration works through, with its own numbers, performed.
- **Every line of narration that explains something has something on screen that changes at that line,** and shows what is said, as the words are said.
- **Big needs small around it.** A lone object occupying a tenth of the frame in a field of empty paper is a thin opening, not a calm one. Use the frame: the main object large, the supporting marks small around it, rows and labels at reading size.
- **One lit thing per frame; the accent is for one meaning;** at most a quarter of the beats are "the point".
- **Hold, do not creep.** Hold a picture still between beats; no slow drifts, no endless gentle scale (gate G6 fails them). A landing decelerates (`softLand`), an exit accelerates, nothing fades between scenes, no bounce.
- **The first element is on screen as the segment starts**: the first visible element is present at frame 0 as static markup (no tween on it), or fades up within 3 frames (`M.enter` at frame 0, `frames: 3`); never an enter at the start of line 0, which is 0.6 s (18 frames) in. The final frame is stable and finished. The scene stands alone: it must not depend on a neighbouring segment or on a frame another segment draws.
- No page chrome, no deck layout (a left-aligned headline block with a sub-line), no card with a status dot, no numbers or formulas the narration does not support. A number is a digit string with `×` for dimensions (`11 × 11`).
- Log every gate flag you see as a real fault or a false alarm, with the reason. Do not silence a flag by deleting the check.

Review at the end: look at the contact sheet **at reading size**, next to the narration line each still belongs to. A gate PASS is not the verdict. If you cannot see images, stop and say so.

## 5. Failure classes (found in earlier runs; learn the class, not a template)

1. **Occlusion: something painted later covers text that was painted earlier.** Static markup paints below anything built by script afterwards (a panel, an image, a sheet appended to `#main`), so a label under a script-built panel disappears, and no overlap test sees it (the boxes do not overlap, one lies under the other). Layout-check fails it as OCCLUDED (the topmost element at the text's centre and four inner points is not the text) and warns VEILED under a translucent cover. Cure: give the label a `z-index` above the panel, or build the panel before the label. Components that make labels (the chip) already set one.
2. **A script-built panel painting over static text in the same scene.** The same cause seen from the author's side: a scene that mixes hand-written markup with elements the script creates must decide the stacking order on purpose. Check every static label that sits on a created thing, at the beats where it is shown, not only at the start.
3. **An empty opening.** The first line of narration is the hook; a frame with nothing to look at while it speaks wastes it. The rule, one wording everywhere (this guide, the template, layout-check, gate G2): **the first visible element is present at frame 0 as static markup, or fades up within 3 frames.** The runtime sets a tween's first value at frame 0 and the first line starts at 0.6 s (18 frames) because of the lead silence, so an element that enters "at the start of line 0" is blank for 18 frames. Layout-check warns EMPTY when nothing is on screen at 0.1 s (frame 3) or inside line 0; gates.py G2 fails a flat run of more than 3 frames at frame 0 (a blank of up to 3 frames, a fade-up, passes). The beat for line 0 starts the SECOND element, not the first; a beat-less frame 0 is made of static markup.
4. **Text under 28 px, including effective size.** A 40 px label inside a group scaled to 0.6 is 24 px to the viewer; layout-check and min-text-scan multiply the computed size by every transform above the text. Labels at 28 px read as small on a 1080p frame even when they pass: raise them to 40 px and re-lay the picture. A deliberate tiny annotation is `data-decor`, and is the user's call.
5. **A label hanging on an untimed word.** Some words have no aligned time (a hyphenated "top-five", an acronym, a spoken number): the estimate (`B.fEst`, section 2) is good to a few tenths of a second, and a neighbouring timed word with an offset can put the picture up to half a second **before** the word it shows, or tens of frames after it, which a viewer feels as a picture that spoils (or trails) the sentence. The tools cannot see which is right (a time exists in both cases). Use the estimate with a short landing offset; where the estimate is doubtful choose the neighbouring word that FOLLOWS the untimed one; and write the residual risk in `gate-flags.md`.
6. **A dead beat.** A beat declared but never used (beat-check B6) means the tween it belongs to hangs on something else, usually a bare number or an earlier beat. Delete it or hang the tween on it; do not keep a declaration for coverage.
7. **An element timed by a bare number.** `at: 150` or an offset typed from a time read off the transcript: the shift test (B7) moves every beat by 2 s and fails elements that did not move with it. The same holds for a tween whose `at` is another tween's end plus a typed number: compute it from the beat.
8. **Static elements with no `position:absolute`.** They flow into the layout, often over the title. No gate sees a box without text unless it has `data-box`; the contact sheet does.
9. **Page-chrome patterns the lint exists for.** A small label in a corner zone (C1), a small line directly above a big one (C7: a tag above a number, a label above a term), a left-anchored single-line headline held for the scene (D1: centre it over what it names, or make it the node of an arrow). They are real in the lint's terms even when a viewer would not call them chrome; fix them by moving the label beside or below, not by weakening the lint. The rules that bite a DIAGRAM'S OWN HEADER, and what to do:
   - **C3 (chapter counter)** fires on `Step 2`, `Step 3: ...`, `Part 1`, a numbered header, and on `56-layer`-style words (a number, a hyphen, a word of 3+ letters) when the text sits in the top or bottom band (y under 12 % or over 88 % of the frame) or a corner. In the middle of a diagram the same strings are content.
   - **C1 / C6 (corner, edge and bottom bands)**: small text (40 px is small to the lint: 4 % of the frame height) whose centre is in a corner zone (x under 20 % or over 80 %, with y under 14 % or over 86 %) or in the strips at the frame edge (the bottom 7 %, top 7 %, sides 5 %), a full-width bar or hairline in the top or bottom band, or a left and a right small label on one line there. Card text in the bottom-left corner counts.
   - **D1 (left-anchored statement beside a chart)**: a headline of 5 % of the frame height or more, left of x = 20 %, held for the scene, with media, a sub-line, a kicker or a second line near it.
   The exemption for a title that is meant to be there: put `data-header` on the title element (2 to 12 words, at most 60 characters). It lifts C1, C3, C5, the C6 row and C7 and D1 for that text, and is printed in the lint's notes; a single word, a long sentence or a corner number wearing it is refused with X1, and tracked caps (C2) and production metadata (C4) stay failures. Anything else (a bar, a hairline) is moved, not exempted.
10. **A grid marked `data-grid` that prints no numbers.** The exemption is for real grids with edge numbers; the lint refuses it (X1) on a small container. Build such a grid with `PixelGrid.build(..., { numbers: false })` (no attribute), or remove the attribute.
11. **Content the checks cannot see.** Text drawn into a canvas or an image, CSS `::before` content, values between sample times (a counter's steps), boxes without text and without `data-box`, and the order of an `a × b` pair's digits against the picture. These are judged by eye on the contact sheet.
12. **Built over, then hidden: empty wrappers and strikes.** An empty or transparent `<svg>` chart wrapper, a stroke-only line and anything at opacity 0 do not hide text and layout-check does not call them OCCLUDED; a filled shape, an image or a coloured box does, even before its act begins if it is visible. An intended line through a word is `data-strike`. A script-built `<svg>` or clip painted over earlier static text is class 2.
13. **Leftovers after content leaves.** A sheet that keeps its full height after its rows have gone, a unit hung below its number's baseline after a resize: found only by looking. Re-check the last frame of every act.

## 6. Limits you inherit

Layout-check reads each sample twice (the sample and 0.1 s later; 0.1 s earlier at the end) and keeps a finding only where the elements it names have not moved (3 px, size, opacity): a label sliding or scaling in is not flagged mid-entrance, its settled state is checked at the later samples; an element that never stops moving (a hop path, a continuous drift) is therefore not checked while it moves. A rotated `data-box` is measured by its rotated rectangle; a `clip-path` is not modelled.

Numbers are matched per segment as a set (the right number in the wrong place passes; `a × b` pairs are order-checked); "one" and ordinals count as numbers; fractions ("two thirds"), "twice", "half" and years said in pairs are not parsed; a formula's structure is not verified, only its allow-list entry and that its numbers are narrated or allowed. The shift test finds elements timed by a bare number only where they differ at its sample times. Gate G6 sees drift only as a changing 96 x 54 luma copy. Full lists: the header of `tools/scene/text-check.mjs` and of `tools/scene/layout-check.mjs`.

## 7. After the render

The render stage runs `python3 tools/scene/gates.py <render.mp4> --work <work> --key <key>` (G0 length, G2 no empty frame, G3 end hold, G6 holds not creep) and `min-text-scan`. G3 measures the end hold by a pixel test (slow staged reveals do not count as a hold). G6 can flag staged reveals as creep: look at the flagged ranges, and accept the ones that are staged reveals with `--allow-creep START-END` (the rule for "staged", and the list of accepted runs to keep in `W/render/gate-flags.md`: `render-guide.md`); the accepted ranges are recorded in `gates.json`. Log each gate flag in the scene's `gate-flags.md` as real or false, with the reason.
