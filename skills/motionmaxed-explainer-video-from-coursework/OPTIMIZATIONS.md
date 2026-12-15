# Optimizations (draft, from spike 2)

The rule (D39): every optimization is an option with a named default and a measured effect. The skill asks the user before turning one on, shows what it buys, and records the choice in the film's render config. An optimization that can change pixels is never on without consent. Quality is never traded for speed: no lower thinking effort and no weaker model on any stage (D40).

Numbers come from spike 2 on one machine (Apple M4 Pro, 12 cores), on 112 s of held-out material (3 segments, 3,364 frames at 30 fps). Re-measure on the next film before relying on them.

## Rendering

| Option | Default | Measured effect | Pixels change? | Consent | Status |
|---|---|---|---|---|---|
| GPU rendering, pinned for the whole film | on | none on these DOM scenes: 90.9 s GPU vs 91.1 s software (segment 2). Earlier 4 s test scenes: about 1.3x | text edges only, PSNR min 50.1 dB, mean 68.0 | given (D35) | in use |
| Segments rendered in parallel on separate ports, with a wrong-video guard | on | 100.9 s vs 286.1 s serial, 2.84x; about 12 fps per render, unchanged with three at once | no (a serial rerun decodes identical, PSNR inf) | given (D22) | in use |
| Frame transport PNG | png | baseline, lossless | no | not needed | in use |
| Frame transport JPEG q92 | off | 7.5% less wall (84.1 s vs 90.9 s) | yes, every frame (mean 48.7 dB, worst 46.9 dB) | **not given** | measured on a side test only |
| Frame skipping on page state | off | 29% less wall in parallel (71.3 s vs 100.9 s); 51 to 56% of frames identical on spike-2 scenes (3.7% on the older s0 scene) | segments 1 and 2 identical; segment 3: 574 of 1,099 frames differ (worst 61.8 dB), cause not found | **given 2026-12-15 (D47)** | consented; enable per film in the film render config. Cause of the segment 3 difference found (Chrome paint history, not the probe); the user judged the skipped segment 3 as good as the normal one (D46) |
| Declared still spans (the scene says "still from 12.4 s to 15.0 s", the renderer skips them without probing) | not built | not measured; would remove the 36 ms per frame page-hash check | none expected | not asked | idea, untested |
| Project frame rate | 30 | 24 fps would render 20% fewer frames (about 20 s per film) | yes (motion smoothness) | **asked: the user chose to stay at 30 (D51)** | closed |
| Faster per-frame capture in general | n/a | the PNG screenshot takes about 190 to 225 ms per frame and dominates; the awaited seek costs about 28 ms of an 85 ms frame | depends | the user has render ideas to try | open |

## Authoring

| Option | Default | Measured or expected effect | Consent | Status |
|---|---|---|---|---|
| Parallel scene authoring: segment 1 first and alone (it sets the component kit and look), then a pool of agents, each building one segment, the next scene going to whichever agent frees up first (work queue, not fixed batches) | off | spike built segments 1 to 3 serially: 816 + 561 + 616 = 1,993 s. With 2 and 3 in parallel: about 1,432 s (28% less); the gain grows with pool size. Cost: segments built at the same time cannot reuse each other's new components, and look drift shows up later | given (D40) | agreed, **untested** |
| Script-built trace table (a script maps every number in the narration to its source line; the agent resolves only what it cannot) | planned | reproduced 87.6% of the hand-written number-to-line mappings exactly (91.1% with adjacent lines), 0 untraced, 0.8 s; the agent still handles the 25.5% of sentences with no number and about 85 decision lines. About 80% less trace writing (an estimate); the time saved is not measured | given (D40) | built in the spike, thresholds tuned on one script only |
| Lower thinking effort or a smaller model on mechanical stages | never | n/a | **rejected** ("playing with fire", D40) | do not propose again |

## Audio and alignment

| Option | Default | Measured effect | Status |
|---|---|---|---|
| Whole-track alignment: one transcription request for the whole narration instead of one per segment | on above 3 segments | 1 request for the 3-segment slice when forced; the tool picks per-segment mode (one request each) at 3 or fewer pending segments; a 26 min track is close to the model's 30 min word-timestamp limit | in use |
| Audio cache keyed by segment text, so an edited segment is the only one re-synthesised | on | one changed word re-synthesised only that segment. **Gap found:** voice, model and style are not in the cache key, so changing the voice is silently ignored | cache-key fix not applied |

## To test next

**Parallel segments plus frame skipping on scenes authored with holds** (the user asked to test this, 2026-12-15; **tested; the user consented to frame skipping, D47; watch for what happens on the next films**).
- **Idea:** render the segments in parallel (the film takes about as long as its slowest segment) with frame skipping on (held frames are copied, not captured). Both are already measured alone: parallel 2.84x, skipping 29% in parallel.
- **Why it might work:** the spike-2 scenes were authored with holds, and 51 to 56% of their frames repeat.
- **Result (2026-12-15):** parallel with skipping took 71.1 s and 71.0 s on two runs against 100.9 s without skipping, 29.6% less, and about 94.7 s of video per wall-minute against 66.7. Segments 1 and 2 decode identical to a normal render. Segment 3 has 574 of 1,099 frames that differ (PSNR min 61.8 dB, mean 76.7 dB; 1 to 2 px anti-aliasing fringes, max delta 22 of 255). Run B decoded identical to run A, so it is deterministic. **Cause:** not the page-state probe (hash covers the scene fully; 0 hash-equal frames changed in a full render) but Chrome: its pixels for a DOM state depend on which earlier frames were screenshotted, so no DOM probe can see it. It also happens in software mode. The audit missed it because it compares a fresh screenshot with the frame the skipping run itself wrote (same history), at 1 frame in 30, and cannot catch history dependence at any sample count. An audit that re-captures a short window frame by frame is not built. No scene rule fixes it.
- **Test:** render the three segments in parallel with skipping on and compare with `final/`: wall time per segment and for the film, frames captured against copied, and the pixel difference per segment (decoded frame hashes and PSNR, with a side-by-side still of the worst frames).
- **Pass:** pixel-identical or a difference the user judges invisible, and the saving reproduces on a second run.
- **Consent (D39):** it stays off for every video the user sees until the user says yes after seeing the comparison.

**Script-built trace table on a different script** (the user agreed, 2026-12-15; not run yet).
- **Why:** `trace_build.py` has run on one script only (a section of module 8), and its matching thresholds (context score, adjacency, proximity prior) were tuned on it, so the 87.6% agreement with the hand table is in-sample. Reusability is not proven.
- **Test:** run the unchanged tool, no retuning, on a different script (another section or module, with its own hand-built trace table, or one built by an independent agent) and report: agreement with the hand table, numbers marked WEAK or UNTRACED, the share of sentences left to the agent, and the runtime.
- **Pass:** agreement close to the first script's, and no seeded fault (changed digit, invented number) missed that was caught before. If the agreement drops a lot, the thresholds were overfit and need a held-out re-tune.
- **Known miss to carry over:** swapping one real number for another that appears on the same line passes silently; the hand tag check still catches it.
- **Where it lives now:** the spike branch only; it moves into the skill after this test.

**Concurrent direct TTS calls against one batch job** (the user consented to the test, 2026-12-15; tested; **adopted by the user, D50**; implemented as `build-audio.mjs --concurrent N` on branch `feat/tts-concurrent`, commit 5f3a847, not merged; default stays the batch job; a quota error falls back to one batch job for the affected segments).
- **Test:** the same 3 held-out segments, model `gemini-3.8-flash-lite-tts`, voice Aoede. Script `work/audio-concurrency-test/test-concurrency.mjs`, results `results.json` there.
- **Result:** 3 direct calls fired at once finished in **9.8 s** wall (9.8, 8.2 and 8.9 s each, no 429, no errors). One batch job for the same 3 took **134.4 s**. So the audio synthesis step drops by about 124 s on this slice.
- **Correction to earlier numbers:** stage 4's 346.8 s included two cache seeded-fault tests (one an extra batch job), which a normal run does not repeat. The recurring audio cost is closer to the one batch job, about 134 s, not 346.8 s.
- **Not identical audio:** TTS is not deterministic. Segment 1 came out at 39.34 s (the spike), 41.71 s (direct) and 42.20 s (batch). The cache exists for this reason. Whether the direct route sounds the same as the batch route is for the user to judge (files in the test folder).
- **Limits not hit, not known:** 3 requests in a minute passed. The tool notes that batch sidesteps the per-day request limit, and a forum post reports about 10 requests per day on the free tier (unverified). A 43-segment film fired all at once may hit per-minute limits, so a cap on concurrency and a fallback to batch on a 429 are needed. The user's tier is not known.

## What the user can still try
The user has render-speed ideas to test against the recorded baseline (see `OPTIMIZATIONS.md` rows above and the spike 2 handoff). Add each as a row with its measured effect and consent status.
