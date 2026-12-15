# Stage 7b pipeline fixes (group D3) - PROTOTYPE - throwaway (spike/tracer-1)

Both changes marked "added in stage 7b" in the source. Held-out text untouched.

## (a) OCCLUSION test in layout-check
- `checks/page-lib.mjs` COLLECT: `occlusion(p, rs)` per text run (largest client rect; centre + 4 inner points at 25 %/75 %). `document.elementFromPoint` must be the text element or a descendant; otherwise `document.elementsFromPoint` is walked top-down to the text element: the first element above it that is not an ancestor and that paints (img/canvas/video/svg, background image, or background colour with alpha x opacity) is the occluder. Alpha >= 0.9 = OCCLUDED (FAIL); 0.05 to 0.9 = VEILED (WARN, a translucent window over text); borders and bare text never count (text over text is OVERLAP); `pointer-events:none` text is skipped.
- `checks/layout-check.mjs`: reports OCCLUDED / VEILED.
- Seeded fault: fixtures `layout-occluded` (label as static markup, "image" built later in script, appended after it: the segment-1 draft-1 defect) FAILS; `layout-occluded-fixed` (z-index:5 on the label) PASSES. Both in `checks/run-check-tests.sh` (now 69 expectations, 0 not met; was 58).
- Draft-1 reconstruction (segment-1 final scene with its two `z-index:5` removed, `work/scenes/_scratch/draft1-nozindex.html`): default 12 sample times flag chip-a and chip-b (t=29.15 s); a dense 80-sample sweep flags all three (chip-w at 18.3 s, chip-a and chip-b at 28.3 to 29.8 s) = exactly the three labels the author found by eye.
- Final segment-1 scene (`work/scenes/m08s3-01/index.html`): 12 default samples PASS, 80-sample sweep (0.3 s + 0.5 s steps) PASS: no real finding, no false alarm.
- While writing the fixture the first placement of the photo overlapped a real text of the fixture ("weights: learned numbers"): the check flagged it (a true positive on my own fixture).

## (b) Word times and sub-beats
- `make_beats_input.py` (own copy, rerun for `work/audio/`): each line gets `words: [{ n, w, start, end }]`, one entry per SCRIPT word of the line, `n` 0-based inside the line, scene time (aligned time + lead). Script words the aligner did not match carry start/end null (5 of 99+99+88: seg1 line1 n7, seg1 line4 n1 n2, seg2 line3 n19, seg3 line0 n22). Regeneration verified: every old field of every line identical to the previous beats-input.json.
- `checks/scene-kit/beats.js`: a beat may be `{ id, line: i, word: n }` (word n of line i). `B.f(id, +frames)`, `B.t`, `B.end`, `B.fEnd` then use that word's start/end. `Beats.use` throws on a word outside the line, an untimed word, or `word:` with `lines:[..]`.
- `checks/page-lib.mjs` `shiftBeats` shifts word times too (the shift test stays valid).
- `checks/beat-check.mjs`: B8 = word index outside 0..n-1 of its line, untimed word, or not on one line; B9 = sub-beats of one line declared out of word order.
- Seeded faults (`fixtures/beat-word-*`): out-of-range (word 40 of a 20-word line), negative, untimed word, reverse order all FAIL; `beat-word-ok` PASSES (shift test too).
