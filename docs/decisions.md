# Decision log: the motionmaxed coursework skill

Every decision made while designing `motionmaxed-explainer-video-from-coursework`, in order, with the user's words where they gave them. Written so any decision can be re-grilled. Status: **settled**, **revised** (changed later, see note), **withdrawn**, **open**. ADRs in `docs/adr/` hold only the hard-to-reverse ones; this log holds all of them. Source of the Q-numbers: the grilling session of 2026-12-15 (Q numbers repeat across rounds; the entry says which round's wording applies).

Numbering note: D4 to D7 and D23 are unused numbers, not missing decisions. D23 (derive one look per series) is recorded inside D17.

## Crosswalk: the user's Q numbers to decisions
The grilling session reused Q numbers across rounds, so the round is given.

| Round | Q and the user's answer | Decision |
|---|---|---|
| 1 | Q1 "(B) is the choice" | D1 |
| 2 | Q2 "yes, provided ... only a spike can clear up that confusion" | D2 |
| 3 | Q3 yes (token source), Q4 yes (attempts), Q5 "does motionmaxing require? then yes" (vision), Q6 yes (Gemini only) | D11, D12, D25, D10 |
| 4 | Q10 absorb into own skill, Q11 withdrawn, Q12 "what is the student test?", Q13 about developing the skill, Q14 spike is a dev tool, Q15 yes, Q16 yes | D15 and D3, D8, D9, D26, D26, D19, D1 (ADR) |
| 5 | Q17 yes, Q18 yes, Q12 and Q19 effectively no, Q13 yes, Q20 extras, Q21 the skill owns the look, Q22 yes, Q24 names | D14, D15, D9, D26, D16, D17, D10, D24 |
| 6 | Q20 per extra, Q23 yes, Q12 and Q19 no | D16, D17, D9 |
| 7 | Q25 "wont a spike be better able to answer this?", Q26 to Q29 yes, Q30 switch model and harness, Q31 yes | D20, D21 and D22 and D25, D13, D21 |
| 8 | Q32 to Q35 yes, Q36 alert the user | D13 |
| 9 | Q37 yes, Q38 yes | D18, D27 |

## Shape and independence
- **D1 · Where it lives.** Options: (B) a third skill in the same plugin on `main`; (A) a permanent parallel trunk. Recommended B. **Settled: B** ("(B) is the choice"). ADR 0001. Why not A: shared-tool fixes would have to be carried across forever and drift.
- **D2 · Reuse of the shared stages.** Recommended: reuse by reference. User: "yes, provided whatever learnings and 'genes' we are bringing from motionmaxing fit with the reuse. and i guess only a spike can clear up that confusion." **Settled, conditional on a spike.** Partly **revised** by D14.
- **D3 · Independence.** User wants the skill to have "the essence of both" and not depend on a parent ("i dont want the child to be a nepo baby"). **Settled.** Consequence: D14.
- **D14 · Shared neutral library.** Shared tools (audio, alignment, rendering, assembly) move into a library inside the plugin that all three skills use as equals. **Settled: "yes".**
- **D15 · Absorb motionmaxxing.** Absorb its runtime, taste rules and render gates into the new skill, retuned for explainers (edge-label and chrome rules must not flag equations and pixel grids; the motion gate prefers holds to creep). Keep `LICENSE` and `NOTICE`, mark changed files. User: Tejas Makwana is adding them as an author, "no troubles there whatsoever". **Settled: "yes".**
- **D24 · Names.** `motionmaxed-explainer-video-from-coursework` (the motionmaxed skill), `explainer-script-student-test`, `explainer-video-from-coursework` (the coursework skill), `motionmaxxing`. **Settled** (user confirmed the first). "lite" is only a name, no meaning to read into it.

## Scenes and craft
- **D8 · Host menu.** I had asked whether each segment picks diagram/code/svg/html. User: "here is where we need the freedom and to move away from this diagram/code/svg/html, right? why are we again discussing this?" **Withdrawn.** One scene kind: free HTML.
- **D16 · Motionmaxxing extras.** Out: brand capture and logo fetch, generated image plates, native phone UI kit. **Kept: 3D hero objects, "the spike shall decide whether we need it or not".** ElevenLabs out by D6. **Settled.**
- **D17 · The look.** I had proposed the course supplies a look file. User: "the course wont do shit here ... course will only provide text material". **Settled:** the skill owns the look; **D23: it derives one look per series from the source text and reuses it** ("yes").
- **D20 · Component kit.** Recommended: extract only what repeats. User: "wont a spike be better able to answer this?" **Settled: the spike and the first videos decide.**
- **D21 · Pre-render checks (all "yes"):** automated layout-overlap check on element boxes at beat times (Q26); every HTML scene declares beats against narration line indices, validated before render (Q27); on-screen numbers and formulas checked against the script (Q31).
- **D22 · Render policy.** Render each segment once at final quality, spot checks by time range, frame skipping on page state, holds over creep, segments in parallel on separate ports (Q28, "yup"). Note: the first spike measured only 3.7% / 12.9% reuse and ~0 wall-clock gain from skipping, so the real levers are GPU rendering, JPEG transport and parallel segments (untested).
- **D25 · Visual review.** One contact sheet per scene at beat onsets plus one of the seams after assembly (Q29, "yes"). A vision model is required for scene review (round 3 Q5: "does motionmaxing require? then yes").

## Process and observability
- **D9 · Student test.** I proposed a script-stage gate with an independent key writer. User: "no, then no test stage". **Settled: no student-test stage (Q12 and Q19 both no).** Open conflict: the global CLAUDE.md still says CNN videos get the student test first; see D32.
- **D10 · Narration.** Gemini TTS is the only voice path (round 3 Q6, "keep the gemini tts as voice path only"). Sound: Gemini narration only, optional local effects, no paid music (Q22, "yes").
- **D11 · Token source.** Tokens per stage come from harness adapters; recorded "unavailable" where none exists, never estimated (round 3 Q3, "yes").
- **D12 · Revision attempts.** Count both whole-stage retries and in-stage fix loops, each with a reason (round 3 Q4, "yes"). Plus per-stage time (already in `stamp.mjs`).
- **D13 · Model and harness switching.** User: the run must survive switching model or harness mid-way ("deepseek flash + image exp", "codex to claude code"). Decisions: all state on disk (Q32), model and harness recorded per attempt (Q33), a handoff note rewritten every stage (Q34), per-segment saves in the scene stage (Q35), all "yes". **Q36 revised:** no vision model means ask the user to switch to one, not skip the review.
- **D18 · Long sections.** Split into more segments at sentence boundaries; never trim narration to fit a cap (Q37, "yes").
- **D19 · Headline metric.** Seconds of finished video per wall-clock minute, and tokens per finished minute, per stage; targets set after the spike baseline (Q15, "yes").
- **D26 · Git workflow.** Short-lived branches from a fetched `main`, pushed early, `main` merged in before each PR, merged by PR (Q13, "yes"). Spike is a development tool only, "not needed when running the skill" (Q14).

## Spike
- **D27 · Spike 1 scope.** Six questions (host adapter frame-identity, frame skipping, speed baseline, 3D cost, repeating components, fit). User: "yes" to the list (Q38). **Revised, found too narrow:** it tested one stage, on a section the session had already tuned (label leakage), silent, and left tokens per stage unmeasured. Results are in the `spike/html-host` branch's report. Its four test videos await the user's review.
- **D28 · Spike 2 design (open, being vetted).** One thin end-to-end slice through every stage; **held-out material** drawn by a seeded random rule from sections never read in the session, plus a source from another course; measure before fixing; fixes go into the pipeline never the held-out text; each stage records time, tokens, attempts, harness and model; at least two segments and one long section; look derivation, faithfulness check, speed levers, a switching test, gate false-alarm log, component reuse on new material; videos with narration to the user for review. Missed items found on re-read are in the CLAUDE.md spike rules.
- **D28 (draw, recorded).** Held-out module drawn by `random.Random(20261215).choice(unread)` over the 15 modules the orchestrator never read: **08-classic-architectures** (record in `videos/spike2-tracer/draw.json`). Caveat: other agents edited that module's README in the CNN simplification and tutoring passes; the orchestrator never read it, which is the contamination the rule guards against.
- **D29 · Review rule.** The user reviews every video, tests included; gate numbers are never the verdict (global CLAUDE.md). **Settled.**
- **D30 · Ask versus act.** Decisions that are the user's (scope, look, anything changing what they see or a run's cost) are settled in conversation; steps inside agreed scope are taken without asking. Writing a separate design doc and stopping for approval is a duplicate gate. **Settled.**

## Open
- **D31 · Where videos live.** I proposed `out/`. User: "for the spike and until we perfect the motionmaxd-explainer-video skill, i want the videos to end up in a videos folder in the ai-explainer-video repo, gitignored naturally and obviously". **Settled:** `ai-explainer-video/videos/`, one subfolder per spike or run, whole folder in `.gitignore`.
- **D32 · Student test for the held-out text.** The skill has none (D9). User asked to embed the script-generation process I used into the project CLAUDE.md "for the sake of spike" ('we shall think of later how to incorporate this purely into the skill'). That process included the student test. **Settled, my reading:** the student test runs in the spike only (CLAUDE.md, "Script generation" step 7), with the answer key written by a separate agent; it stays out of the skill. Flagged so it can be overturned.
- **D33 · Script faithfulness (was open).** Added to the spike's script generation: whole-source read, coverage ledger with explicit omissions, claims not in the source tagged ADDED, a trace table of numbers and definitions to source lines, and a Python number log. **Settled for the spike;** how it folds into the skill is a later decision.
- **D34 · Page contract between a free-HTML scene and the shared renderer.** Options: (a) scenes expose `renderAt` and `VIDEO_META` themselves; (b) the shared library ships an HTML host adapter and scenes keep motionmaxxing's `__seek(t)`; (c) change the shared renderer to call `__seek`. Recommended and in force: **(b)**. Why: D15 keeps motionmaxxing's runtime as it is, so scenes stay `__seek`; D14 puts the renderer in the shared library, which the two older skills also use, so it must not learn a second contract. Evidence from spike 1 (`spike/html-host/REPORT.md`, section 1 and the fit table, rows 4 and 5): the adapter is about 25 lines, waits for fonts, images and `__ready`, and is lossless on identical Chrome flags. **Found by spike 1, not applied by the group D1 agent, which wrongly reported the shim as untested.** Seeded fault: a scene whose seek is not awaited must show the stale-frame difference in the render check. Status: **settled within D14, D15 and D22**; the adapter's effect on a real scene is tested in spike 2's render group.
- **D35 · One Chrome mode and flag set per film.** Options: software rasterising (the coursework renderer's `--disable-gpu`), GPU on (motionmaxxing's flags). Spike 1 measured that this alone decides the pixels: the two modes differ by about 48 dB PSNR on every frame, and GPU mode is not run-to-run identical (31 of 42 frames). Recommended: **GPU on, pinned for the whole film**, because D22 names GPU rendering as a speed lever; hero3d cost no extra time in either mode. Mixing modes inside one film is forbidden (segments of a film would differ at their seams). The user has not yet seen a frame from each mode. Status: **open for the look; settled for the rule "pin one per film" (CLAUDE.md, tooling quirks)**. To be answered by a side-by-side A/B for the user in the render group.
