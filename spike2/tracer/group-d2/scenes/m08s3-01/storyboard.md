# Storyboard: segment m08s3-01 (PROTOTYPE - throwaway, spike/tracer-1)

Written before any scene code. Source: `work/audio/script.json` (segment 1), line times `work/audio/beats-input.json`, word times (used only as frame offsets after a line's start, never as seconds) `work/audio/narration/m08s3-01.words.json`. Look: `work/look/look.json` (paper ground, 40 px unit, amber accent = the kernel only). Frame 1920 x 1080.

## Idea in one paragraph
One world for the whole 40 s: a pixel image on the left (23 x 15 cells of 40 px) and, on the right, a column that holds readouts and then the output map. The kernel is a real 11 x 11 window (440 px) with 121 integer weights printed in its cells. The image is a fixed array of grey levels, the weights are a fixed array, and every output number shown is the real sum of weight x pixel at that position (computed in the page from the same two arrays), so the numbers on screen are the arithmetic the narration describes. The close is a comparison drawn to scale: the reach of the large kernel against a stack of small ones that grows outward to the same edge, with two weight bars.

Digits on screen: only 11 × 11, 4 (stride 4, 4 pixels, ruler ticks 1 to 4 inside a data-grid) and the narrated word "one" is never written as a digit. Pixel greys, the 121 weights, the 8 output numbers and the ruler ticks sit in `data-grid` (they are the picture, not claims); they are illustrative values computed from the two arrays in the page and flagged for the user's eye in review-notes.md.

## Line by line (offsets are frames after the line starts, 30 fps; derived from the word times of the narration)
| Line | Narration phrase | What changes on screen (shown, not captioned) | Element(s) | Beat id and offset |
|---|---|---|---|---|
| 0 | "This video covers" | A large amber kernel square (outline, tint) and a single paper slab enter; nothing else. First picture of the scene, so no empty opening. | `#i-kernel`, `#i-slab1` | `intro` +0 |
| 0 | "ZFNet and VGG" | The two names arrive word by word as the headline (88 px). | `#i-head` (M.words) | `zf` +36 (ZFNet), `and` +63, `vgg` +69 (offsets on the one headline) |
| 0 | "smaller kernels" | The large kernel square SHRINKS to a third of its size (hard hold after), label "smaller kernels" lands under it. | `#i-kernel` (scale), `#i-l-small` | `smaller` +105 |
| 0 | "more depth" | The slab becomes a stack: three more slabs step in behind it, each offset up-right; label "more depth" lands under it. | `#i-slab2..4`, `#i-l-depth` | `more` +141 |
| 0 to 1 | (silence) | Intro objects leave (exit, accelerate) in the gap before line 1. | all `#i-*` | `alex` -12 |
| 1 | "AlexNet's first layer" | The image grid (23 x 15 pixels, greys) enters; label "AlexNet's first layer" lands at the top of the right column; label "image". | `#img`, `#r-alex`, `#l-image` | `alex` +0 |
| 1 | "kernels eleven by eleven pixels" | The 11 x 11 kernel window appears over the top-left of the image, 440 px square, exactly 11 cells wide; the readout "11 × 11" lands word by word (11, ×, 11) and "pixels" after it. | `#kernel`, `#r-dim`, `#r-pix` | `k11` +63, `×` +80, `11` +84, `pixels` +90 |
| 1 | "moving across the image" | The kernel HOPS right by 160 px (4 cells) and holds. | `#kernel` x | `move` +132 |
| 1 | "with a stride of four" | Where it was stays as a dashed ghost; a short arrow runs from the ghost's left edge to the kernel's left edge; the readout "stride 4" lands word by word. | `#ghost`, `#arrow-s`, `#r-stride` | `stride` +179 ("stride"), +198 ("4") |
| 2 | "A kernel is a small grid" | Ghost and arrow go (hard); kernel returns to the start position. | `#kernel`, `#ghost` | `kdef` +0 |
| 2 | "of learned numbers" | The 121 weights print into the kernel's cells row by row (11 rows, 3 frames apart, top to bottom). Accent-ink on tint. | `#kernel .w` | `kdef` +30 |
| 2 | "called weights" | A chip "weights" with a short leader lands beside the kernel's right edge. | `#chip-w` | `weights` +93 |
| 2 | "slides across the image" | Chip leaves; the kernel hops three times along the top row (positions 1, 2, 3), 160 px each, holding between hops. | `#kernel` x | `slide` +123, +141, +159 |
| 2 | "and produces one output number" | Kernel returns to the start position; the output map (4 x 2 empty cells, label "output") enters bottom right; the first cell fills with its number: the real sum of weight x pixel at that position. | `#kernel`, `#out`, `#o0` | `produce` +171 (return, panel), `one` +189 (cell 0) |
| 2 | "at every position it visits" | The kernel visits the remaining 7 positions, hop after hop (9 frames apiece); each landing fills its own output cell with its own number; the map fills left to right, top to bottom, 8 numbers. | `#kernel` x,y; `#o1..o7` | `visit` +222 |
| 3 | "The stride is" | The kernel steps back one hop (to position 6) and holds. The readout "stride 4" is still on screen. | `#kernel` | `stride2` +0 |
| 3 | "how many pixels" | A ruler of four cells appears below the image, aligned to the kernel's left edge; its cells are numbered 1, 2, 3, 4 one by one (6 frames apart). | `#ruler`, `#rk1..4` | `pixels2` +36 |
| 3 | "the kernel jumps between one position and the next" | The kernel jumps 4 cells right over the ruler, leaving a dashed ghost on the old position and an arrow; labels "one position" (ghost) and "the next" (kernel) and "4 pixels" at the ruler land at the words. | `#kernel`, `#ghost2`, `#arrow-j`, `#chip-a`, `#chip-b`, `#r-four` | `jump` +63, `pos` +96 ("one position"), `next` +120 ("the next") |
| 4 | "So here is the question" | Readouts, output map, ruler, ghost, arrow and chips exit together; the kernel drops its numbers and moves to the centre of the image; a large "?" lands next to it at the word "question". | `#kernel`, `#q` | `ask` +0, `?` +21 |
| 5 | "a network need large kernels" | "?" leaves; label "large kernels" lands in the right column with a long amber bar under it (the kernel's weight count, drawn to scale: 121 units), captioned "weights". | `#r-large`, `#bar1`, `#cap1` | `need` +36 |
| 5 | "to see far" | A double arrow runs across the kernel's width and another down its height; label "see far". | `#arrow-h`, `#arrow-v`, `#r-far` | `far` +60 (arrows), +69 (label) |
| 5 | "or could stacks of small ones" | The big kernel becomes a dashed ghost (its reach); in its centre a small kernel (120 px) appears and two more copies step in behind it (a stack); label "stacks of small ones". | `#kernel` hide, `#reach-ghost`, `#ks1..3`, `#r-stack` | `stack` +96 (ghost), +114 (stack) |
| 5 | "see as far" | Square outlines step outward from the small kernel, one every 6 frames (200, 280, 360, 440 px), until the last lands exactly on the dashed edge; label "see as far". | `#reach1..4`, `#r-asfar` | `asfar` +159 |
| 5 | "for less" | A second, shorter amber bar (45 units, drawn to the same scale as bar 1) lands under the first; label "for less", caption "weights". | `#bar2`, `#cap2`, `#r-less` | `less` +189 |

## What the viewer sees at the end
The image with a dashed 11-cell edge, a small kernel stack whose outlines grew to that edge, and two bars one over the other (long, short): the question is answered visually before it is answered in words (segments 2 and 3 do the answer).

## Notes for the review
- Accent is spent only on kernel things (kernel, its weights, its small copies, the two weight bars). At the last frame three accent things coexist (small stack, two bars): this is a comparison of two kernels, flagged in review-notes.
- Nothing fades between pictures: exits accelerate, entries decelerate (`softLand`), the only "hard" moves are the cuts back to the start position (they mean "again from the start").
- Hop = 8 frames (softLand), the hold between hops is real (G6).
