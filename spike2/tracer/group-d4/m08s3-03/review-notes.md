# Review notes, segment m08s3-03 (PROTOTYPE - throwaway) - stage 8e

Reviewed by the builder on stills with the image reader (I can see images: the contact sheet, the sub-beat sheets and the seam sheet were opened and described). No render in this group. The user has not seen any frame of this scene.

Files in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scenes/m08s3-03/`: `review-contact-sheet.png` (D25: onset +0.5 s of each of the 4 lines and the final hold), `review-d-a.png`, `review-d-b.png`, `review-d-c.png` (every sub-beat onset +0.4 s, 28 stills), `seam-sheet.png` (last frame of segment 2, then segment 3 at t = 0, 0.35 s, 0.75 s), stills in `review1/` and `seam/`.

## What I see
- **Seam.** Segment 3's first frame is pixel-identical in composition to segment 2's last frame (layer between two stacks of sheets, C labels, in/out, the six-slot column). The column leaves in about 0.45 s (top to bottom), the group grows to 1.3 x and fills the middle; by 0.75 s the chip "channel" lands. No change of paper, props or type at the seam.
- **Line 0.** One sheet lifts out of the stack as "channel" is said and drops back at "stacked"; grey pixel maps land on the three sheets at "maps"; "reads" and "writes" label the two arrows and the maps appear on the right-hand stack as the layer "writes"; red, green, blue tint the three left maps one at a time with a legend chip each; "colour image" boxes them. The three maps are the first use of the channel colours.
- **Line 1.** Eight signed bars (the layer's output) go into a gate marked ReLU; "negative" tints the below-zero band; the bars come out on the right at their signed height and the negative four snap to the zero line (a hard step, no fade); dashed boxes around the positives before and after: unchanged. The mechanism is on screen; no digit.
- **Line 2.** A 3 x 3 kernel lands, its nine weight cells light one after the other (the tally), a bracket and "weights" close it; the single extra cell "bias" lands outside the bracket with a plus and a letter b; two ghost filters with their own bias cells step in behind ("each filter").
- **Line 3 and the last frame.** The stack lane (slabs, dots, slab) lands; "single layer" as one wide slab; one input map feeds both through a bus; one output map receives both; a dashed border around the input (padding); two equal width arrows under input and output (same size). The last frame is the takeaway of the whole setting: two routes between the same ends, held 1.6 s.

## What is weak (honest, for the user's eye)
1. **Onset frames are thin.** Line 1's onset (+0.5 s) is a slab and two zero lines, line 2's a kernel with two lit cells, line 3's the stack lane alone (kept on purpose: nothing else is named yet). Each picture builds on the word, which is the design, but a viewer who joins at a line start sees a partial picture.
2. **Line 0's centre is a blank slab** (the layer from segment 2). It is a layer, not a map, but it is the largest object in the frame and carries nothing.
3. **Top and bottom of the frame are empty in line 0 and line 2** (the pictures sit in a band y 260 to 840). Lines 1 and 3 fill the width.
4. **Chips are 28 px** (the look's minimum): small against a 1.3 x picture. Chips on the final frame ("single layer", "input", "output") read small at contact-sheet size.
5. **Grey on grey.** The slabs, the neg-bands and the ghost outlines are close in value; the dashed padding border and the ghost filters read faintly.
6. Not seen moving: motion quality (growth of the group, the bar cascade, the hard snap) can only be judged after a render.

## Questions for the user (after the first render of the three segments)
1. Does the ReLU picture (signed bars through a gate, negatives snapping flat) show the idea better than a grid of numbers would have?
2. Is the closing picture (two routes, one stack and one wide slab, same input, same output) a clear enough takeaway, and should it carry a spoken-looking caption ("same input, same output") or stay wordless?
3. Is the blank layer slab in line 0 a calm centre or dead space?
4. The column of segment 2 now leaves at the seam: was it worth keeping at all (it appears for 0.45 s of segment 3 only to keep the cut continuous)?
