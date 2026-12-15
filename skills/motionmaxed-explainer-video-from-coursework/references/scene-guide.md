# Scene guide: building the scene of one narration segment

One scene per narration segment: a free-HTML page that is a pure function of time and shows the mechanism the narration explains, in step with the words. This guide is the contract between the scene author and the checks. If a tool and this guide disagree, report it; do not work around it.

## 1. Where things are

A run's work folder `<work>` (the tools take `--work <work>`, default the current folder):

| What | Path |
|---|---|
| your scene | `<work>/scenes/<key>/index.html` (make it with `node tools/scene/new-scene.mjs <key> --work <work>`) |
| beat times | `<work>/audio/beats-input.json`; browser twin `<work>/audio/beats.js` (`window.BEATS_INPUT`); human table `<work>/audio/line-word-table.md` |
| the text you may show | the segment's narration (`<work>/audio/script.json`, key `<key>`), `<work>/script/trace-table.md`, `<work>/script/numbers.json` |
| the look | `<work>/look/look.json` (tokens, roles, rules, props), `look.css` generated from it; copy used by scenes: `<work>/_kit/look/look.css` |
| the kit | `<work>/_kit/runtime/` (Motion runtime, Beats, fonts, GSAP), `<work>/_kit/components/` (components, `kit.css`, the template) |
| the runtime API | `<work>/_kit/runtime/README.md`; craft text `<work>/_kit/runtime/taste-rules.md` and `references/` |

`beats-input.json` holds, per segment: `windowDur`, and `lines[i] = { text, start, end, words: [{ n, w, start, end }] }` in **scene time** (the lead silence is already in `start`; segment time zero is the window start). A word the aligner could not time has `start: null`; the line-word table marks it `~`.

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
- **An untimed word** (marked `~`, or `start: null`) cannot be a beat. Hang the picture on a neighbouring timed word with an offset, and decide by ear whether it lands after its own word; if a neighbour is the only choice and it leaves the picture early, say so in `gate-flags.md`. See failure class 5.

### Markup rules
- Position with absolute px at 1920 x 1080. Give every element `position:absolute` (the `.abs` class of the template does): an element built with an inline style and no class falls into normal flow, lands in the wrong place, and no check notices a box without text.
- Text: the narration's own words and numbers, **28 px or larger** (the look's classes `t-label t-body t-statement t-number`; prefer 40 px and up for anything a viewer must read at a glance, 28 px reads small on a 1080p frame).
- A grid that prints numbers at its edges goes in `<div data-grid>`, an equation in `<span data-eq>` (kept whole: one element). Both are exempt from the page-chrome lint and (the grid) from the number check; the exemption is refused for a lone label or a container too small to be a real grid. A box without text that the layout check should compare: `data-box`. Text that must stay below 28 px (a deliberate tiny annotation): `data-decor`; it is listed and judged by the user.
- Never type a colour or a font: `var(--ink)`, `var(--accent)`, the look's classes. The accent means one thing (see the look); the look-check fails a colour literal, a `font-family`, a redefined token or a stale `look.css`.

## 3. Commands

All exit non-zero on a fault and say which selector, at what time, and what is wrong. `<key>` is the segment key. Full flags: `tools/scene/README.md`.

```
node tools/scene/new-scene.mjs   <key> --work <work>          # the scene from the template
node tools/scene/run-checks.mjs  <key> --work <work>          # all six checks below; writes <scene>/checks-output.txt
node tools/scene/beat-check.mjs   <key> --work <work>         # declared against lines and words, order, coverage, every beat used, shift test
node tools/scene/layout-check.mjs <key> --work <work>         # overlap, off-frame, clipped, text under 28 px, occluded text, at every word onset + 0.5 s
node tools/scene/text-check.mjs   <key> --work <work>         # every number, dimension and formula on screen is narrated or allow-listed
node tools/scene/look-check.mjs   <key> --work <work>         # stylesheet generated from look.json, no own colours or fonts
node tools/scene/lint.mjs <scene> --times 1,5,9               # gate G5, page chrome
node tools/scene/selftest-runtime.mjs <key> --work <work>     # seek-safety: must print SELFTEST PASS
node tools/scene/review-shots.mjs <key> --onsets --work <work> --sheet <scene dir>/review-contact-sheet.png   # stills at the beat onsets + one contact sheet
node tools/scene/shot.mjs <key> <t> out.png --work <work>     # one still
node tools/scene/min-text-scan.mjs <key> --work <work>        # smallest effective text size over the whole scene
node tools/scene/scene-status.mjs --work <work>               # FINISHED / REDO / NOT STARTED per segment
```

The look is edited in `look.json`, then `node tools/scene/look-gen.mjs --work <work>`; never in `look.css`.

The files a finished scene folder holds (scene-status checks them): `index.html`, `storyboard.md` (written first: line, phrase, what changes on screen, element, beat), `checks-output.txt` (written by run-checks), `component-log.md`, `gate-flags.md` (every flag from any gate, real or false alarm, with the reason), `review-notes.md`, `scene-trace.md` (each number and formula on screen with its source line), `metrics.md`, `review-contact-sheet.png`.

Layout-check and text-check sample densely by default (frame 0, each line start + 0.6 s and end - 0.05 s, every timed word onset + 0.5 s, the final hold). `--times a,b` replaces the list for a spot check; a still at any time is `shot.mjs`.

## 4. The quality bar for a YouTube explainer

The videos are the library of a channel, are used in an online class, and sections are played alone. They must be worth watching, not course notes read aloud.

- **Show the mechanism, do not caption it.** A left-aligned stack of text is the thing not to build. Show the kernel sliding, the stride jump, the two quantities placed on one ruler, the stack against the single layer, the count tallying: the specific case the narration works through, with its own numbers, performed.
- **Every line of narration that explains something has something on screen that changes at that line,** and shows what is said, as the words are said.
- **Big needs small around it.** A lone object occupying a tenth of the frame in a field of empty paper is a thin opening, not a calm one. Use the frame: the main object large, the supporting marks small around it, rows and labels at reading size.
- **One lit thing per frame; the accent is for one meaning;** at most a quarter of the beats are "the point".
- **Hold, do not creep.** Hold a picture still between beats; no slow drifts, no endless gentle scale (gate G6 fails them). A landing decelerates (`softLand`), an exit accelerates, nothing fades between scenes, no bounce.
- **The first element is on screen as the segment starts** (the first narrated line already has a picture), and the final frame is stable and finished. The scene stands alone: it must not depend on a neighbouring segment or on a frame another segment draws.
- No page chrome, no deck layout (a left-aligned headline block with a sub-line), no card with a status dot, no numbers or formulas the narration does not support. A number is a digit string with `×` for dimensions (`11 × 11`).
- Log every gate flag you see as a real fault or a false alarm, with the reason. Do not silence a flag by deleting the check.

Review at the end: look at the contact sheet **at reading size**, next to the narration line each still belongs to. A gate PASS is not the verdict. If you cannot see images, stop and say so.

## 5. Failure classes (found in earlier runs; learn the class, not a template)

1. **Occlusion: something painted later covers text that was painted earlier.** Static markup paints below anything built by script afterwards (a panel, an image, a sheet appended to `#main`), so a label under a script-built panel disappears, and no overlap test sees it (the boxes do not overlap, one lies under the other). Layout-check fails it as OCCLUDED (the topmost element at the text's centre and four inner points is not the text) and warns VEILED under a translucent cover. Cure: give the label a `z-index` above the panel, or build the panel before the label. Components that make labels (the chip) already set one.
2. **A script-built panel painting over static text in the same scene.** The same cause seen from the author's side: a scene that mixes hand-written markup with elements the script creates must decide the stacking order on purpose. Check every static label that sits on a created thing, at the beats where it is shown, not only at the start.
3. **An empty opening.** The first line of narration is the hook; a frame with nothing to look at while it speaks wastes it. Enter something that shows the first claim from frame 0 (the runtime sets a tween's first value at frame 0, so an element entering "at the line start" is blank for the lead silence). Layout-check warns EMPTY when no text, box or painted element is visible inside line 0. A one-frame blank is tolerated by gate G2; more than 3 frames at frame 0 fails it.
4. **Text under 28 px, including effective size.** A 40 px label inside a group scaled to 0.6 is 24 px to the viewer; layout-check and min-text-scan multiply the computed size by every transform above the text. Labels at 28 px read as small on a 1080p frame even when they pass: raise them to 40 px and re-lay the picture. A deliberate tiny annotation is `data-decor`, and is the user's call.
5. **A label hanging on an untimed word.** Some words have no time (a hyphenated "top-five", an acronym, a number said as digits): a beat cannot name them, and the neighbouring timed word with an offset can put the picture up to half a second **before** the word it shows, which a viewer feels as a picture that spoils the sentence. The tools cannot see this (the time exists, it is just the wrong word's). Choose the neighbouring word that follows the untimed one when there is one, keep the landing offset short, and write the residual risk in `gate-flags.md`.
6. **A dead beat.** A beat declared but never used (beat-check B6) means the tween it belongs to hangs on something else, usually a bare number or an earlier beat. Delete it or hang the tween on it; do not keep a declaration for coverage.
7. **An element timed by a bare number.** `at: 150` or an offset typed from a time read off the transcript: the shift test (B7) moves every beat by 2 s and fails elements that did not move with it. The same holds for a tween whose `at` is another tween's end plus a typed number: compute it from the beat.
8. **Static elements with no `position:absolute`.** They flow into the layout, often over the title. No gate sees a box without text unless it has `data-box`; the contact sheet does.
9. **Page-chrome patterns the lint exists for.** A small label in a corner zone (C1), a small line directly above a big one (C7: a tag above a number, a label above a term), a left-anchored single-line headline held for the scene (D1: centre it over what it names, or make it the node of an arrow). They are real in the lint's terms even when a viewer would not call them chrome; fix them by moving the label beside or below, not by weakening the lint.
10. **A grid marked `data-grid` that prints no numbers.** The exemption is for real grids with edge numbers; the lint refuses it (X1) on a small container. Remove the attribute when nothing printed needs the exemption.
11. **Content the checks cannot see.** Text drawn into a canvas or an image, CSS `::before` content, values between sample times (a counter's steps), boxes without text and without `data-box`, and the order of an `a × b` pair's digits against the picture. These are judged by eye on the contact sheet.
12. **Leftovers after content leaves.** A sheet that keeps its full height after its rows have gone, a unit hung below its number's baseline after a resize: found only by looking. Re-check the last frame of every act.

## 6. Limits you inherit

Numbers are matched per segment as a set (the right number in the wrong place passes; `a × b` pairs are order-checked); "one" and ordinals count as numbers; fractions ("two thirds"), "twice", "half" and years said in pairs are not parsed; a formula's structure is not verified, only its allow-list entry and that its numbers are narrated or allowed. The shift test finds elements timed by a bare number only where they differ at its sample times. Gate G6 sees drift only as a changing 96 x 54 luma copy. Full lists: the header of `tools/scene/text-check.mjs` and of `tools/scene/layout-check.mjs`.

## 7. After the render

The render stage runs `python3 tools/scene/gates.py <render.mp4> --work <work> --key <key>` (G0 length, G2 no empty frame, G3 end hold, G6 holds not creep) and `min-text-scan`. G3 measures the end hold by a pixel test (slow staged reveals do not count as a hold). G6 can flag staged reveals as creep: look at the flagged ranges, and accept the ones that are staged reveals with `--allow-creep START-END`; the accepted ranges are recorded in `gates.json`. Log each gate flag in the scene's `gate-flags.md` as real or false, with the reason.
