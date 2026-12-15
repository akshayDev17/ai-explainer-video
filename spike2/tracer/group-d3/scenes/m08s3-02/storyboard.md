# Storyboard: segment m08s3-02 (PROTOTYPE - throwaway, spike/tracer-1)

Written before any scene code, by the group-D3 agent (fresh, from files). Source: `work/audio/script.json` (segment 2) and `work/audio/beats-input.json` (line times and, new in 7b, per-line word times). Sub-beats are declared as `{ id, line, word }` ("word N of line i", checked by beat-check B8/B9); frame offsets after a word are only for how long a thing takes to land (0 to 12). Look: `work/look/look.json` (paper ground, 40 px unit, amber accent = the kernel only), continuous with segment 1: same paper, same slab / ghost / kernel / cell props, same right-hand column that carries readouts, numbers as digits with `×`.

## Narration (6 lines, 35.42 s window)
0. First, the setting, so that every number later in this video is unambiguous.
1. A stack is a row of convolution layers, and I will call the number of layers in it m.
2. Each layer in the stack has a kernel of size three by three, a stride of one, and a padding of one.
3. Padding means a border of extra pixels is added around the map, so that with this setting the output keeps the same size as the input.
4. There is no pooling inside the stack.
5. Every layer has C channels coming in and C channels going out.

## Idea in one paragraph
Segment 1 ended on a comparison; segment 2 fixes the words of that comparison. The right-hand column (x 1240 to 1800, the column segment 1 used for readouts) becomes **the setting**: six empty dashed slots that appear at line 0 ("every number later in this video") and are filled one at a time, each at the word that defines it: layers `m`, kernel `3 × 3`, stride `1`, padding `1`, pooling `none`, channels `C in, C out`. The left two thirds show the mechanism that each slot names: a row of layers with a bracket (m), one layer's feature map with a real 3 × 3 kernel hopping one cell (stride 1) and a one-cell border (padding 1) that turns into extra pixel cells so that the kernel can sit on a corner pixel and the output grid has exactly the input's size, the same row again with the shrinking step crossed out (no pooling), and one layer between a stack of C sheets going in and a stack going out. Digits on screen: only `3 × 3`, `1`, `1` (all narrated). `m` and `C` are italic variables. Map cells, output shades and the ring are picture (data-grid), no printed numbers.

## Geometry (1920 x 1080)
Right column slots x 1240, y 130 + 150 i (i = 0..5), 560 x 120, caption 28 px at x + 24, value at x + 250. Stage left of x 1180. Map: 5 x 4 cells of 80 px at (140, 380). Border ring: the 7 x 6 padded rectangle (60, 300) to (620, 780). Output: 5 x 4 cells of 80 px at (700, 380). Layer row: slabs 200 x 280 at y 360, x 80, 330, 580, 960, three dots between the third and fourth.

## Line by line
| Line | Narration phrase (word index) | What changes on screen (shown, not captioned) | Element(s) | Sub-beat |
|---|---|---|---|---|
| 0 | "the setting" (2) | A large label "the setting" lands left of centre; nothing else yet. | `#t-set` | `w-setting` L0 w2 |
| 0 | "every number later in this video" (5 to 10) | Six dashed slots, each with its caption (layers, kernel, stride, padding, pooling, channels), enter down the right column one after the other (7 frames apart): the places the numbers will go. | `#s0..s5` (slot + caption) | `w-every` L0 w5 |
| 0 | "unambiguous" (12) | A rule is drawn under the label (one meaning per slot). | `#t-rule` | `w-unamb` L0 w12 |
| 0 to 1 | (silence) | Label and rule leave (exit). | `#t-set`, `#t-rule` | `intro` -12 before line 1 |
| 1 | "stack" (1) | The first layer slab enters at the left. | `#L1-s0` | `w-stack` L1 w1 |
| 1 | "a row" (4) | The other layers step in to its right one after the other, three dots between the third and the last (a row of any length). | `#L1-s1..s3`, `#L1-dots` | `w-row` L1 w4 |
| 1 | "convolution layers" (6) | Label "convolution layers" lands under the row. | `#L1-lab` | `w-conv` L1 w6 |
| 1 | "number of layers" (13) | A double arrow spans the whole row (its length is the count). | `#L1-brk` | `w-number` L1 w13 |
| 1 | "m" (18) | The italic "m" lands on the arrow; slot "layers" fills with "m". | `#L1-m`, `#v0` | `w-m` L1 w18 |
| 1 to 2 | (silence) | Row, label, arrow and m leave; the map (5 x 4 grey cells) enters in the gap so it is on screen when line 2 starts. | `#L1-*`, `#map` | `intro2` -10 before line 2 |
| 2 | "kernel" (7) | An empty amber 3 x 3 window (its 9 cells ruled) lands on the top-left corner of the map. | `#kernel` | `w-kernel` L2 w7 |
| 2 | "three by three" (10, 11, 12) | Slot "kernel" fills "3 × 3" word by word (3, ×, 3) in amber. | `#v1` | `w-three` w10, `w-three2` w12 |
| 2 | "stride of one" (14, 16) | At "stride" the slot caption lights; at "one" the kernel hops ONE cell right, leaves a dashed ghost and a one-cell arrow above; slot "stride" fills "1". | `#kernel` x, `#ghost`, `#arrow-s`, `#v2` | `w-stride` w14, `w-one` w16 |
| 2 | "padding of one" (19, 21) | Ghost and arrow go; at "padding" a dashed outline one cell outside the map is drawn all round with a one-cell arrow across the band; at "one" slot "padding" fills "1". | `#ring-outline`, `#arrow-p`, `#v3` | `w-padding` w19, `w-one2` w21 |
| 3 | "border" (3) | The band between outline and map is tinted (a paper sheet under the map): the border. | `#band` | `w-border` L3 w3 |
| 3 | "extra pixels" (5) | Chip "extra pixels" lands above the band. | `#chip-x` | `w-extra` L3 w5 |
| 3 | "is added around the map" (8 to 11) | The band is cut into its 22 pixel cells, which appear one after the other clockwise from the top-left corner (1 frame apart): the pixels are added. | `#ring` cells | `w-added` L3 w8 |
| 3 | "so that with this setting" (12 to 16) | Chip and stride readouts leave; the kernel jumps (whip) to the corner so that its CENTRE cell is the corner pixel of the map and its outer cells sit on the added pixels. | `#kernel`, `#chip-x` | `w-so` L3 w12 |
| 3 | "the output" (18) | The output grid (5 x 4 empty dashed slots) enters at the right of the map, label "output" below; the first output cell fills (kernel is on the first position). | `#out`, `#out-lab`, `#o0` | `w-output` L3 w18 |
| 3 | "keeps the same size" (21, 22) | Kernel hops along the first row of the map (4 more hops, every landing fills its output cell); two equal double arrows (width of map, width of output) appear under the two grids. | `#kernel`, `#o1..o4`, `#arrow-m`, `#arrow-o` | `w-same` L3 w21 (hops from `w-output` + 12) |
| 3 | "as the input" (23 to 25) | Label "input" lands under the map; the remaining 15 output cells fill row by row, 2 frames apart: the output is the same 5 x 4. | `#in-lab`, `#o5..o19` | `w-input` L3 w25 |
| 3 to 4 | (silence) | Map, ring, kernel, output, arrows, labels leave; the layer row (identical to line 1) enters so it is there when line 4 starts. | `#map` ..., `#L4-*` | `intro4` -12 before line 4 |
| 4 | "no" (2) | A dashed half-height slab (what a shrinking step would make) appears in the gap of the row, the three dots leave; slot "pooling" fills "none". | `#L4-ghost`, `#v4` | `w-no` L4 w2 |
| 4 | "pooling" (3) | Label "pooling" lands under the ghost. | `#L4-lab` | `w-pooling` L4 w3 |
| 4 | "inside the stack" (4) | A bar strikes through ghost and label (crossed out); the slabs of the row stay equal. | `#L4-strike` | `w-inside` L4 w4 |
| 4 to 5 | (silence) | Row, ghost, label, strike leave. | `#L4-*` | `intro5` -12 before line 5 |
| 5 | "layer" (1) | One layer slab lands in the middle of the stage. | `#L5-slab` | `w-layer` L5 w1 |
| 5 | "C channels coming in" (3, 6) | Three offset sheets (a stack of channel maps) step in from the left, an arrow into the layer, italic "C" over the stack; at "in" the label "in"; slot "channels" fills "C in". | `#L5-in*`, `#L5-arr-in`, `#L5-C1`, `#L5-lab-in`, `#v5a` | `w-C1` w3, `w-in` w6 |
| 5 | "C channels going out" (8, 10, 11) | A second stack of sheets steps out on the right, an arrow out of the layer, italic "C"; at "out" the label "out"; slot fills "C out". | `#L5-out*`, `#L5-arr-out`, `#L5-C2`, `#L5-lab-out`, `#v5b` | `w-C2` w8, `w-going` w10, `w-out` w11 |

## What the viewer sees at the end
The layer between two stacks of C sheets, with all six slots of the setting filled in the column on the right: layers m, kernel 3 × 3, stride 1, padding 1, pooling none, channels C in, C out. This last frame is the setting that segment 3 counts weights with.

## Notes for the review
- Accent only on the kernel (window, its value "3 × 3"); two amber things at most per frame, both the same meaning.
- Nothing fades between pictures; entries decelerate, exits accelerate; hard cuts only for "again from the start". Holds between hops.
- Not narrated, so picture only (flagged for the user's eye): the 5 x 4 map, the greys of map and output cells, the "pooling" shrink ghost (what a pooling step does is not said in this segment), the layer count drawn (4 slabs and dots: `m` is generic).
