# Gate flags, segment m08s3-01 (PROTOTYPE - throwaway, spike/tracer-1)

Every flag from every gate, with a verdict (real fault or false alarm) and the reason. Appended per revision.

## Draft 1 (first build, before any look)
| Gate | Flag | Verdict | Reason / action |
|---|---|---|---|
| lint G5 D1 deck layout | WARN `#i-head` "ZFNet and VGG" left-anchored single-line headline, held about 5 s (t=5 s) | real (a title block held left-aligned is the deck pattern the look refuses) | Fixed in revision 1: headline centred across the frame (full-width, text-align centre) and it leaves with the intro objects; see below for the re-run. |
| beat-check, layout-check, text-check, look-check | no flags | n/a | All four PASS on draft 1. Not trusted alone: the checks sample 12 times and see only text boxes (layout) and numbers (text); the visual review decides. |

## Revision 1 re-run (after: centred headline, chips z-index, new weights, image shades)
| Gate | Flag | Verdict | Reason / action |
|---|---|---|---|
| lint G5 D1 | gone | n/a | headline is centred; the lint no longer sees a left-anchored block. |
| layout-check | no flag, BUT draft 1 passed while three chips (`#chip-w`, `#chip-a`, `#chip-b`) were invisible: script-built image and kernel are appended after the static markup and painted over them | **gate gap (missed real fault)** | Found by eye on the stills (c1 at 18.4 s, c2 at 28.9 s), not by any check. layout-check compares text boxes and data-box rectangles but never asks whether the text is the top element at its position. Fixed with `z-index:5` on `.chip` and the leader. Suggestion for the skill: occlusion test with `document.elementFromPoint` at the text centre (page-lib.mjs COLLECT, text loop, line 36 to 43). |

## Revision 2 re-run (after: right column spacing, chip-b moved, entries moved before the line start, cascade starts earlier)
| Gate | Flag | Verdict | Reason / action |
|---|---|---|---|
| beat-check shift test | none: 12 sample times x 2 runs, 0 elements moved differently | n/a | Negative offsets (-18, -12, -8, -4 frames, entries in the silence before a line) are still relative to a line, so they shift with it. |
| layout-check | none (12 sample times) | false-alarm-free, with a stated blind spot | The sample times are 0.6 s after each line start and 0.05 s before it ends; they miss the flurry of hops in line 2 (7.4 to 9.5 s into the line). Checked by geometry instead: the kernel's right edge is at most 1040 px and the output panel starts at 1240 px, so they cannot overlap at any hop. |
| text-check | none | n/a | Narrated numbers {1, 4, 11}, dimension {11 × 11}, allow-list empty. Everything else numeric is inside `data-grid` (weights, output numbers, ruler ticks 1 to 4) and was verified independently in Python (review-notes.md, "numbers"). |
| look-check | none | n/a | Stylesheet current; no own colours (all `var(--token)` or `color-mix` of tokens). |
| lint G5 | none (all PASS) | n/a | |
| selftest-runtime | SELFTEST PASS, 24 samples, 564 elements, 0 mismatches | n/a | |
| look.py G0 G2 G3 G6 | NOT RUN (no render in this group) | open | Render is the next group. Items to watch there: G3 (end hold after 39.9 s is short, fine), G6 (the hops are 6 to 8 frames then hold; the only continuous motion is the intro kernel shrink, 12 frames), G2 (frame 0 to 3 are flat paper: the intro objects start entering at frame 3). |
