# Gate flags, segment m08s3-03 (PROTOTYPE - throwaway, spike/tracer-1)

Every flag from every gate, real or false alarm, with the reason. Order of events.

## Draft 1 (first build, written after the storyboard)
| Gate | Flag | Verdict | Reason / action |
|---|---|---|---|
| beat-check (4 line beats, 28 sub-beats, shift test) | PASS on the first run; no B6 (every declared beat used), no B8/B9 | n/a | nothing to log; word 22 of line 0 (untimed) was avoided by taking its neighbour 21 as the colour sub-beat |
| layout-check default samples (8) | PASS | n/a | |
| layout-check dense (72 samples, 0.3 s + 0.5 s steps) | OCCLUDED x2 at t = 0.3 s: the captions "stride" and "padding" of the leaving column painted over by the out-stack sheet (`#out2`) at 5 of 5 test points | **real** | the first draft grew the group while the six slots were still leaving: for a few frames the picture was wrong (a sheet drawn over text). The slots now leave first (1 frame apart, 7 frames each) and the group grows from frame 12 |
| text-check | PASS (narrated numbers {0, 1}, allow-list 1) | n/a | the allow-list entry for `3 × 3` (the seam frame, source T03) is needed: removing it in a throwaway copy gave FAIL N1 and N2 on `#lg1` at t = 0 to 0.2 s, so the check does catch the repeated frame (a real catch, logged) |
| look-check | PASS (look.css current, 0 faults; the `color-mix(... var(--ch-x) ...)` tints and `var(--px-N)` fills in script strings are tokens, no L4 fault) | n/a | |
| lint G5 | PASS, 0 WARN (the D1 deck-layout rule that fired in segments 1 and 2 did not fire: nothing is left-anchored and held) | n/a | |
| selftest | PASS (seek-safe) | n/a | |

## Look (first look at 4 onset stills, the final hold, 28 sub-beat stills) -> revision 1
| Source | Flag | Verdict | Action |
|---|---|---|---|
| eyes | the front sheet's pixel pattern was vertical stripes (`lvl` hash degenerate for i = 2: `r * 4 % 4 = 0`) | real | hash replaced (`r*7 + c*5 + r*c*k + ...`); the three maps now differ |
| eyes | line 2: the kernel, weights and bias were small in a large empty frame | real | the group is scaled 1.35 about its centre by a static wrapper (`#kg`, never tweened) |
| eyes | onset frame (+0.5 s) of line 1 was one slab, of line 2 an empty kernel | real | line 1: slab and the two zero lines land as the line starts (offsets -10, -4 on `L1`); line 2: the kernel lands before the line and the nine weight cells start at "count" (word 2) instead of "weights" (word 3) |
| eyes | line 3 onset: only the stack lane (the same lane the line is about) | **kept**, not fixed | the lane is the first thing the line names; anything else would show words that are not said yet. Flagged for the user's eye |
| layout-check, text-check, beat-check, look-check after the revision | PASS | n/a | |

## Final re-run
beat-check PASS (shift test: 8 times x 2 runs, 0 moved), layout-check PASS (default and 72-sample sweep, no OCCLUDED, no VEILED), text-check PASS, look-check PASS, lint G5 PASS (0 WARN), selftest PASS. Output: `checks-output.txt`. look.py G0 G2 G3 G6: NOT RUN (render is a later group). Things to watch there: G2 (frame 0 is the seam frame, not blank: no G2 risk expected), G6 (line 1's eight bars cascade 3 frames apart and the right chart 2 frames apart: about 40 frames of continuous change; the nine weight cells 4 frames apart), the group's 16-frame growth at the start (a camera move that holds).
