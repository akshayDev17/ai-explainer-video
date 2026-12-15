# motionmaxed (absorbed copy)

PROTOTYPE - throwaway (spike/tracer-1). <!-- CHANGED FOR EXPLAINERS: this README is new. -->

The parts of the motionmaxxing skill (Tejas Makwana, Apache-2.0, see `LICENSE` and `NOTICE`) that a free-HTML explainer scene needs,
made independent of the installed skill (decisions D3, D15, D16).

| Path | What | Status |
|---|---|---|
| `runtime/motion.js`, `fonts.css`, `fonts/`, `vendor/gsap.min.js` | seek-safe GSAP runtime: `Motion.film()`, `window.__seek(t)`, eases, `enter/exit/words/count/camera/...`, `Motion.selfTest` | verbatim |
| `runtime/hero3d/` | Three.js hero object (`M.hero3d`), kept for the later 3D-versus-flat A/B | kept, not built |
| `runtime/README.md` | the runtime API | edited (phone kit removed) |
| `scripts/lint.mjs` | gate G5, page chrome | retuned (`data-grid`, `data-eq`, rule X1, C3 and C4 only in chrome zones) |
| `scripts/look.py` | gates G0, G2, G3, G6 on a rendered file | no timecodes, G6 holds-not-creep, explainer defaults |
| `scripts/_cdp.mjs` | zero-dependency Chrome DevTools helper used by `lint.mjs` and the explainer checks | comment only |
| `references/` | motion, type, layout, transitions, world, slop, judgment | original craft text, brand and generated-image parts removed |
| `taste-rules.md` | one page: what good is, never ship, gates | rewritten for explainers |
| `templates/scene.html` | the starting scene | new |
| `examples/selftest`, `examples/3d-hero` | runtime regression page; 3D example | verbatim |

Run the runtime regression: `node ../selftest-runtime.mjs` (must print `SELFTEST PASS`).
Run the lint: `node scripts/lint.mjs <scene>/index.html [--times 1,2,3]` (exit 1 on a hard fail).
Run the render gates on a rendered video: `python3 scripts/look.py <file.mp4> --out <dir> --expect <window seconds>`.
Proofs: `../absorb-proof.sh` (the copy names nothing of the installed skill or of the tools left out) and `../verify-copy.sh` (every changed file is marked).
