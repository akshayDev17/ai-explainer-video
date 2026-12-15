# What is on screen and where it comes from (segment m08s3-01)

Numbers and shapes that are not literally narrated, and what they trace to. The text-check covers the digits; this note covers the drawn quantities.

| On screen | Value | Trace |
|---|---|---|
| "11 × 11" (readout, kernel window 11 cells wide and 11 tall) | 11 × 11 | narration line 1 "eleven by eleven"; `trace-table.md` T01 |
| "stride 4", "4 pixels", ruler of 4 cells numbered 1 2 3 4, hop of 160 px = 4 cells of 40 px | 4 | narration line 1 "stride of four"; T01 |
| Image: 23 x 15 cells | 23 x 15 | not narrated: a picture size chosen so that an 11 × 11 kernel at stride 4 has 4 x 2 = 8 positions ((23-11)/4+1 = 4, (15-11)/4+1 = 2). Illustrative. |
| 121 weights printed in the kernel (11 rows of 11 integers) | 121 | 11 × 11; integer values are illustrative, from `round(1.7 sin(0.9 i + 1.3 j + 1) + 1.3 cos(1.7 i - 0.8 j))`; verified against the page by an independent Python recomputation |
| 8 output numbers (-7, -5, -4, -9, 9, 2, -10, -2) | the real sums of weight x pixel at the 8 positions | computed by `Kernel.sum` from the two arrays; independently recomputed in Python, identical (review-notes.md, "numbers") |
| Bar 1 (484 px) | 121 weights at 4 px each | the large kernel's weight count for one channel, 11 × 11 = 121; T01 |
| Bar 2 (180 px) | 45 weights at 4 px each | five 3 × 3 layers, 5 x 9; five layers because the reach 1 + 2m must equal 11 (T24, "m layers see R = 1 + 2m"), and 9 weights per layer for one channel (T30, "each 3 × 3 layer has 9C² weights", C = 1). Drawn, not printed; the narration says only "for less". |
| Nested outlines 200, 280, 360, 440 px around a 120 px kernel | reach 5, 7, 9, 11 cells | T24 again: reach grows by 2 per layer from 3 |

Flagged for the user's eye: the integer weights and the image are illustrative values (look rule: values inside a data-grid are the picture, not claims). If the user prefers no numbers inside the kernel, the weights layer can be left shaded without text.
