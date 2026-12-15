# Storyboard: segment m08s3-03 (PROTOTYPE - throwaway, spike/tracer-1)

Written before any scene code by the group-D4 agent (fresh, from files). Source: `work/audio/script.json` segment 3, `work/audio/beats-input.json` (line and word times). Look: `work/look/look.json`, continuous with segments 1 and 2 (same paper, slab, ghost, kernel, channel colours; digits only where narrated). Sub-beats `{ id, line, word }`; frame offsets are only landing durations.

## Narration (4 lines, 36.62 s window; speech 0.6 to 34.99 s)
0. A channel is one of the stacked maps a layer reads or writes, like the red, green and blue maps of a colour image.
1. Every layer is followed by a ReLU, the rectified linear unit, which replaces each negative number by zero and keeps every other number as it is.
2. When I count weights I leave out biases, the single extra number each filter adds.
3. The alternative to the stack is a single layer with the same input, the same output, and padding that keeps the map size.

## Idea
Quality bar taken from the previous review notes: no left-aligned ledger, no frame with one label in the middle. **No ledger column**: segment 2's last frame (layer between two stacks of sheets, six-slot column on the right) is reproduced as this segment's FIRST frame (the seam), then the column leaves and the picture grows to fill the width. Each line then gets one full-frame picture that shows the mechanism: sheets that become maps and take the red, green and blue tints (line 0); signed bars going through a ReLU gate where the negative ones snap to zero and the others pass unchanged (line 1); a counted 3 x 3 kernel with the one extra bias cell left outside the count (line 2); and the closing picture, which lands the takeaway of the whole setting: two routes, a stack and a single layer, between the SAME input map and the SAME output map, with two equal width arrows (line 3). **No digits are printed** (the narration says none except "one" in "one of the stacked maps"; bars, tint levels and the weight tally are pictures, so no allow-list). Accent only on the kernel and its weights (line 2).

## Line by line
| Line | Phrase (word index) | What changes on screen | Element | Beat |
|---|---|---|---|---|
| 0 (frame 0) | (lead, 0.6 s of silence) | First frame = segment 2's last frame. The six slots, the two C labels and in/out labels leave (accelerate), the group of layer and sheets grows to 1.3 x and centres. | `#ledger*`, `#g` | `L0` -18 |
| 0 | "channel" (1) | The front sheet of the left stack lifts out of the stack; chip "channel" lands on it. | `#in2`, `#chip-ch` | `w-channel` |
| 0 | "stacked" (6) | The sheet drops back into the stack. | `#in2` | `w-stacked` |
| 0 | "maps" (7) | Grey pixel grids land on the three sheets one after the other: the sheets are maps. | `#gin0..2` | `w-maps` |
| 0 | "reads" (10) | Chip "reads" lands on the arrow into the layer. | `#chip-reads` | `w-reads` |
| 0 | "writes" (12) | Pixel grids land on the right-hand sheets one after the other (the layer writes maps); chip "writes". | `#gout0..2`, `#chip-writes` | `w-writes` |
| 0 | "red" (15) / "green" (16) / "blue" (18) | Back, middle and front left sheets take their tint (hard step) as the colour is said; a legend chip with a colour edge lands for each. | `#tint0..2`, `#leg-r/g/b` | `w-red`, `w-green`, `w-blue` |
| 0 | "a colour image" (21) | A dashed outline around the three tinted sheets and chip "colour image". | `#img-box`, `#chip-img` | `w-colour` (word 22 has no aligned time: neighbour 21) |
| 1 | "layer" (1) | Everything of line 0 leaves; a tall layer slab lands at the left, label "layer". | `#r-slab`, `#r-lab` | `w-layer` (+ `L1` for the exit) |
| 1 | "followed" (3) | An arrow from the layer and eight signed bars (output values: up = positive, down = negative, dark = negative) land one after the other. | `#r-arr1`, `#bar0..7` | `w-followed` |
| 1 | "ReLU" (6) | A gate slab lands to the right of the bars with "ReLU" on it. | `#gate`, `#gate-t` | `w-relu` |
| 1 | "rectified linear unit" (8) | Chip "rectified linear unit" under the gate. | `#chip-unit` | `w-rect` |
| 1 | "replaces" (12) | A copy of the bars slides through the gate into the right-hand chart, all eight at full signed height. | `#abar0..7` | `w-replaces` |
| 1 | "negative" (14) | The zero line is drawn across both charts and the part below it is tinted; chip "negative" lands under it. | `#zero-l`, `#zero-r`, `#neg-l`, `#neg-r`, `#chip-neg` | `w-neg` |
| 1 | "zero" (17) | The negative bars of the right-hand chart snap to zero (hard step, no fade). | `#abar` negatives | `w-zero` |
| 1 | "keeps" (19) | Dashed level lines join each positive bar before the gate to its twin after it: unchanged. | `#keep0..4` | `w-keeps` |
| 2 | "count" (2) | Everything of line 1 leaves; a 3 x 3 kernel (amber window) enters, its nine cells ruled. | `#kernel` | `w-count` (+ `L2`) |
| 2 | "weights" (3) | The nine weight cells light one after the other, a bracket under them closes (the tally): chip "weights". | `#kw0..8`, `#brk`, `#chip-w` | `w-weights` |
| 2 | "biases" (7) | A dashed cell outside the bracket lands to the right of the kernel with a "+": chip "bias". It is left out of the count. | `#bias`, `#plus`, `#chip-b` | `w-biases` |
| 2 | "single extra number" (9, 11) | The bias cell is drawn alone: ink dashed outline holds. A strike runs through the count bracket's side (it does not include the bias). | `#bias` | `w-single` |
| 2 | "each filter" (12, 13) | Two more filters (dashed kernel outlines) step in behind the first, each with its own small bias tile. | `#f2`, `#f3`, `#b2`, `#b3` | `w-each` |
| 3 | "alternative to the stack" (1, 4) | Everything of line 2 leaves; the stack lane (three slabs, dots, one slab) lands on the upper lane, chip "stack". | `#lane-s*`, `#chip-stack` | `w-stack` (+ `L3`) |
| 3 | "single layer" (7, 8) | One wide slab lands on the lower lane, chip "single layer". | `#wide`, `#chip-single` | `w-single3` |
| 3 | "same input" (11, 12) | The input map lands at the left; a bus and two arrows feed BOTH lanes; chip "input". | `#in-map`, `#bus-l`, `#chip-in` | `w-input` |
| 3 | "same output" (14, 15) | The output map lands at the right; a bus and two arrows take BOTH lanes into it; chip "output". | `#out-map`, `#bus-r`, `#chip-out` | `w-output` |
| 3 | "padding" (17) | A dashed outline one cell outside the input map (the border). | `#pad` | `w-padding` |
| 3 | "map size" (21, 22) | Two equal width arrows under the input and output maps: the same size. | `#arr-in`, `#arr-out` | `w-size` |

## Last frame (the takeaway)
Two routes, one stack of layers and one single layer, from the same input to the same output map with equal width arrows: the setting of the comparison. Held to the end of the window (1.6 s after the last word).

## Not narrated, picture only (flagged for the user's eye)
The bar heights and signs (nothing says what the numbers are), the 4 x 3 maps and their greys, the count of three sheets per stack, the nine cells of the kernel (3 x 3 is said in segment 2), "extra filters" drawn as two (the number is not said).
