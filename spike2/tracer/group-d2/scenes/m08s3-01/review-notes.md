# Review notes, segment m08s3-01 (PROTOTYPE - throwaway, spike/tracer-1)

Reviewer: the building agent (Claude, claude-code harness, model claude-sonnet-5-5), on stills taken with `window.__seek(t)` (same call the renderer will make), viewed with the image reader. The model CAN see images (D25 / Q36 satisfied; no alert needed). No video was rendered in this group, so nothing below is about playback smoothness; the user has not seen it yet.

Files: required contact sheet `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scenes/m08s3-01/review-contact-sheet.png` (13 frames: every line onset, onset + 0.5 s, the final hold; frames in `review/*.png`, specs in `review/specs.txt`). Detail sheet with 38 frames at the sub-beats: `review-detail-r2.png` (frames in `review/detail/`). The earlier detail sheets `review-detail-r0.png` (before revision 1) and `review-detail-r1.png` (after it) are kept as evidence of what changed. Script: `review-shots.mjs`, `make-sheet.sh`.

## Revision 0, the first look (draft 1, 30 stills)
Saw: the whole sequence works as storyboarded (image, kernel hop, ghost, weights, outputs filling, ruler, question, reach outlines, two bars). Faults a careful viewer would object to:
1. Three labels (`weights`, `one position`, `the next`) were not on screen at all: painted under the image (script-built elements sit later in the DOM than my static markup). All four automated checks had passed.
2. The 121 weights formed visible rows of zeros (a product of two sines, repetitive) and the pixel image was washed out (grey levels used px-0, px-1, px-2 only).
3. Lint D1: "ZFNet and VGG" left-anchored and held 5 s.
4. Weights in the kernel: minus signs touching the neighbour and the frame.
Changed (revision 1, ledger reason: "first look at stills: weights pattern regular, image washed out, headline held left-aligned"): z-index on chips and leader; weights from a sum of two waves; image shades [px-0, px-2, px-3] for levels 0, 1, 2 (the maths keeps the level); headline centred; intro objects enlarged (kernel 440 px = 11 cells, slabs 440 x 300) and intro labels at the statement size; `letter-spacing: -0.05em` on weights.

## Revision 1 look (30 stills, `review-detail-r1.png`)
Saw: chips now visible and correctly placed (checked at 18.4 s and 28.9 s full-size); weights irregular; image has contrast. Faults: (a) right column of the last line crowded and the bottom third empty; (b) chip "the next" sat over the middle of the kernel, not near its edge.
Changed (revision 2, ledger reason: "second look: line-5 right column crowded ... chip 'the next' ..."): right column re-spaced from 280 to 760 px; chip-b moved to x = 652.

## Revision 2 look (the contact sheet at the line onsets, then the detail sheet)
Saw on the onset sheet: frame at 7.10 s (line 1 onset) was empty paper (the image started entering AT the line start, so the exact onset frame had nothing yet), and the intro at 0.70 s likewise; line 2's first second showed only a cut back (the weights started at +1.0 s while the words "small grid" are at +0.8 s).
Changed (same revision): intro objects start entering 18 frames before line 0, the image 8 frames before line 1 (in the silence between lines, so each picture has landed when its line starts); the weight rows start at +24 frames instead of +30. Re-run: all four checks, lint, selftest PASS; stills re-taken; the onset sheet now has no empty frame.
Final state: 2 revisions in this stage after the draft.

## What I still object to (open, for the user's eye)
- Line 4 ("So here is the question this video answers", 30.0 to 33.0 s) is quiet: the kernel moves to the centre and a "?" lands at the word "question" (30.7 s), then 2.3 s of hold. It is a designed breath, but it is the thinnest picture of the six lines.
- The right-column labels are 40 px (the check floor is 28 px); on a 1080p frame they read small beside the 440 px kernel. A larger label size would need a wider column.
- At the last frame three amber things coexist (the small kernel stack and two weight bars): a comparison of two kernels, the one exception the look allows, but the look's "one lit thing per frame" is bent.
- The integer weights, the 23 x 15 image and the eight output numbers are illustrative values (computed and consistent, not from the source). Whether to print numbers inside the kernel at all is the user's call.
- Line 0's two shapes (a square that shrinks, a slab that becomes a stack) are the generic reading of "smaller kernels, more depth"; no source image says what ZFNet's or VGG's picture is, and the narration does not map names to shapes, so I did not.
- Not looked at: motion between stills (no render). The 6-frame hops of the flurry (7 hops, 9 frames apiece, 7.4 to 9.5 s into line 2) are the fastest thing in the scene; they should be judged in the first render.

## Numbers (traceability check)
`dump-values.mjs` reads the weights, image shades, output cells and ruler from the page; an independent Python recomputation (same formulas typed again) agrees on all 121 weights, all 345 image shades and all 8 outputs ([-7, -5, -4, -9, 9, 2, -10, -2]); positions (23-11)/4+1 = 4 and (15-11)/4+1 = 2 give the 8. Output: `review/dom-values.json`. Digits narrated: 11, 4 (text-check: narrated numbers {1, 4, 11}, dimension {11 × 11}, allow-list empty).
