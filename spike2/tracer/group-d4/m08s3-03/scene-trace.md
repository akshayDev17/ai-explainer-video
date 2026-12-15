# Scene trace, segment m08s3-03 (PROTOTYPE - throwaway)

Every number, dimension, formula and word printed on screen, with where it comes from. The picture-only values (bar heights, tint levels, grey levels, the count of sheets) are not claims and print no digit.

## Numbers and formulas printed
| On screen | When | Source |
|---|---|---|
| `3 × 3` (accent, in the slot "kernel") | frame 0 to about 0.4 s only (the leaving column) | the last frame of segment 2 repeated for the seam; allow-listed in `SCENE_BEATS.allow` with source T03 (`a stack is m stride-1, padding-1 3×3 convolutions`); text-check fails without it (checked) |
| `1`, `1` (slots stride, padding) | same | narrated as "one" in this segment (line 0, "one of the stacked maps"); also segment 2 |
| `m`, `C in`, `C out`, `C`, `b` (italic variables) | seam (m, C) and line 2 (`b` in the bias cell) | variables, not numbers; `m`, `C` defined in segment 2; `b` is the bias, named in line 2 (the look names variables `m, C, k, w, b, x`) |
| no other digit | whole segment | the narration states none; bars, tints, the nine cells, the three sheets and the 4 x 3 maps are pictures |

## Words printed (each at its narration word)
| Text | Beat | Narration word |
|---|---|---|
| channel | `w-channel` | line 0 word 1 |
| reads / writes | `w-reads` / `w-writes` | line 0 words 10 / 12 |
| red / green / blue | `w-red` / `w-green` / `w-blue` | line 0 words 15 / 16 / 18 |
| colour image | `w-colour` | line 0 words 21 to 23 (word 22 "colour" has no aligned time; word 21 used) |
| layer | line 1 start | line 1 word 1 |
| ReLU, rectified linear unit | `w-relu`, `w-rect` | line 1 words 6, 8 to 10 |
| negative / zero | `w-neg` / `w-zero` | line 1 words 14 / 17 |
| weights / bias | `w-weights` (count) / `w-biases` | line 2 words 3 / 7 |
| stack / single layer | `w-stack` / `w-single3` | line 3 words 4 / 7 to 8 |
| input / output | `w-input` / `w-output` | line 3 words 12 / 15 |
| in, out, six slot captions (layers, kernel, stride, padding, pooling, channels, none) | frame 0 only | segment 2's last frame |

## Picture claims flagged for the user (not narrated, so picture only)
- The bars: eight, four positive and four negative, dark = negative, grey = positive; their sizes mean nothing.
- The right-hand chart is the left chart after the gate: negatives flat at the zero line, positives the same height (this is what the line says; the heights drawn are the same numbers as the left chart's).
- Three sheets per stack (the number of channels is not said), the nine weight cells (3 x 3 is said in segment 2), two extra ghost filters for "each filter" (the count is not said).
- The input and output maps are 4 x 3 grids of grey (no values printed), drawn the same size.
