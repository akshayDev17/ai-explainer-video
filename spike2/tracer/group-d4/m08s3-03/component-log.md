# Component log, segment m08s3-03 (PROTOTYPE - throwaway, spike/tracer-1)

Reused / newly written / abandoned, against the components in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scenes/_components/` and the absorbed copy. Written by the group-D4 agent (fresh, from files).

## Reused (unchanged call)
| Component | From | Used for | Notes |
|---|---|---|---|
| `PixelGrid.build` | `_components/pixel-grid.js` (seg 1, `skip` seg 2) | 3 grey and 3 tinted grids on the left sheets, 3 on the right sheets (9 calls, cell 40, built INSIDE a sheet element), the 4 x 3 input map and output map (2 calls, cell 80) | no change; `shade` used for greys; tinted grids override cell backgrounds with `color-mix(... var(--ch-r) ...)` after the build (tokens only, look-check L4 passes) |
| `Kernel.build` | `_components/kernel.js` (seg 1, `lines` seg 2) | the 3 x 3 window of line 2, `weights: null`, `lines: true` | the nine "weight" cells are scene divs appended inside the window (`#kw0..8`), not a kernel option (one use) |
| `Annot.arrow` | `_components/annot.js` | the two arrows of the layer group, the three flow arrows of line 1, the count bracket, eight route arrows of line 3, the two equal width arrows (16 calls) | unchanged |
| `Chip.build` | `_components/chip.js` (extracted in seg 2) | 17 chips (channel, reads, writes, red, green, blue, colour image, layer, rectified linear unit, negative, zero, weights, bias, stack, single layer, input, output) | `cls: 't-body'` option (already there) for two of them; the legend chips get a coloured left border set from the scene |
| `Motion.*`, eases, `Beats.use` / `B.f` with sub-beats | absorbed runtime, `checks/scene-kit/beats.js` | all timing: 4 line beats, 28 sub-beats, no bare second | unchanged |
| look classes `slab ghost cell kernel t-label t-body t-statement accent var ch-r..` and tokens | `work/look/look.css` | all colours and type; `--ch-r/g/b` used for the first time (line 0) | no colours or fonts of my own |
| the last frame of segment 2 | seg 2 markup (six slots, C labels, in/out labels, layer, two stacks, arrows) | copied as this segment's first frame (the seam) | copied markup, not a component: used once here |

## Newly written
None. No new component file; no extension of an existing one.

## Inline in the scene (not extracted: each used once here)
Signed bars and the ReLU gate (`drawBars`, 8 + 8 divs), the zero lines and the tinted negative bands, the count bracket plus nine weight cells and the bias cell, the stack lane and the single wide slab with two buses. Patterns that now repeat across scenes and ARE candidates for a component (D20 says only when already repeated): the layer row (`layerRow` in seg 2 built twice, the stack lane here: 3 uses), a stack of offset sheets (seg 2 line 5, here lines 0: 2 uses, here with grids inside), the equal width arrow pair (seg 2 line 3, here line 3: 2 uses), the ring ghost (seg 2, here). Not extracted in this group because the render group is next and the call sites differ in size.

## Abandoned
| Item | Reason |
|---|---|
| `M.count` weight tally with a printed number (look prop "weight tally") | the narration of this segment says no number of weights; nine would be an invented claim from this line alone. The nine cells light one after the other instead (a tally with no digit) |
| Printing signed values on the bars or in cells (look prop "ReLU clip" prints a 0) | no value is narrated; signed bars say "negative number replaced by zero" without a digit |
| Keeping the six-slot column after the seam | the previous review flagged it as the most deck-like element; it leaves in the first 0.45 s and nothing replaces it |
| Dashed level lines joining each positive bar to its twin ("kept as it is") | they ran through the neighbouring bars; replaced by a dashed outline around each positive bar before and after the gate |
| A shared kernel for the ghost filters of "each filter adds" | plain dashed outlines are enough (two offset copies and their bias cells) |

## Reuse number (D20, held-out material)
Component files loaded: 4 (`pixel-grid`, `kernel`, `annot`, `chip`); reused from earlier segments: 4 of 4 (100 %); newly written: 0; extended: 0. By lines: 119 component lines reused (pixel-grid 25, kernel 56, annot 24, chip 14), 0 new, and 282 lines of scene (about 34 of markup and style, 36 of beats block, about 210 of build and motion). Across the three scenes: 11 component-file uses, 4 first writes (3 in segment 1, `chip` extracted in segment 2), 7 re-uses (64 %); segment 1: 0 of 3, segment 2: 3 of 4 (75 %), segment 3: 4 of 4 (100 %). Look classes and runtime: all reused.
