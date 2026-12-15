# Gate flags, segment m08s3-02 (PROTOTYPE - throwaway, spike/tracer-1)

Every flag from every gate, real or false alarm, with the reason. Order of events.

## Draft 1 (first build)
| Gate | Flag | Verdict | Reason / action |
|---|---|---|---|
| beat-check B6 (3 times) | beats `L0`, `L3` and `w-stride` declared but never asked for | real (dead declarations) | `L0` and `L3`: the lines are covered by their word sub-beats, so the line beats were removed; `w-stride`: it should time the stride ghost and arrow, so the ghost and arrow now show from it (the hop stays on `w-one`) |
| layout-check, text-check, look-check, selftest | PASS | n/a | layout-check now includes the occlusion test (7b): no OCCLUDED and no VEILED finding on 12 default samples nor on a 70-sample sweep (0.3 s + 0.5 s steps) |
| lint G5 D1 deck layout | WARN `#t-set` "the setting" left-anchored, held about 5 s | real | same rule as segment 1: centred in the stage (x 0 to 1180); WARN gone |

## Look (first look at 7 onset stills + 31 sub-beat stills) -> revision 1
| Source | Flag | Verdict | Action |
|---|---|---|---|
| eyes (no gate) | onset frame of line 0 (+0.5 s) empty: label entered at its word, 0.8 s into the line | real | label enters in the silence before the line (negative offset on `L0`), as segment 1 learned |
| eyes | strike bar crossed two slabs, "pooling" label touched slab 4 | real | bar shortened and steeper, centred on the ghost; label 24 px lower |
| eyes | "output" label floated without its arrow | real | output arrow lands with its label; the input arrow lands at "same" so the two equal arrows are together from "same" on |
| beat-check B6 | `w-setting` unused after the label moved | real | declaration removed |
| occlusion test | nothing flagged although the kernel, chip and ring cells overlap each other on purpose | no false alarm | kernel is `data-box` and has no text; chip is `z-index:5` |

## Final re-run
beat-check PASS (shift test: 12 times x 2 runs, 0 moved), layout-check PASS, text-check PASS (narrated numbers {1, 3}, dimension {3 x 3}, allow-list empty), look-check PASS, lint G5 PASS (0 WARN), selftest PASS (168 elements, 24 samples, 0 mismatches). Output: `checks-output.txt`. look.py G0 G2 G3 G6: NOT RUN (render is a later group); things to watch there: G2 (frames 0 to 8 are blank paper before the line-0 label enters), G6 (hops are 8 frames then hold; the ring cascade is 22 cells 1 frame apart, 22 frames of continuous change).
