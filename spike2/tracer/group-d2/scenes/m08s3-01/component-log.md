# Component log, segment m08s3-01 (PROTOTYPE - throwaway, spike/tracer-1)

Status per component: REUSED (from the absorbed copy or an earlier group), NEW (written here, and why the copy had none), ABANDONED (looked at, not used, with the reason). New components are separate files in `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/scenes/_components/` so segments 2 and 3 can load them; scene-only pieces are inline blocks in index.html marked with a comment.

## Reused
| Component | From | Used for |
|---|---|---|
| `Motion.film`, `M.enter`, `M.exit`, `M.kf`, `M.show`, `M.hide`, `M.words`, `M.cascade` | `wt/spike2/tracer/motionmaxed/runtime/motion.js` | every motion in the scene (entries decelerate with `softLand`, exits with `accelExit`, hops are `kf` tracks, the `whip` ease for the one long return) |
| `templates/scene.html` skeleton | `wt/spike2/tracer/motionmaxed/templates/scene.html` | head, paths, SCENE_BEATS block, selftest hook (rewritten body) |
| `Beats.use`, `B.f(id, offsetFrames)` | `wt/spike2/tracer/checks/scene-kit/beats.js` | all times; negative offsets for entries in the silence before a line |
| look classes `t-label t-body t-statement t-number cell kernel ghost slab accent` | `work/look/look.css` (generated from look.json) | all text and props; no colours of my own |
| `Motion.selfTest` via `selftest-runtime.mjs` | absorbed copy | seek-safety proof (PASS) |

## New (the copy had none; it is a motion runtime, not an explainer kit)
| Component | File | What it does / why new |
|---|---|---|
| Pixel grid | `_components/pixel-grid.js` `PixelGrid.build(parent, {id,left,top,cols,rows,cell,level,shade?})` | cols x rows cells of the look's `cell` class, fill from a level function, in a `data-grid` container. The copy has no grid-of-cells component; the look names "pixel grid" as a prop. Reusable for any later image or feature map. |
| Kernel window | `_components/kernel.js` `Kernel.build`, `Kernel.hops(M, sel, steps)`, `Kernel.sum`, `Kernel.fmt` | The amber n x n window with weights printed in rows, its hop path as `kf` tracks (hold, hop, hard cut), and the real sum of weight x pixel at a position. The copy has `M.kf` but no notion of a path of holds and hops; writing every `[frame, value]` pair by hand for 12 hops was the alternative. |
| Annotation arrow | `_components/annot.js` `Annot.arrow(parent, {id,x,y,len,dir,heads})` | A measuring arrow from divs (no svg, so the look-check sees only `var()` colours). Used 4 times here (stride, jump, reach across, reach down). |
| Output map, ruler, chips, reach squares, bars, intro slabs | inline in `index.html` (build block "BUILD" and the markup) | Scene-only compositions. Not extracted: used once each. The chip (paper plate with a border) and the bar (accent rectangle sized in px per weight) are the first things likely to repeat in segments 2 and 3 (weight tally); extract them if they are used again (D20). |

## Abandoned
| Component | Reason |
|---|---|
| `M.count` for the output numbers and weight bars | It steps through intermediate numbers; the look's rule says a counted value must not show an intermediate number the narration does not say. Output cells enter whole; the bars enter whole (their length IS the number). |
| `M.camera`, `M.dive`, `M.drift`, `M.snap` | The look wants holds, not creep, and the mechanism is a discrete hop, not a camera move. |
| `M.cut` | `M.show` / `M.hide` per element say the same and read better at the call site. |
| `M.hero3d` | Kept for the later A/B only (D16); not used here. |
| `.ch-r/.ch-g/.ch-b`, `.eq` | Nothing in this segment is a colour channel or a formula. |
| Look prop "weight tally" (a big number counting weights) | Replaced by two bars drawn to scale (121 and 45 weights). A number would need to be narrated; the narration says only "for less". |
