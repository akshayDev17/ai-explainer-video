# Review notes, segment m08s3-02 (PROTOTYPE - throwaway, spike/tracer-1)

Reviewer: the building agent (Claude, claude-code harness, model claude-sonnet-5-5), on stills taken with `window.__seek(t)` (the call the renderer will make), viewed with the image reader. The model CAN see images (D25 / Q36 satisfied, no alert). No video was rendered, so nothing here is about playback; the user has not seen the scene.

Files (all in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scenes/m08s3-02/`):
- `review-contact-sheet.png`: D25 sheet, 7 frames: each line onset + 0.5 s (a00 to a05) and the final hold (a06). `review1/a*.png` are the frames.
- `review-detail-final.png`: 31 frames, one per sub-beat ("word N of line i") onset + 0.4 s (`review1/d*.png`). Earlier look: `review-onsets-r0.png`, `review-detail-r00.png`..`r03.png` (before revision 1).
- `seam-sheet.png`: the seam: last frame of segment 1 (40.05 s), first frame of segment 2 (t = 0), and its first held picture (0.75 s). Frames in `seam/`.
- Helpers: `review-shots.mjs` (stills from the declared beats), `seam-shots.mjs`, `make-sheet.sh`.

## Look 0 (first draft)
Saw: every line has a picture that changes at its words (slots, slab row with bracket and m, map with kernel, stride arrow, border outline, band, ring cascade, kernel on the corner, output filling, equal arrows, same row with the crossed-out ghost, layer between two stacks). Faults a careful viewer would object to, all fixed in revision 1 (see gate-flags.md): empty onset frame of line 0; left-anchored "the setting"; strike bar spilling over two slabs and the label touching a slab; the output label floating without its arrow.

## Look 1 (after revision 1)
Onset sheet: no empty frame. Detail sheet: each sub-beat shows the thing it names (checked frame by frame against the word list: "m" lands on the bracket and fills the slot; "3 x 3" appears word by word; the one-cell arrow and the dashed ghost appear at "stride", the hop at "one"; the border outline and its one-cell arrow at "padding"; the band at "border", the chip at "extra", the ring cells at "added", the kernel at the corner at "so", the output grid at "output", the equal arrows at "same", the "input" label at "input"; the half-height ghost and "none" at "no", "pooling" at "pooling", the strike at "inside"; the sheets and "C" at "C", "in", "out").
Seam (`seam-sheet.png`): same paper and graph grid, same ink and Inter, same slab and ghost props, and the right-hand column (x 1240) is the column segment 1 used for readouts. Segment 1's last frame carries two amber bars; segment 2's first frame is blank paper for 9 frames (0.3 s) and the label then enters: a clean break, not a continuity error. One difference a careful viewer could note: segment 1's right-column labels are 40 px, segment 2's slot captions are 28 px (the floor).

## What I still object to (open, for the user's eye)
1. Lines 2 and 3 leave the middle of the frame empty: the 5 x 4 map is small (400 x 320) at the left and the labels live in the column. Frames with kernel + map read as a small picture in a big paper space. A larger cell would not fit the padded ring beside the output grid and the column.
2. Line 0 is the thinnest picture (a centred label, then six empty slots at "every number"). It is a designed opening, but the onset frame is only the label.
3. The right-hand column repeats the narration as text (m, 3 x 3, 1, 1, none, C in, C out). It is a ledger of the setting that segment 3 and later parts count with, not a caption of the picture, but it is the most deck-like element in the scene. User's call: keep, or let the values live only on the picture.
4. Amber at the same moment: the kernel window and the "3 x 3" value (same meaning: the kernel), the one exception the look allows.
5. Picture-only additions that the script does not say (flagged): the 5 x 4 map and its greys, the greys of the output map, the half-height ghost slab used as "what a shrinking step would make" (pooling is not explained in this segment), four slabs and dots standing for m layers, the kernel centred on a corner pixel. No printed numbers except 3 x 3, 1, 1 (all narrated).
6. Not looked at: motion between stills. The fastest things are the ring cascade (22 cells, one frame apart, over 22 frames), the four 8-frame hops along the first row (12 frames apart) and the whip to the corner (10 frames).

## Numbers (traceability): see `scene-trace.md`.
