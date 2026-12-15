# Gate flags, look.py G0 G2 G3 G6 on the three rendered segments (stage 9d). PROTOTYPE - throwaway.
Run: `bash render/run-look.sh` (env -i, HOME = empty scratch dir, PATH = /opt/homebrew/bin:/usr/bin:/bin; the absorbed look.py is already drawtext-free). Raw outputs: render/look-m08s3-0N.txt, render/look/m08s3-0N/. Before-revision outputs: render/revision-9d/look-before/.

| segment | gate | flag | verdict | reason |
|---|---|---|---|---|
| 1 | G0 | none (40.10 s as expected) | pass | |
| 1 | G2 | flat run 0.00-0.13 s (4 frames of empty paper at the start of the film) | REAL, fixed (revision 1) | the opening kernel and slab began entering 18 frames before the line, so the first 4 frames were blank; they now start at frame 0; rerun: no run over 3 frames (1 short dip at 0.00 s ignored by the gate) |
| 1 | G3 | end hold 3.87 s > 2.40 | REAL by the gate, NOT fixed, open for the user | the last visual change is at 36.2 s; the 1.6 s silent tail is by design, so 2.3 s of the last line is spoken over a static picture. Fixing it means adding picture (a user-visible design change), not a defect repair |
| 1 | G6 | creep run 15.57-16.87 s | FALSE ALARM | strip look/m08s3-01/creep-strips.png: the 11 x 11 weight numbers fade in cell after cell, a counted reveal, each step a visible event; G6 measures mean luma change per frame and cannot tell a staged reveal from drift |
| 2 | G2 | flat run 0.00-0.33 s (10 frames of empty paper after the hard cut from segment 1) | REAL, fixed (revision 1) | the title entered 12 frames before the line (frame 9); it now starts at frame max(0, line - 40) = 0 |
| 2 | G3 | end hold 4.40 s > 2.40 | REAL by the gate, NOT fixed, open | last change at 31.0 s; 2.8 s of speech over a static picture after subtracting the 1.6 s tail |
| 2 | G6 | creep runs 2.67-4.27, 7.27-8.43, 22.43-23.40, 25.47-27.90 s | FALSE ALARM (all four) | creep-strips.png: the six setting slots cascading in, the stack boxes cascading in, the padding ring of cells appearing, the kernel's hops across the padded map with output cells filling: discrete staged events, not drift |
| 3 | G2 | none | pass | |
| 3 | G3 | end hold 5.73 s > 2.40 | REAL by the gate, NOT fixed, open | last change at about 30.9 s; 4.1 s of the last line is spoken over a static picture. Longest of the three; the segment's final comparison (stack vs single layer) resolves early |
| 3 | G6 | creep runs 2.87-3.67, 4.37-5.17, 10.67-11.80, 20.37-22.57, 31.87-32.70 s | FALSE ALARM (all five) | creep-strips.png: channel slabs filling with cells, the arrows and number maps drawing in, the signed bars growing then the ReLU gate, the 3 x 3 kernel cells counting in, the two-path diagram drawing; all staged reveals |
Counts: 15 findings in all (3 G3, 10 G6 creep runs in 3 segments (1+4+5), 2 G2 on the first pass, G0 none); real 2 G2 (fixed) + 3 G3 (open); false alarm 10 G6 runs (15 findings).
Suggestion for the absorbed look.py: G6 should look at WHERE the change is (a growing set of new cells or an object drawing in is a reveal, a whole-picture sub-pixel shift is drift); today it only reads mean luma and flags every cascade.
