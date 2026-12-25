# Taste rules for explainer scenes

<!-- CHANGED FOR EXPLAINERS: a condensed and rewritten form of the original skill's "what good is", "never ship", craft laws and gates. The measured numbers are the original's; the explainer-specific parts are marked (EXPLAINER). Evidence for the numbers lives in the original's references, carried here as motion.md, type.md, layout.md, world.md, slop.md, judgment.md and transitions.md. -->

A scene is a picture that **performs the mechanism the narration is explaining**, in step with the words. It is not a slide of bullet text and not a captioned diagram. The look (palette, type, the one accent and its meaning, the recurring props) is fixed per series in `<work>/look/look.json`; a scene never invents colours.

## What good is
1. **The viewer watches something happen.** The claim is performed, one specific case, with the real numbers from the narration. (EXPLAINER: the specific case is the narration's own worked example.)
2. **Every line of narration that explains something has something on screen that changes at that line.** The beat check fails a line with no beat. A line that only transitions ("so here is the question") may share the previous beat by range (`lines: [from, to]`).
3. **Every beat causes the next.** The object that was on screen becomes the next thing (the kernel that slid becomes the kernel that is counted); a cut means something.
4. **Emphasis is spent, not spread.** One lit thing per frame (the accent marks it); at most a quarter of the beats are "the point"; big needs small around it.
5. **Time breathes, and holds beat creep.** Hold before what matters. A picture that moves a little every frame is not alive, it is unreadable and unskippable: gate G6 fails it. An explainer holds on purpose between beats.
6. **One world.** One logic of light, material and drawing (the series' ground and props, its one accent: all from the series look, `look.json`), one frame clock, one blur grammar. (EXPLAINER, D59: the ground is derived per course; a background grid is only right when the course's data IS a grid, as in an image course; elsewhere a grid pattern is decoration, which the original lists as a slop tell.)
7. **Made with ambition at the one hero moment** (a 3D object is allowed, `hero3d` is kept in the runtime; no scene uses it yet).

## Never ship (delete the element; do not justify it)
1. Page chrome: a series or video name in a corner, tracked-caps labels, counters ("02 / 06"), timecodes, progress bars, corner brackets, scene labels, header/footer bars. (Gate G5, retuned: coordinates and numbers on a pixel grid and equations are content, see below.)
2. Deck layouts: a held left-aligned headline block with a bullet list or a sub-line, a kicker above a headline, "headline left, picture right". Gate G5 (D1, C7).
3. Generic web-component UI: rounded cards with a status dot and "label . value", a "Good morning" card, zinc greys.
4. Invented stats and proof. (EXPLAINER) Any number or formula on screen that is not in the segment's narration text or the scene's allow-list: the on-screen-text check fails it.
5. Slogan copy ("Not just X. It's Y.", triplets of one-word sentences).
6. A flat swatch ground per scene, or a small card on a void (a 0.3 W object for a 1 s read).
7. A pinned object (a pill at the same coordinates through three or more beats).
8. An end card held past the tail (G3, default 2.4 s here, the narration's own 1.6 s tail plus slack).
9. Self-certification: gates are quoted from the script output, never estimated; G1 and G4 are judged on the contact sheet and said so.
10. A film you did not look at. Every scene is looked at on its contact sheet at the beat onsets before it is called done.
11. (EXPLAINER, D55) Text that carries the explanation: a sentence on screen, a block of labels to read, or the narration printed. The narration is heard and subtitled; the screen shows the picture. `density-check.mjs` fails a run of more than 6 words, more than 15 words at once, and 5 consecutive narration words on screen.

## Craft laws (kept from the original; numbers measured on 53 pro films)
- **Land decelerates, leave accelerates.** Entries put most travel in the first 4 to 8 frames then a long tail, no bounce; median move about 10 frames (0.33 s); at most one visible spring per scene. Eases: `M.ease.softLand` (workhorse), `snapSettle`, `glide`, `accelExit`.
- **Almost nothing fades.** Things arrive by moving, cutting, unmasking or focusing. A fade is for one object, not for a scene.
- **Arrival decelerates from oversize** (a thing enters about 1.2 to 3.5 x and settles), nothing grows from zero.
- **Words move at speech rhythm.** Whole words 2 to 12 frames apart; no letter-by-letter typing except in a real input box.
- **Counters step per frame and land on the narrated number** (`M.count`); digits are tabular.
- **One focal point.** One hero per frame, at most three; frames are ground, light and depth, empty only for a designed breath of 0.6 to 1.5 s.
- **Every frame is a pure function of t.** `window.__seek(t)`; no `setTimeout`, `Math.random`, `Date` or CSS animation; run `Motion.selfTest` (`tools/scene/selftest-runtime.mjs`, and the runtime README).

## Retuned for explainers (EXPLAINER)
- **Numbers and formulas are content, not chrome.** A pixel grid that prints coordinates at its edges, an axis, a table, an equation: wrap it in `data-grid` or `data-eq` and gate G5 does not flag its edge labels. The exemption is refused for a lone label (rule X1), and every exemption used is printed.
- **Text sizes are for reading.** Narration-bearing text is at least 28 px at 1920 x 1080; the layout check fails anything smaller.
- **Digits on screen, words in the audio.** The script says "eleven by eleven"; the screen shows `11 × 11`. The on-screen-text check normalises the spoken form; see the check's stated limits.
- **A gate flag is logged as a real fault or a false alarm**, with the reason, in the scene's note. Do not silence a flag by deleting the check.

## Gates (a fail is fixed, never argued)
| Gate | Pass | Computed by |
|---|---|---|
| G0 render exists | decodes, not blank, picture changes (1 % of frames or more), length matches the window | `tools/scene/gates.py --expect <window s>` |
| G1 proof readable | text >= 28 px; the mechanism at a size a viewer can follow | the layout check (size) and your eye on the sheet |
| G2 no empty frame | no run of more than 3 flat frames | `gates.py` |
| G3 end hold | picture unchanged at the end for at most 2.4 s | `gates.py` (`--hold-warn`) |
| G4 one hero per frame | two panels only if one is at least twice the other's area or the camera moves between them | by eye on the sheet |
| G5 no page chrome | the rules in `tools/scene/lint.mjs` (retuned) | `tools/scene/lint.mjs` |
| G6 holds, not creep | no run of 0.8 s or more where the picture moves a little every frame | `gates.py` (new) |
