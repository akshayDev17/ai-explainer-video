# tools/scene: the scene side of the pipeline

Every tool here takes `--work <dir>` (the run's work folder; default: the current folder), finds the skill from its own file location, and reads its inputs from the work folder's standard places. Run them with `node` (the render gates with `python3`). Chrome is needed by everything that opens a scene; ffmpeg by the contact sheet and the render gates.

## The work folder these tools expect

```
<work>/_kit/{runtime,components,look}/   a copy of the skill's runtime and components, and the series look (made by init-work)
<work>/audio/    beats-input.json (lines and words with times), beats.js (window.BEATS_INPUT), script.json, narration/, line-word-table.md
<work>/script/   narration.txt, trace-table.md, numbers.json
<work>/look/     look.json (the look), look.css (generated)
<work>/scenes/<key>/index.html   one folder per narration segment (the key is the segment key of beats-input.json)
```

A scene at `<work>/scenes/<key>/index.html` links `../../_kit/runtime/...`, `../../_kit/look/look.css`, `../../_kit/components/...`, `../../audio/beats.js`. Defaults of every check resolve inside `<work>`: `audio/beats-input.json`, `script/trace-table.md`, `script/numbers.json`, `look/look.json`; each is overridable by the flag named below.

A `<scene>` argument is the path of an `index.html`, a folder holding one, or a segment key (then `<work>/scenes/<key>/index.html`).

## Making and checking a scene

| Tool | What it does | Flags | Exit |
|---|---|---|---|
| `new-scene.mjs <key>` | run it FIRST: creates `<work>/scenes/<key>/index.html` from `components/scene.template.html` (the page `<title>` is the key) and a stub of `storyboard.md` (with its table header), `component-log.md`, `gate-flags.md`, `review-notes.md`, `metrics.md`, `scene-trace.md`, each starting with a `new-scene stub` line that scene-status treats as not written; the key must be a segment of beats-input.json. REFUSES a scene folder that already holds files (never `rm -rf` a scene folder: a restart would wipe the storyboard); `--force` replaces `index.html` (old kept as `index.html.bak`) and adds only the missing records | `--work`, `--force` | 0 created, 1 refused, 2 usage |
| `run-checks.mjs <key>` | the seven pre-render checks below, one command; prints each under `## <name>`, writes `<scene>/checks-output.txt` | `--work`, `--parallel`, `--lint-times 1,5,9`, `--no-write`, `--json` | 0 all seven pass, 1 any fails |
| `beat-check.mjs <scene>` | declarations (B2 bare second, malformed or missing line; B3 line order; B4 every line has a beat), B6 every declared beat is used, B8/B9 word sub-beats (index inside its line, timed or declared `est: true` on an untimed word, in word order; estimated sub-beats are accepted and reported as a count), B7 the shift test (every line and word time moved +2 s; an element timed by a bare number looks different) | `--work`, `--beats-input`, `--allow-uncovered`, `--shift 2`, `--no-shift`, `--json` | 0 / 1 |
| `layout-check.mjs <scene>` | OVERLAP, OFFFRAME, CLIPPED, TOOSMALL (effective size, transforms included), OCCLUDED (painted over by a later element that PAINTS: an empty svg wrapper, a stroke-only line, an element at opacity 0 and `data-strike` / `data-decor` do not count; FAIL), VEILED / EDGE (warnings), EMPTY (warning: nothing on screen at 0.1 s or in line 0: the frame 0 rule). A rotated `data-box` is measured by its rotated rectangle; a finding counts only when the elements it names are HELD (unmoved 0.1 s later), so a label mid-entrance is not flagged. Default times: frame 0, each line start + 0.6 s and end - 0.05 s, **every timed or estimated word onset + 0.5 s**, and the final hold | `--work`, `--beats-input`, `--min-px 28`, `--times a,b`, `--sparse`, `--segment`, `--json` | 0 / 1, 2 page failed |
| `text-check.mjs <scene>` | every number, `a × b` dimension and formula on screen is narrated (spoken forms turned into digits: `one hundred ten`, `a hundred and ten`, `a thousand`) or in `SCENE_BEATS.allow` with a source (trace-table id or numbers.json key); rules N1 to N5; formulas are compared with U+2212 and the hyphen-minus as one sign on both sides. Same dense default times | `--work`, `--beats-input`, `--trace-table`, `--numbers`, `--times`, `--sparse`, `--json` | 0 / 1 |
| `look-check.mjs [<scene>...]` | L1 scene links a look.css, L2 it is exactly what look-gen builds from the current look.json (STALE otherwise, with the changed tokens), L3 tokens resolve to the look's values in the page, L4 no colour literal or font-family in the scene, L5 contrast of the look. No scene given: every scene in `<work>/scenes` | `--work`, `--look`, `--json` | 0 / 1 |
| `lint.mjs <scene>` | gate G5, page chrome (corner labels, kicker above headline, counters, deck layout, progress bars, vibe-coded UI, X1 refused exemption); retuned so pixel grids and equations marked `data-grid` / `data-eq`, and a diagram's title marked `data-header` (2 to 12 words; lifts C1, C3, C5, the C6 row, C7 and D1 only), are not flagged | `--times a,b`, `--samples N`, `--json`, `--duration` | 0 pass, 1 hard fail |
| `density-check.mjs <scene>` | pictures, not text (D55): at the dense default times, groups the visible text into runs (word-by-word spans on one line and tightly stacked lines are one run; text in `data-grid` / `data-ui` is exempt) and fails D1 a run of more than 6 words (8 for a `data-header` title), D2 more than 15 words visible at once, D3 a run that prints 5 or more consecutive words of the segment's narration; D4 warns above 12 visible words. A word has two or more letters and is not a hex value. Thresholds are constants, not flags | `--work`, `--beats-input`, `--times`, `--json` | 0 / 1 |
| `selftest-runtime.mjs [<scene>]` | seek-safety: plays the frames in order, then jumps to random frames; every frame must look the same either way. No scene: the runtime's own regression page | `--work` | 0 PASS, 1 FAIL |
| `scene-status.mjs` | for each segment of beats-input.json: FINISHED / REDO / NOT STARTED, re-running the seven checks (never trusts a saved PASS); required files: index.html, storyboard.md, checks-output.txt, component-log.md, gate-flags.md, review-notes.md, scene-trace.md, metrics.md, review-contact-sheet.png | `--work`, `--no-rerun`, `--json` | 0 clean prefix, 1 REDO or a hole |

## Looking at a scene

| Tool | What it does | Flags |
|---|---|---|
| `shot.mjs <scene> <t> <out.png>` | one still at time t, with BEATS_INPUT injected | `--work`, `--beats-input` |
| `review-shots.mjs <scene>` | stills at several times: `--times 1.2,6,12`, or `--onsets` (every declared beat's line or word start (an `est: true` beat: its estimate) + 0.5 s, and the final hold); and ONE contact sheet `<scene folder>/review-contact-sheet.png` (the file scene-status requires) of up to 40 stills in 6 columns; only a longer scene gets `review-contact-sheet-2.png`, `-3.png` | `--work`, `--beats-input`, `--out` (default `<scene>/review`), `--sheet <path>`, `--no-sheet`, `--cols 6`, `--per-sheet 40` |
| `make-sheet.mjs <out.png> <file\|folder\|pattern>...` | a contact sheet of stills with ffmpeg, no timecodes. Files are taken literally (no shell: brackets, spaces, quotes are fine); a folder means its pngs; `*` expands in the last path segment only; a pattern matching nothing is an error; more than `--per-sheet` stills make `<out>-1.png`, `<out>-2.png`... (with `--keep-name` the first sheet keeps `<out>` and the overflow is `-2`, `-3`) | `--cols 4`, `--per-sheet 12`, `--keep-name` |
| `review-sheets.mjs` | the sheets of the FINISHED film (stage 24c), from the assembled mp4: `contact-<key>.png` per scene at every beat onset (line starts, declared word beats, +0.15 s, and the last frame) and `seam-sheet.png` (last frame of segment N beside the first of N+1), into `<work>/final/review/` with a `.times.txt` per sheet and the stills. Frames are picked by frame index in sequential decodes of 40 frames (cumulative-rounded windows of beats-input.json), never by `-ss` seeks, which gave wrong frames at concat joins. Needs ffmpeg, no Chrome | `--work`, `--video` (default `final/<name>.mp4`), `--fps 30`, `--cols 3`, `--all-words`, `--out` |
| `min-text-scan.mjs <scene>` | the smallest effective font size over the whole scene, every `--step` s (default 0.5); lists every text under the floor; `data-decor` text is listed apart | `--work`, `--beats-input`, `--step`, `--min-px 28`, `--json` |

A vision model must look at the sheet next to the narration lines; if the model cannot see images, stop and say so.

## The look

| Tool | What it does | Flags |
|---|---|---|
| `look-gen.mjs` | builds `look.css` from `look.json` (the only way it is made); validates the look first (required tokens, `#rrggbb` colours, type scale, 28 px floor) and writes nothing when it is invalid; writes beside look.json and, when `<work>/_kit/` exists, into `<work>/_kit/look/` | `--work`, `--look`, `--out` |

## Render-stage gates (a rendered file)

`gates.py <film.mp4>` computes the gates a finished render can be measured on, writes a contact sheet and `gates.json`, and prints GATES and MOTION blocks.

```
python3 gates.py <render.mp4> --work <W> --key <segment> [--out DIR] [--strict]
```

- **G0** the file decodes, is not blank, moves (at least 1 % of frames change), its length matches `--expect S` (or `--key`: the segment's window length from beats-input.json, tolerance 0.15 s).
- **G2** no empty frame: a flat-field run is a FAIL when it is longer than 3 frames at frame 0 (`--flat-max-start`) or longer than 5 frames anywhere else (`--flat-max-mid`). A 4 to 5 frame fade through paper between acts is listed as ignored.
- **G3** end hold at most 2.4 s (`--hold-warn`). The hold is measured by a pixel test (the time the picture is identical to the final frame); `--no-static-tail` returns to the mean-frame-change measure.
- **G6** holds, not creep: a run of at least 0.8 s (`--creep-min`) where the picture changes a little on every frame is a FAIL. Each run is annotated as "looks staged" (bursts separated by true holds) or "looks like a steady drift".
- G1 (proof readable) and G4 (one hero per frame) are judged by eye on `sheet.jpg`; G5 is `lint.mjs`.

Known false alarms, recorded:
- **G3 (old measure) counts slow staged reveals as an end hold.** A tail in which a small element lands every second moves less than 0.35/255 per frame on the 96 x 54 analysis frame, so the mean-change measure reported it as a hold of 3 to 7 s on scenes whose pixels last changed 0.1 to 0.4 s before the end. The pixel test fixes it and is the default.
- **G6 flags staged reveals as creep.** Many small landings 4 to 8 frames apart smooth into one run of "moves a little every frame". The rule is unchanged; the author looks at the flagged range, and if it is staged reveals accepts it with `--allow-creep 3.6-4.4,15.7-17.3`; the accepted ranges are printed and written to `gates.json`. A creep that is not listed still fails.
- **G2 fade through paper.** A 4 or 5 frame run of bare paper between two acts is a fade, not an empty frame (see G2 above).

## Tests

`node --test tests/scene/*.test.mjs` from the skill root (about one minute). Offline; fixtures are generated into the system temp folder. Tests that need Chrome skip with a message when Chrome is missing (`CHROME_PATH` can point at it); tests that need ffmpeg skip when it is missing. Each check passes a clean fixture and fails a seeded fault; the render gates run on small clips made with ffmpeg.

## Shared code

`page-lib.mjs` (open a scene in headless Chrome, inject BEATS_INPUT, seek, read text and boxes, sample times), `check-list.mjs` (the seven checks as commands), `look-lib.mjs` (look validation and CSS), `spoken.mjs` (spoken numbers to digits), `_cdp.mjs` (a zero-dependency Chrome DevTools helper).
