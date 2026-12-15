# PROTOTYPE - throwaway. Spike: `html` host for the coursework window renderer

Branch `spike/html-host` (from `origin/main` c9797a0). Machine: Apple M4 Pro, 12 CPUs (`sysctl hw.ncpu`), macOS 25.5. Background load from other apps (VS Code, Claude) was 2-5 on 12 cores (`uptime`); every timed render ran with none of my own jobs alongside it (only file edits and short greps during runs 31/34/35). Inputs: `scenes/s0/index.html` of M1 part 1 (91.17 s, 2735 frames at 30 fps, 1920x1080, `window.NARRATION` from `beats.js`).

Files: `host-html.html` (the host), `render-html.mjs` (trimmed copy of `tools/render.mjs`), `frame-dedup-dom.mjs` (copy of `tools/frame-dedup.mjs` with a DOM probe), `cmp.mjs` (PNG compare via ffmpeg), `bench.sh` (wraps a command in `tools/stamp.mjs begin/end`), `make-holds.py` + `s0-holds/` (Q2 copy), `hero/` (Q4), `hero-bench.sh`, `evidence/` (raw logs, `timing.jsonl`). Nothing under `skills/` or the motionmaxxing skill was edited; `runtime/` in `s0-holds` and `hero` are symlinks to `~/.claude/skills/motionmaxxing/runtime`.

Chromium used by each path (matters for frame identity):
- motionmaxxing `render.mjs`: system **Google Chrome 159.0.8154.59**, `--headless=new`, GPU on (WebGL = `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`), `--force-color-profile=srgb`, no `--disable-gpu` (`scripts/_cdp.mjs:96-104`).
- coursework path (`tools/chromium.mjs`): Playwright **chrome-headless-shell 1248** = "Google Chrome for Testing 156.0.8078.4", `--headless --disable-gpu ...` (`tools/render.mjs:86-90`); WebGL = `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device ...))`, i.e. software.

## 1. Host adapter

**Built:** `host-html.html?film=<file URL>&t0=<window start s>`: loads the film in a 1920x1080 same-origin-flagged iframe, waits for `document.fonts.ready`, image decode and `window.__ready` (needed for hero3d), then exposes `window.VIDEO_META = {width,height,fps,total:__duration}` and `window.renderAt(t) = __seek(t - t0)` plus two dedup hooks (`__probeExpr`, `__blindSpots`). Units: `Motion.film`'s `__seek(t)` takes **seconds**, not frames (`runtime/motion.js:547` calls `__seek(f / fps)`; the film maps to frame `floor(t*fps+1e-6)`), so no frame conversion was needed; the window renderer passes absolute timeline seconds (`tStart + i/fps`), so the host subtracts `t0` (the window start passed in the URL; 0 for s0). `renderAt` is async and waits two `requestAnimationFrame`s (see Q6 item 4: required).

**Full render through the host:** `node render-html.mjs --film scenes/s0/index.html --range 0,91.17 --outdir ... --name s0` -> 2735 frames, `ffprobe`: 91.166667 s, 2735 frames (identical to motionmaxxing's own `s0.mp4`: 91.166667 s / 2735).

**Stills comparison (42 frames, t = 1.0, 3.2 ... 89.0 and 91.1 s, 0.1 s grid, lossless PNG; list in `times.txt`):**
```
node ~/.claude/skills/motionmaxxing/scripts/render.mjs scenes/s0/index.html --still $(cat times.txt) /tmp/hh/mm
node render-html.mjs --film scenes/s0/index.html --shots $(cat times.txt) --shot-dir DIR --chrome system|playwright   [HH_FLAGS="..."]
node cmp.mjs /tmp/hh/mm DIR      # ffmpeg psnr filter; identical = psnr inf
```
| host path | Chrome / flags | pixel-identical of 42 | the rest |
|---|---|---|---|
| noise floor: motionmaxxing rendered twice | system Chrome 159, mm flags | **31/42** | 11 differ, PSNR 77.4-102.3 dB (mean 90.0), mean abs diff <= 0.0008/255 (GPU rasteriser nondeterminism) |
| **host, system Chrome 159, motionmaxxing flags** | same as mm | **31/42** | 11 differ, PSNR 77.4-102.3 dB (mean 89.9), mad <= 0.0008: indistinguishable from the noise floor |
| host, system Chrome 159, coursework flags (`--disable-gpu ...`) | 159, software | 0/42 | PSNR 38.2-53.8 dB (mean 48.0), mean abs diff 0.26-0.79/255 (mean 0.43) |
| host, Playwright headless-shell 156, coursework flags | 156, software | 0/42 | identical numbers to the line above (38.2-53.8 dB): Chrome 156 vs 159 made **no** measurable difference |
| host, Playwright headless-shell 156, motionmaxxing flags | 156 | 0/42 | identical to the coursework-flag numbers (headless-shell ignores the GPU/colour flags: it always software-rasterises) |
Bisect (system Chrome, mm flags + one coursework flag): `--disable-gpu` alone -> 0/42, 48.0 dB; `--disable-lcd-text`, `--font-render-hinting=none`, `--force-device-scale-factor=1` each alone -> unchanged (30-31/42). So frame identity is decided by **GPU vs software rasterisation**, not by Chrome version or font flags.

**Failed / found on the way:** (1) my first stills used a synchronous `renderAt`; a sequential settle test (`--settle`, t = 2.5..4.5 s, 60 frames) showed the first screenshot after a seek differs from the settled one on **15/60** frames (`evidence/settle.txt`), so the host must await two rAFs (done). (2) A copy of the film's smear filter lives in a body-level `<svg><defs>` outside `#main` (see Q2).

**Verdict:** the adapter is ~25 lines and lossless on identical Chrome flags (31/42 identical = the renderer's own noise floor, the rest >= 77 dB); but the coursework flag set (`--disable-gpu`) renders every frame ~48 dB away from motionmaxxing's, so one flag set must be chosen per film.

## 2. Frame skipping on DOM pages

**Probe built** (`host-html.html __probeExpr` + `frame-dedup-dom.mjs`): FNV-1a hash of `outerHTML` of every non-`<script>` child of the film's `<body>`; inline styles carry GSAP transforms, opacity, filter, CSS vars (`--b`, `--c`, `--n`), text. Gate: plain capture from frame 0 if the film has any `<canvas>`, `<video>` or CSS/web animation; real-screenshot audit every 30 frames (unchanged from `tools/frame-dedup.mjs`).

**What it missed (found by the audit, then fixed):** the runtime puts the smear `feGaussianBlur` filter in `<svg aria-hidden><defs>` appended to `document.body` (`motion.js:228`), outside `#main`; hashing `#main` only made frames with a changing blur look unchanged ("audit mismatch" -> `dedup off from 90`, both early runs, t = 3.0 s). Hashing body children fixed it: 91 audits, 0 mismatches. Still blind to: `<canvas>`/WebGL (gate -> plain capture), `<video>`, CSS animations/transitions (gate), `:hover`/scroll/focus state, anything changed through a stylesheet rule edit, `input.value` properties, and pseudo-element content driven by a CSS counter changing without an attribute (`s2` `.cnt::after counter(n)` works only because `--n` is in the inline style).

**Numbers (headless-shell, PNG, coursework flags, stats from `[dedup]` lines in `evidence/run-s0-*.log`):**

| film | screenshots / frames | reuse | distinct DOM states | audits (mismatch) | capture wall | stage wall (stamp, incl. encode ~14 s) |
|---|---|---|---|---|---|---|
| s0 as built | **2633 / 2735** | **3.7 %** | 2632 | 91 (0) | 580.3 s | 595.0 s |
| s0 with creep drifts held | **2383 / 2735** | **12.9 %** | 2381 | 91 (0) | 525.3 s | 538.3 s |

Ceiling check without screenshots (`--probe-only`, seek + hash every frame, ~36 ms each, 99 s): as built 102/2735 unchanged = 3.7 %, holds 352/2735 = 12.9 %: the reuse is bounded by DOM change, not by the dedup. Unchanged-% per 10-s bucket, as built: `0s:0 10s:0 20s:0 30s:0 40s:0 50s:16 60s:9 70s:8 80s:0 90s:0`; holds: `0s:0 ... 40s:0 50s:18 60s:29 70s:25 80s:37 90s:71` (`evidence/probe-only.log`).

**The holds copy** (`make-holds.py` -> `s0-holds/index.html`): 13 `'cruise'` camera keys set to the previous pose, plus the slow pushes on camB (line 2), camE tail, camF (report slip), camG tail, the final push to the last frame, and `M.drift('#tileRow')` removed; kept: the whip, the dives, the pull-outs/pushes that land on a spoken noun. Result: 12.9 % vs 3.7 %. **Why so low:** s0 is moving everywhere for reasons other than creep (belt `tape` slides at 2.6 px/f in scene A, `M.enter` smears, counters, 12-stamp cascades, the whole 0-50 s window is 0 % unchanged even with holds). The "99.7 % on a held card" case from the coursework skill does not describe motion-graphics scenes; expect <15 % reuse on `html` host pages unless the scene is designed with holds. Dedup is correct, just not the lever here.

**Verdict:** a DOM probe works with 0 audit mismatches once it covers the body-level defs; it saves 3.7 % (12.9 % with holds) of screenshots on s0, i.e. ~0 wall-clock. The speed lever is the cost per screenshot (Q3), not skipping.

## 3. Baseline metric (wall-clock around each stage with `tools/stamp.mjs`)

Each run is wrapped by `bench.sh <ledger> <id> <note> <cmd>` = `node tools/stamp.mjs begin|end --out /tmp/hh/ledger --video <id> --stage 7`; ledger copy: `evidence/timing.jsonl`. Ran alone (no concurrent renders), 12 CPUs, M4 Pro.

| stage (stamp row) | wall seconds | finished video per wall-minute |
|---|---|---|
| (a) motionmaxxing own full render of s0 (`render.mjs index.html out.mp4`, jpeg q92 transport, system Chrome 159 GPU), video 31 | **203.7 s** | **26.9 s/min** (91.17 s / 203.7 s = 0.45x real time; it logged 13.5 fps) |
| (b) window renderer + html host + dedup, s0 as built (headless-shell, PNG), video 34 | **595.0 s** (capture 580.3 + ffmpeg encode 13.4 + start-up) | **9.2 s/min** |
| (b') same, s0 with creep holds, video 35 | **538.3 s** | **10.2 s/min** |
| superseded runs (kept in the ledger): video 32 = 522 s and 33 = 524.3 s, same renderer before the settle fix (stale frames) and with the narrower probe (dedup switched off at frame 90) | | |

Breakdown inside (b) (`ms seek/hash/shot/audit` = 68,290 / 1,659 / 494,754 / 15,466): seek+2 rAF 25 ms/frame, hash 0.6 ms/frame, **screenshot 188 ms each** (84 % of the time), audit 15 s. Same stages inside (b'): 70,206 / 1,790 / 438,017 / 15,060 ms.

Reading: the coursework path is **2.9x slower** than motionmaxxing's own renderer on the same film. Not dedup (it only saved 3.7 %) and not the host (36 ms/frame); it is the capture: PNG screenshots from a software-rasterising headless shell at ~188-224 ms each vs jpeg from a GPU Chrome at ~74 ms (mm own render of the 120-frame hero film: 9.5 s = 79 ms/frame vs 191 ms/frame for my host with GPU Chrome and PNG; both `evidence/hero.log` and Q4). Not measured: the same film with `format:'jpeg'` in the coursework loop. **Tokens per finished minute: left for the caller.**

**Verdict:** baseline = 26.9 s/min for motionmaxxing's renderer, 9.2 s/min for the coursework renderer through the host on s0 as built.

## 4. 3D hero cost (4 s = 120 frames, 1920x1080)

`hero/hero3d.html`: `M.hero3d` with a custom `build` (rounded plate extruded 0.5 deep with bevel, 48-segment bore hole, 4 bolts, `MeshStandardMaterial` metal, studio env, MSAA default, no bloom/DOF) turning in over 2 s, camera push, one headline. `hero/flat.html`: the same housing as CSS divs, GSAP rotation/scale, same headline. Both run through the host with `--no-dedup` (hero is a `<canvas>`, the gate would force it anyway). Command: `./hero-bench.sh` (`evidence/hero.log`); mm's own renderer: `node .../render.mjs hero/<f>.html out.mp4`.

| mode | scene | ms / frame (seek + screenshot loop) | fps | seek only | WebGL renderer |
|---|---|---|---|---|---|
| coursework: headless-shell, `--disable-gpu` | hero3d | **256** (30.7 s / 120) | 3.9 | 43 ms | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0)...)` **SwiftShader** |
| coursework: headless-shell, `--disable-gpu` | flat | 250 (30.0 s / 120) | 4.0 | 26 ms | same |
| system Chrome 159, mm flags (GPU) | hero3d | **193** (23.2 s / 120) | 5.2 | 25 ms | `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)` **GPU** |
| system Chrome 159, mm flags (GPU) | flat | 191 (22.9 s / 120) | 5.2 | 26 ms | same |
| motionmaxxing own `render.mjs` (jpeg, GPU) | hero3d / flat | 79 / 81 (9.48 s / 9.67 s wall, incl. start-up) | 12.7 / 12.4 | | GPU |

**Multiplier hero vs flat: 1.02x (SwiftShader), 1.01x (GPU), 0.98x (mm own render): no measurable cost** for this hero (MSAA, no post). The seek alone is 1.65x on SwiftShader (43 vs 26 ms) and 1.0x on GPU; both vanish behind the ~190-225 ms PNG screenshot. A heavier hero (bloom + DOF, README says 7 fps on Apple GPU) would show a multiplier; not tested.
**Determinism:** the same frames rendered in a fresh session in the opposite seek order: **2/2 pixel-identical** for hero3d and flat, in both SwiftShader and GPU modes (`determinism` lines in `evidence/hero.log`). One image check of t = 2.5 s: both scenes draw (`/tmp/hh/hero_vs_flat.png`, not committed).
**Caveats:** the 42-still test in Q1 shows GPU mode is *not* run-to-run identical on the s0 DOM (31/42); the 2-frame hero test is too small to promise otherwise. README: pin one GL mode per film.

**Verdict:** hero3d costs ~0 extra at 4 s on this machine in either GL mode (3.9 fps SwiftShader, 5.2 fps GPU through the PNG loop); the multiplier is 1.0x.


## 5. Repeating components (first component-kit candidates)

Counts are `grep -o -E` hits in each scene's built `index.html` (s0 659 lines, s1 700, s1b 663, s2 726; s1b is built from `index.src.html`+`rest.js` and s2 from `src/*.js`+`head.html`, so `index.html` is the single comparable artefact; `beats.js` is the same copy of `work/beats.js` in all four). Commands: the `c "<regex>" "<name>"` loop in this section's "Commands".

| # | Component | s0 | s1 | s1b | s2 | Variations (one line) |
|---|---|---|---|---|---|---|
| 1 | Line-anchor helper (frame/second at fraction of a spoken line) | `f(i,frac,d)` + `at()`: def 2, calls 197 | `at(i,fr)` def 1, calls 276 | `at()`+`fr(i,frac)` def 2; anchor calls 130 (`fr(i,frac)`; `at(` used directly once) | `A(i,k)` def 1, calls 418 | Same idea in 4 spellings (`f`/`at`/`at+fr`/`A`); s0 returns frames and also seconds, s1 returns frames only, s1b names the frame helper `fr` which collides with the fraction helper in s1/s2 |
| 2 | Camera layer + keyframe helper | `ctr(P,s)` def 1, 61 calls; 8 `M.camera` | `cam(sel,list)`+`camKeys` 6 calls | `CAM(sel,keys)` def 1 (throws on non-increasing keys), 8 calls | `camera(target,list,origin)` 14 calls | All wrap `M.camera`; only s0 has the "centre world point P at scale s" form `ctr`, s1b adds a monotonic-frame assert, s2 sorts keys; `.cam{position:absolute;inset:0}` CSS is defined in all 4 |
| 3 | Housing drawing (rim, groove, bore, 4 bolts, optional scratch) | `partHTML(i,{scratch,stamp,acc,id})` 8 uses, `.part` | none (s1 is symbolic: rays, metal strip) | `housing(host)` 1 def, `.part` CSS ref 1, scratch refs 6 | `housing(parent,x,y,o)` 6 calls, `.part` CSS 18 scratch refs | Same 5 child divs copy-pasted three times; s0 varies position of the scratch by `hash(i)`, s2/s1b draw it at 2.2x scale at fixed 924x660; s0 adds a `PASS` stamp variant |
| 4 | Fraction / equation CSS (`.fr` stacked num/den, `.eq`, italic `.v` variable, `.tm` token) | `.eq` 4, `.v` 4, no `.fr` | `fr(n,d)` 22 calls, `.eq` 2, `.v` 1, `.tm` 3 | no helper: 3 hand-written `<span class="fr">` in HTML, `.eq` 30, `.v` 11, `.tm` 29 | `fr(n,d)` 11 calls, `.eq` 6 | The `.fr` CSS rule (inline-flex column, 0.055-0.06em bar) is near-identical in s1, s1b, s2 (margin 0.1/0.12em, padding .12/.14em, line-height 1.05/1.0/1.08 differ); s1 and s2 have a `fr(n,d)` helper (s2 wraps each half in a `<span>`, s1 does not), s1b writes the markup by hand |
| 5 | Dimension line / bracket | `.dimline` divs, 11 refs (hand-placed in HTML) | `BV/BH` helpers (`.bv`,`.bh`) | `wBracket` (SVG path in world coords, 9 calls) | `bracket`/`bracketV` (div ticks, 22 calls) | 4 different implementations of "line with end ticks": absolute divs, 2 div helpers, SVG path; s1b's is the only one that lives inside the camera and counter-scales stroke by 1/s |
| 6 | Callout / text label | `.t` 38 elements by hand | `T(id,x,y,html,o)` 65 calls | `wLabel` 9 calls, `.t` 31 | `tx(parent,html,o)` 91 calls | `.t{position:absolute;white-space:pre}` in all 4; helper signature differs (`T`/`tx`/`wLabel`); s1b's counter-scales with the camera so text stays crisp |
| 7 | Pixel grid / cell lattice | JS-built `.cell/.col` (22x10, numbers inside, `data-ui="pixel-values"`), `.mc` 4x4 mini grid | none | `.gridpx` + generated rows (loops at px 1223/1056) | `.grid` via CSS `background-size:22px 22px` (3), `.pcell/.cellB/.cellD` | s0 = real DOM cells with numbers, s2 = CSS gradient lattice with a few real cells, s1b = generated SVG/HTML rows |
| 8 | Ring / highlight circle | `#ring`, `#friRing` (1 each) | `RG(id,cx,cy,r)` helper, `.ring` | `.ring` 1 | `.spot/.spotdot` | same 5 px ink circle; only s1 has a helper |
| 9 | Seed hash for deterministic "randomness" | `hash(n)` def 1, 13 uses | 0 | 0 | 0 | single occurrence so far; small |
| 10 | Count-up / cascade / enter / show / cut idioms (not components, usage volume) | `M.enter` 85, `M.count/kf` 20, `M.cut` 8 | `M.show` 34, `M.count/kf` 46 | `M.show` 29, `M.enter` 24 | `M.count/kf` 26, `M.cut` 11 | These are runtime calls already; the kit should only wrap the **combos** (word-by-word equation reveal, count + label) |
| 11 | Scene/bench ground (`.scene`, `.paper`, `.bench` brush gradient, `--paper/--ink/--accent` tokens) | defined | defined (no `.bench`) | defined | defined | `.scene .cam .paper .t .w3` (9 classes) are the ONLY CSS class names defined in all 4 scenes: the shared base is tiny, so the kit is mostly helpers, not CSS |

Honest notes: (a) no scene shares code today; every repeat is copy-paste with drift. (b) Highest value first: line-anchor helper (4 spellings, 130-418 calls per scene), fraction/equation helper (3 scenes: `fr` 22/hand-written 3/11 calls, `.eq` 4/2/30/6), housing drawing (3 scenes), dimension bracket (4 implementations), text callout (3 helpers). (c) Name collision to avoid: `fr` is "frame at fraction of a line" in s1b (130 calls) and "fraction markup" in s1/s2 (22 and 11 calls); in my grep table the `fr(` row is therefore mixed for s1b.

Commands: `grep -o -E "<regex>" scenes/<s>/index.html | wc -l` per scene and component; selectors listed with `sed -n '/<style>/,/<\/style>/p' index.html | grep -o '^\.[A-Za-z0-9_-]*'`; shared class names via `/tmp/hh/classes.mjs` (9 classes in >=3 of 4 scenes: `w3 scene cam paper t bench part v fr`).

## 6. Fit with the shared library (what from motionmaxxing does NOT fit)

Verdict key: BLOCKER = the merged skill cannot ship without resolving it; ADAPTER = small shim/decision; FINE = works as is.

| # | Item | Evidence | Verdict |
|---|---|---|---|
| 1 | **Which Chrome** | mm `scripts/_cdp.mjs:25-34` `findChrome()` = `$CHROME_PATH`, else `/Applications/Google Chrome.app`, Chromium, Canary, `/usr/bin/google-chrome`...; coursework `tools/chromium.mjs:8-33` = `$CHROME_BIN`, else Playwright cache `chromium_headless_shell-*` (`~/Library/Caches/ms-playwright`). Two env var names, two binaries. This machine has both: Chrome 159.0.8154.59 vs headless-shell `chromium_headless_shell-1248`. | ADAPTER (one resolver, pick one binary for the whole film; see Q1: the binary matters less than the flags) |
| 2 | **GPU / flags change pixels** | mm `_cdp.mjs:96-104` launches `--headless=new --force-color-profile=srgb --enable-unsafe-swiftshader --ignore-gpu-blocklist`, no `--disable-gpu`; coursework `render.mjs:86-90` and `debug-page.mjs:19`, `thumbnail.mjs:200` use `--headless --disable-gpu --no-sandbox --disable-lcd-text --font-render-hinting=none`. Same page, same Chrome 159, only `--disable-gpu` toggled: 0/42 pixel-identical, PSNR 38.2-53.8 dB (Q1). Mixed flags inside one film = visible seams (mm README "GPU vs SwiftShader": pin ONE mode per film). | ADAPTER, but a decision: the html host must use the same flag set as every other segment in a video, and WebGL scenes must use the same mode for the whole film (Q4) |
| 3 | **CDP port / profile** | mm `_cdp.mjs:96` `--remote-debugging-port=0` + temp `--user-data-dir` (parallel-safe); coursework `render.mjs:30,90` fixed port 9333 (`assemble.mjs:23-28` asserts the port free before segment one: two concurrent assemblies share it). My host driver reused port 9344 and a temp profile; leftover profile dir made `rmSync` throw `ENOTEMPTY` (first run lost its stats line). | FINE after taking mm's port 0 + temp profile; add retry on profile cleanup |
| 4 | **Frame timing contract** | Coursework `render.mjs` shoot = `Runtime.evaluate("window.renderAt(t)")` then immediate `Page.captureScreenshot` (no `awaitPromise`, no rAF wait). mm `render.mjs` `__mdFrame` (`render.mjs:~75-95`) awaits 2 x requestAnimationFrame after every seek. Measured on s0 (t=2.5..4.5 s, sequential, headless-shell): the first screenshot after a seek differs from the settled one on **15 of 60** frames (`/tmp/hh/settle.txt`; the second screenshot always equals the settled one). That is also what tripped the dedup audit at frame 90 on both early runs. | BLOCKER-class bug if ignored, one-line fix: `renderAt` must be awaitable and the loop must pass `awaitPromise:true` (my driver does; `tools/render.mjs` and `frame-dedup.mjs` `evaluate` need the same) |
| 5 | **Page contract** | coursework hosts expose `window.renderAt(t, svg, timeline)` (`src/scene-svg.html:17,42`) and `window.VIDEO_META` (`:43`); mm film exposes `__seek`, `__duration`, `__timelines`, `__ready` (`runtime/motion.js:119`). My `host-html.html` bridges them in ~25 lines (Q1). Units: `__seek(t)` takes SECONDS (`motion.js:547`: `__seek(f / fps)`), the film clock starts at the window start, so host does `__seek(t - t0)`. | FINE (adapter written) |
| 6 | **Scene input: timeline** | mm films are self-contained; time anchors come from `sync.mjs` -> `beats.json` (`SKILL.md:98`) or hard-coded frames. s0 instead reads `window.NARRATION` from `beats.js`, a copy of `work/beats.js` (segments[].t0/windowStart/lines[].start/end), generated from the coursework `timeline.json`/`lines.refined.json`. s0 `NOTE.md` states "Every beat in the code is `f(lineIdx, frac)` read from `window.NARRATION` (no bare seconds)". So narration timing already reaches HTML scenes by the coursework path. | FINE; stage 5/6 must emit `beats.js` per window (it exists today as `work/beats.js`) |
| 7 | **events.json vs timeline** | mm `render.mjs` writes `<out>.events.json` = `[{t,frame,type,label}]` where label is a DOM selector (`#sA`, `#plFt`); s0: 297 events. Used by `look.py` for authoritative cut times and by `sync.mjs` for sound. Coursework has no equivalent: its `timeline.json` has `windows{key:{start,end,dur}}`, `segments[]` and the stamp ledger `timing.jsonl`; assemble muxes ONE narration wav. | ADAPTER: events are optional extras (cut times for the look gate); the coursework mux ignores them. Do not make them a required artefact |
| 8 | **ffmpeg** | `ffmpeg -filters` here: `drawtext` count 0; `tmix tile signalstats freezedetect scdet` present (5). `ffmpeg -vf drawtext=...` -> `No such filter: 'drawtext'`. mm `look.py:78-81,444,515,520` builds `drawtext` into its contact-sheet filters whenever a system font exists (`look.py:48-49`: Menlo.ttc exists here) -> the contact sheet step fails on this machine; per the user's notes the workaround is a scratch copy without timecodes. mm `render.mjs` shutter path uses `format=gbrp16le,tmix=...` (supported). Coursework encode path (`render.mjs:~160`) uses only `libx264/aac/apad` (works). | ADAPTER: the merged look gate must not depend on drawtext (draw timecodes in the host or skip them); shutter/grain are fine |
| 9 | **$SKILL paths / providers.sh** | mm `SKILL.md` uses `$SKILL/scripts/...` 18 times (`:75,81,82,97,98,103,107-119`) and `providers.sh` (`:75`) to detect Chrome, ffmpeg, HyperFrames, ElevenLabs, Codex image gen. Coursework tools use paths relative to the skill root (`node tools/stamp.mjs`, `render.mjs:ROOT`) and `env.mjs` `requireNode/requireCmd`. | ADAPTER: pick the coursework convention (`tools/` relative to the skill root); drop `providers.sh`, ElevenLabs `voice.py`, `imagegen.py`, `brand.mjs` (they serve brand-from-URL films, not coursework) |
| 10 | **Runtime copy per scene** | Every scene folder carries its own copy of `runtime/` = 3.6 MB (`du`: s0/s1/s1b/s2 each 3.6M; 3.1 MB of it is `hero3d`). 4 scenes = 14.4 MB duplicated per video, and `fonts.css` relative paths force the copy. | ADAPTER: one runtime per video (or per skill) referenced by relative path/`<base>`; hero3d only when a scene uses it |
| 11 | **Fonts** | mm runtime ships Inter variable (OFL) via `runtime/fonts.css` (`runtime/fonts` 348K); coursework SVG hosts use system `"Helvetica Neue"` (`src/scene-svg.html:10`). The `html` host must wait for `document.fonts.ready` (my host does; mm render does the same). Variable-font weights beyond what `fonts.css` declares fall back silently. | FINE (bundle Inter with the runtime; keep the wait) |
| 12 | **Gates: mm vs coursework** | mm `lint.mjs` (G5 "no page chrome": C1-C7, D1, P1, T1, V1-V5; drives its own Chrome via `_cdp.mjs`, seeks with `__seek`, samples clamp(1.5 x dur, 12, 36) times) and `look.py` (G0 length, G2 flat frames, G3 ending; wants `--expect <s>`; stills/sheets via drawtext). Coursework: `pacing-check.mjs` (dwell/readability model over the declarative `scenes/<key>.js`, `--scene ...js --timeline ...`), `onset-audit.mjs` (reads `scenes/*.js` first-visual offsets), `script-check`, `verify-audio`, `timing-report`. The coursework scene checks read the declarative scene JS, so they do not see an html film at all; mm gates see html but know nothing about line timing. s0 `NOTE.md` shows the mm gates were run by hand (G5 PASS; G0/G2/G3 on a half-scale draft). | ADAPTER (largest): new html-host equivalents of pacing/onset (derive first-visual and dwell from `window.__events` + `beats.js`), keep lint.mjs as the chrome gate, run both through the stamp ledger |
| 13 | **Stamp stages** | `stamp.mjs:31` `STAGES = {3,4,4b,5,6,6b,7,8}`; mm work has no stage ids. I wrapped each run as stage 7 with a distinct `--video` id and a note. | FINE (add a stage id per scene-lane step if the merged skill wants per-step rows) |
| 14 | **Audio** | mm owns voice/sfx/music mixing (`voice.py`, `mix.py`, ElevenLabs key); coursework has measured Gemini TTS + one mux (`assemble.mjs`). s0 is a SILENT picture clip; mm `render.mjs --audio` is not needed. | FINE: html host renders silent segments, assemble muxes once |

## What the real skill must do differently (from this spike)

1. **One Chrome, one flag set, per film.** Choose GPU Chrome (`--headless=new`, no `--disable-gpu`) or the Playwright shell for every segment and every host; `--disable-gpu` alone moves every pixel (48 dB) and WebGL scenes need the same GL mode across the film (Q1, Q4, Q6 items 1-2).
2. **Make `renderAt` awaitable and pass `awaitPromise:true`** in the shared loop (and wait two rAFs after the seek), otherwise ~25 % of sequential html frames are stale (15/60) and the dedup audit fires (Q6 item 4).
3. **Dedup probe = every non-script child of `<body>`, plus a gate for canvas/video/animations** (the runtime's smear defs live outside `#main`). Keep the 30-frame audit; it caught the miss on its own. Do not sell dedup for html scenes: reuse was 3.7 % (12.9 % with holds); design holds in, but the lever is capture cost.
4. **Cut the capture cost, that is where the time is:** 188 ms/PNG screenshot is 84 % of the 595 s stage; motionmaxxing's own jpeg+GPU path is 2.9x faster end to end (203.7 s vs 595.0 s for the same 91 s film). Test `jpeg` transport and GPU Chrome in the window loop before anything else (not tested here).
5. **Per-scene `runtime/` copies (3.6 MB x 4) go;** one runtime per video, relative path; ship hero3d only for scenes that use it.
6. **Drop `$SKILL`, `providers.sh`, ElevenLabs `voice.py`, `imagegen.py`, `brand.mjs`;** keep `lint.mjs` (chrome gate) and a drawtext-free `look.py`; port `pacing-check` / `onset-audit` to read `beats.js` + `window.__events` because they cannot see html films.
7. **Component kit first targets:** line-anchor helper (one spelling), fraction/equation, housing drawing, bracket/dimension line, text callout; only 9 CSS classes are shared by all four scenes today, so the kit is helpers, not CSS.
8. **Timing ledger:** `stamp.mjs` only accepts stages 3,4,4b,5,6,6b,7,8; per-scene-lane steps need either sub-ids or a wider set.
9. **Expect the stats line to be lost on a crash:** write the `[dedup]` line to the ledger (`--note`) rather than stdout only (I lost one run's stats to a profile-dir cleanup `ENOTEMPTY`).
