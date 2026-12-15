# Component log, segment m08s3-02 (PROTOTYPE - throwaway, spike/tracer-1)

Reused / newly written / abandoned, against the segment-1 components in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scenes/_components/` and the absorbed copy. Written by the group-D3 agent (fresh, from files).

## Reused (unchanged call or with a one-option extension)
| Component | From | Used for | Notes |
|---|---|---|---|
| `PixelGrid.build` | `_components/pixel-grid.js` (seg 1) | the 5 x 4 map, the 7 x 6 ring of added pixels, the 5 x 4 output map (3 calls) | one optional argument added here: `skip(r, c)` (ring = padded grid minus the hole). Backwards compatible: segment 1 re-checked, all PASS |
| `Kernel.build`, `Kernel.hops` | `_components/kernel.js` (seg 1) | the 3 x 3 window and its path (hop one cell, whip to the corner, four hops along row 0) | `weights: null` was already supported; added `lines: true` (rule the window into cells) so a kernel whose numbers are not shown still reads 3 x 3. `Kernel.sum` and `Kernel.fmt` not used (no numbers printed) |
| `Annot.arrow` | `_components/annot.js` (seg 1) | stride arrow, padding-width arrow, the two equal width arrows, the layer-count bracket, the two channel arrows (7 calls) | unchanged |
| `Motion.film/enter/exit/kf/show/hide/words/cascade`, `softLand`, `accelExit`, `whip` | absorbed runtime | every motion | unchanged |
| `Beats.use`, `B.f` | `checks/scene-kit/beats.js` | all times | now with sub-beats `{ line, word }` (stage 7b) |
| look classes `t-label t-body t-statement t-number cell kernel ghost slab accent var` | `work/look/look.css` | all text and props | no colours or fonts of my own; slabs, ghosts, kernel and cells are segment-1 props |
| ledger column x 1240 | layout of seg 1's right column | six slots | same x as segment 1's readout column (continuity) |

## Newly written
| Component | File | Why |
|---|---|---|
| `Chip.build` | `_components/chip.js` (14 lines) | segment 1 had the chip inline (CSS class in its index.html, "extract if segment 2 repeats it"). Segment 2 needs it once ("extra pixels"), so it was extracted as the log promised (D20: the first component that repeated). Colours are look tokens only; z-index 5 built in (the occlusion lesson) |
| layer row, sheet stacks, ledger slots, border band, strike bar | inline in `m08s3-02/index.html` | scene-only; the layer row is built twice by one function (lines 1 and 4), nothing else repeats. Not extracted |

## Abandoned
| Item | Reason |
|---|---|
| Printing weights in the 3 x 3 kernel and numbers in the output cells (seg 1 style) | The narration states no weights or sums; the padded pixels' value is not said (zero padding is not in the script). Numbers would be invented claims. Output cells are grey shades (picture) instead |
| `Kernel.sum`, `Kernel.fmt` | follows from the above |
| Weight bars, ruler (seg 1 inline) | nothing in this segment counts weights or measures pixels in numbers; the stride arrow is one cell long, which is what "stride of one" means |
| `M.count`, `M.camera`, `M.drift`, `M.hero3d` | no counted value, holds not creep, no 3D |
| `.ch-r/.ch-g/.ch-b` | channels here are generic (C of them); the red/green/blue maps are segment 3's |
| A top-of-frame settings strip | tried on paper: it put the values far from the picture. Replaced by the right-hand column, the column segment 1 already used for readouts |

## Reuse number (D20, held-out material)
Component files loaded: 4 (`pixel-grid`, `kernel`, `annot`, `chip`). Reused from segment 1: 3 of 4 (75 %), two of them with a one-option extension; newly written: 1 (`chip`, extracted from a segment-1 inline block). By lines: 105 reused component lines (pixel-grid 25, kernel 56, annot 24) against 14 new component lines and about 228 scene lines. Runtime and look classes: all reused, none rewritten.
