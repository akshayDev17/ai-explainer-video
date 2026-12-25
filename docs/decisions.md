# Decision log: the motionmaxed coursework skill

Every decision made while designing `motionmaxed-explainer-video-from-coursework`, in order, with the user's words where they gave them (quotes are verbatim). Written so any decision can be re-grilled. Statuses: **settled**, **settled for the spike**, **settled, executed**, **revised** (changed later, see its note). Each entry states the answer, not the question: where a question was later answered or withdrawn, the entry records the final decision and how it was reached. Each entry also says what is built or measured so far and what is not. ADRs in `docs/adr/` hold only the hard-to-reverse decisions; this log holds all of them. Source of the Q-numbers: the grilling session of 2026-12-15 (Q numbers repeat across rounds; the crosswalk says which round's wording applies).

**Numbering.** Rewritten on 2026-12-15: numbers are contiguous (D1 to D54), question-and-answer pairs and duplicates are merged, and stale statuses are brought up to date. Earlier commit messages, spike notes and chat used the old numbers; the table at the end maps old to new.

## Index

| New | Old | Topic | Decision | Status |
|---|---|---|---|---|
| D1 | D1 | Shape and reuse | Where the skill lives | settled |
| D2 | D2 | Shape and reuse | Reuse of the shared stages | settled |
| D3 | D3 | Shape and reuse | Independence | settled |
| D4 | D8 | Scenes and craft | Scenes are free HTML only | settled |
| D5 | D9 | Process and observability | Student test | settled: no student-test stage in the skill |
| D6 | D10 | Process and observability | Narration voice | settled |
| D7 | D11 | Process and observability | Token source | settled |
| D8 | D12 | Process and observability | Revision attempts | settled |
| D9 | D13 | Process and observability | Model and harness switching | settled |
| D10 | D14 | Shape and reuse | Shared neutral library | settled ("yes") |
| D11 | D15 | Shape and reuse | Absorb motionmaxxing | settled ("yes") |
| D12 | D16 | Scenes and craft | Motionmaxxing extras and 3D | settled |
| D13 | D17 | Scenes and craft | The look | settled |
| D14 | D18 | Process and observability | Long sections | settled |
| D15 | D19 | Process and observability | Headline metric | settled |
| D16 | D20 | Scenes and craft | Component kit | settled |
| D17 | D21 | Scenes and craft | Pre-render checks | settled (all "yes") |
| D18 | D22 | Render | Render policy | settled |
| D19 | D24 | Shape and reuse | Names | settled |
| D20 | D25 | Scenes and craft | Visual review | settled |
| D21 | D26 | Process and observability | Git workflow | settled |
| D22 | D28 | Spike | The spikes: scope, design and result | settled, executed |
| D23 | D29 | Process and observability | Review rule | settled |
| D24 | D30 | Process and observability | Ask versus act | settled |
| D25 | D31 | Process and observability | Where videos live | settled |
| D26 | D32 | Spike | Student test for the held-out text | settled (my reading, flagged for the user to overturn) |
| D27 | D33 | Spike | Script faithfulness | settled for the spike |
| D28 | D34 | Render | Page contract between a free-HTML scene and the shared renderer | settled |
| D29 | D35 | Render | One Chrome mode and flag set per film | settled: GPU on, pinned |
| D30 | D36 | Audience | Who the videos are for | settled as a requirement |
| D31 | D37 | Audience | What the audience requirement changes | settled for the skill, not yet implemented |
| D32 | D38 | Process and observability | The skill carries its own requirements | settled |
| D33 | D39 | Speed and cost | Optimizations are configurable and consented | settled |
| D34 | D40 | Speed and cost | Time levers for script and scene authoring | settled |
| D35 | D42 | Shape and reuse | Where the adapter and render tools land | settled for this step |
| D36 | D43 | Scenes and craft | Sync tolerance for a picture landing after its word | settled |
| D37 | D45 | Spike | User review of the spike-2 slice, first part | settled |
| D38 | D46 | Render | Frame skipping: visual verdict and consent | settled |
| D39 | D48 | Speed and cost | Storyboards start before the audio exists | settled |
| D40 | D49 | Speed and cost | The other moves of the 20-minute plan | settled |
| D41 | D50 | Speed and cost | Concurrent direct TTS calls | settled |
| D42 | D51 | Render | Frame rate | settled: 30 fps |
| D43 | D53 | Script checks | Small numbers in the trace check | settled |
| D44 | D54 | Script checks | Operands stay on the traced path | settled (a weak signal) |
| D45 | D55 | Process and observability | One branch for the skill work | settled |
| D46 | - | Shape and reuse | Skill layout and where its tools live | settled |
| D47 | - | Process and observability | Unattended build and dry run, with merge authority | settled |
| D48 | - | Shape and reuse | The concurrent TTS branch is merged into the skill branch | settled |
| D49 | - | Process and observability | Decisions taken while packing the skill | settled |
| D50 | - | Process and observability | The skill passed its dry run, is merged and invocable, and the user reviewed it | settled |
| D51 | - | Process and observability | At most 6 scene authors at once, enforced in code | settled |
| D52 | - | Process and observability | One video at a time, sequentially | settled |
| D53 | - | Process and observability | Every question before the run, none mid-run | settled |
| D54 | - | Process and observability | Publish is compulsory, thumbnail included | settled |
| D55 | - | Scenes | Pictures, not text: a seventh scene check measures text on screen | settled |
| D56 | - | Script | An independent coverage audit with fix rounds before the text is locked | settled |
| D57 | - | Script | The thought chain is spoken, section to section | settled |
| D58 | - | Publish | YouTube packaging rules: title, description, chapters, subtitles | settled |
| D59 | - | Shape and reuse | The skill is course-neutral; series decisions live in the series look | settled |
| D60 | - | Process and observability | Resolve the skill's symlinked path before using it | settled |


## Crosswalk: the user's Q numbers to decisions
The grilling session reused Q numbers across rounds, so the round is given.

| Round | Q and the user's answer | Decision |
|---|---|---|
| 1 | Q1 "(B) is the choice" | D1 |
| 2 | Q2 "yes, provided ... only a spike can clear up that confusion" | D2 |
| 3 | Q3 yes (token source), Q4 yes (attempts), Q5 "does motionmaxing require? then yes" (vision), Q6 yes (Gemini only) | D7, D8, D20, D6 |
| 4 | Q10 absorb into own skill, Q11 withdrawn, Q12 "what is the student test?", Q13 about developing the skill, Q14 spike is a dev tool, Q15 yes, Q16 yes | D11 and D3, D4, D5, D21, D21, D15, D1 (ADR) |
| 5 | Q17 yes, Q18 yes, Q12 and Q19 effectively no, Q13 yes, Q20 extras, Q21 the skill owns the look, Q22 yes, Q24 names | D10, D11, D5, D21, D12, D13, D6, D19 |
| 6 | Q20 per extra, Q23 yes, Q12 and Q19 no | D12, D13, D5 |
| 7 | Q25 "wont a spike be better able to answer this?", Q26 to Q29 yes, Q30 switch model and harness, Q31 yes | D16, D17 and D18 and D20, D9, D17 |
| 8 | Q32 to Q35 yes, Q36 alert the user | D9 |
| 9 | Q37 yes, Q38 yes | D14, D22 |


## Decisions

### D1 · Where the skill lives — settled
**Question:** where does the motionmaxed skill live? **Options:** (B) a third skill in the same plugin on `main`; (A) a permanent parallel trunk. **Recommended:** B.
**Decision:** B. User: "(B) is the choice". Recorded in ADR 0001.
**Why:** with A, every fix to a shared tool would have to be carried across both trunks forever and would drift.

### D2 · Reuse of the shared stages — settled
**Recommended:** reuse the shared stages by reference. **User:** "yes, provided whatever learnings and 'genes' we are bringing from motionmaxing fit with the reuse. and i guess only a spike can clear up that confusion."
**Answer, from spikes 1 and 2:** the shared stages are reused, with new behaviour added to the shared tools as opt-in flags and defaults unchanged (the page contract is D28, where it lands is D35). The audit rated the evidence partial: the spike first edited the shared tools in place, and PR #15 redid that with defaults unchanged.

### D3 · Independence — settled
**User:** the skill should have "the essence of both" parents and not depend on either ("i dont want the child to be a nepo baby"). **Consequence:** D10. **Evidence so far:** a static grep proof and a render with the installed skill unreachable passed; a whole-slice run with the installed skill unreadable was not done.

### D4 · Scenes are free HTML only — settled
I had asked whether each segment picks a host: diagram, code, svg or html. **User:** "here is where we need the freedom and to move away from this diagram/code/svg/html, right? why are we again discussing this?"
**Decision:** one scene kind, free HTML, and no host-selection code. The menu question was withdrawn.

### D5 · Student test — settled: no student-test stage in the skill
I proposed a script-stage gate with an independent answer-key writer. **User:** "no, then no test stage" (Q12 and Q19 both no).
**Note:** the test still runs in the spike (D26). The global CLAUDE.md says the user's own CNN videos get the student test first; that is the user's workflow, not the skill's.

### D6 · Narration voice — settled
Gemini TTS is the only voice path (round 3 Q6: "keep the gemini tts as voice path only"). Sound is Gemini narration plus optional local effects, no paid music (Q22: "yes"). ElevenLabs is out.

### D7 · Token source — settled
Per-stage tokens come from harness adapters; where no adapter exists they are recorded "unavailable", never estimated (round 3 Q3: "yes").
**Evidence so far:** the Claude Code adapter reads the harness transcript; the audit found no estimated value in the ledger, but the seeded fault (an injected estimate) was not run.

### D8 · Revision attempts — settled
Count both whole-stage retries and in-stage fix loops, each with a reason (round 3 Q4: "yes"), plus per-stage time (already in `stamp.mjs`).
**Evidence so far:** spike 2 failed this row: 17 of 22 revisions were logged after the fact and at least 3 fix loops were not counted as revisions. Scripted bookkeeping (D40) is the planned fix.

### D9 · Model and harness switching — settled
**User:** a run must survive switching model or harness mid-way ("deepseek flash + image exp", "codex to claude code").
**Decisions (all "yes"):** all state on disk (Q32); model and harness recorded per attempt (Q33); a handoff note rewritten every stage (Q34); per-segment saves in the scene stage (Q35). **Q36, revised:** if the model cannot see images, ask the user to switch to one; never skip the visual review.
**Evidence so far:** a fresh agent resumed from files only in 3 minutes and `scene-status` flagged exactly the deleted segment; the stop was at a segment boundary, not inside one, and the same model and harness resumed. The no-vision alert exists only as a sentence in the draft skill.

### D10 · Shared neutral library — settled ("yes")
Shared tools (audio, alignment, rendering, assembly) move into a library inside the plugin that all three skills use as equals.
**Status:** not built. D35 is the first step (the adapter and render tools land in the existing shared tools folder as opt-in additions); the rename to a neutral library is a later, mechanical step.

### D11 · Absorb motionmaxxing — settled ("yes")
Absorb its runtime, taste rules and render gates into the new skill, retuned for explainers (edge-label and chrome rules must not flag equations and pixel grids; the motion gate prefers holds to creep). Keep `LICENSE` and `NOTICE` and mark changed files. **User:** Tejas Makwana is adding them as an author, "no troubles there whatsoever".
**Status:** done in the spike worktree (13 changed files marked, 42 verbatim); not yet in the skill folder.

### D12 · Motionmaxxing extras and 3D — settled
**Out:** brand capture and logo fetch, generated image plates, the native phone UI kit (and ElevenLabs, D6).
**3D hero objects:** first kept, "the spike shall decide whether we need it or not". Spike 2 built no 3D: the user declined the 3D-versus-flat A/B ("no no, i ddnt want"). Later, offered to keep or remove it: "keep it, let it stay unused for the timebeing."
**Decision:** `hero3d` stays in the absorbed runtime copy, built into no scene, until a scene wants it. **Known interaction:** a WebGL canvas is a blind spot for the page-state hash, so frame skipping (D38) switches itself off for any scene that uses it. The spike 1 clips `videos/spike1-html-host/C-hero3d-4s.mp4` and `D-flat-4s.mp4` remain unreviewed.

### D13 · The look — settled
I had proposed that the course supplies a look file. **User:** "the course wont do shit here ... course will only provide text material".
**Decision:** the skill owns the look and derives one look per series from the source text, then reuses it ("yes").
**Evidence so far:** spike 2 derived one light look ("paper and kernel") from the text, recorded its derivation, and a staleness check catches an edited accent. Whether the accent colour (the kernel) may widen its meaning for later modules is open as a local spike note, not a decision.

### D14 · Long sections — settled
Split a long section into more segments at sentence boundaries; never trim narration to fit a cap (Q37: "yes").
**Evidence so far:** the 3-segment slice contained no split segment, so this row was not exercised.

### D15 · Headline metric — settled
Seconds of finished video per wall-clock minute, and tokens per finished minute, per stage; targets set after the spike baseline (Q15: "yes").
**Spike 2 baseline:** render stage 66.7 s of video per wall-minute (parallel, GPU, PNG); the whole slice about 0.78 s per wall-minute including one-time tool building, so an upper bound.

### D16 · Component kit — settled
Recommended: extract only what repeats. **User:** "wont a spike be better able to answer this?" **Decision:** the spike and the first videos decide.
**Evidence so far:** 7 of 11 component-file uses across the three scenes were reuses (64%). Four patterns repeat but were not extracted: the layer row (3 uses), the sheet stack, the equal-width arrow pair and the ring ghost (2 each).

### D17 · Pre-render checks — settled (all "yes")
An automated layout-overlap check on element boxes at beat times (Q26); every HTML scene declares beats against narration line indices, validated before render (Q27); on-screen numbers and formulas checked against the script (Q31).
**Evidence so far:** built and tested in spike 2 with seeded faults (69 of 69 expectations met), plus an occlusion test found missing in review. A check that an effect lands near its word was proposed and withdrawn (D36).

### D18 · Render policy — settled
Render each segment once at final quality, spot checks by time range, frame skipping on page state, holds over creep, segments in parallel on separate ports (Q28: "yup").
**Measured in spike 2:** parallel segments 2.84x faster (100.9 s against 286.1 s serial, pixel-identical); GPU gave no speed change on these scenes; JPEG transport 7.5% faster but changes every frame; frame skipping 29.6% faster in parallel. Which levers are on is governed by D33.

### D19 · Names — settled
`motionmaxed-explainer-video-from-coursework` (the motionmaxed skill), `explainer-script-student-test`, `explainer-video-from-coursework` (the coursework skill), `motionmaxxing`. The user confirmed the first. "lite" is only a name, with no meaning to read into it.

### D20 · Visual review — settled
One contact sheet per scene at beat onsets, plus one of the seams after assembly (Q29: "yes"). A vision model is required for scene review (round 3 Q5: "does motionmaxing require? then yes"); if the model cannot see, D9's Q36 applies.

### D21 · Git workflow — settled
Short-lived branches from a freshly fetched `main`, pushed early, `main` merged in before each PR, merged by PR (Q13: "yes"). The spike is a development tool only, "not needed when running the skill" (Q14); `spike/*` branches are never merged. **User, later:** the skill, the decision log and the docs stay together on one branch (D45).

### D22 · The spikes: scope, design and result — settled, executed
**Spike 1 (scope):** six questions: host adapter frame identity, frame skipping, speed baseline, 3D cost, repeating components, fit. **User:** "yes" to the list (Q38). **Found too narrow:** it tested one stage, on a section the session had already tuned (label leakage), silent, and left tokens per stage unmeasured. Results are in the `spike/html-host` branch's report; its four test videos await the user's review.
**Spike 2 (design):** one thin end-to-end slice through every stage; held-out material drawn by a seeded rule from sections never read in the session; measure before fixing; fixes go into the pipeline, never the held-out text; each stage records time, tokens, attempts, harness and model; at least two segments and one long section; look derivation, faithfulness check, speed levers, a switching test, a gate false-alarm log, component reuse; videos with narration go to the user. The spike rules are in CLAUDE.md.
**Draw:** module `random.Random(20261215).choice(unread)` over the 15 modules the orchestrator never read gave `08-classic-architectures` (recorded in `videos/spike2-tracer/draw.json`); the same seed over its seven numbered sections gave section 3, ZFNet and VGG (recorded in the spike's local notes, not in `draw.json`). Caveat: other agents had edited that README in the CNN simplification and tutoring passes.
**Spike 2 (result):** executed on the first 3 of the section's 43 segments (hand-chosen, not drawn), with no source from another course. The independent audit tallied 15 pass, 9 partial, 1 fail (D8), 2 not run and 1 not testable of 28 rows.

### D23 · Review rule — settled
The user reviews every video, tests included; gate numbers are never the verdict (global CLAUDE.md).

### D24 · Ask versus act — settled
Decisions that are the user's (scope, look, anything changing what they see or a run's cost) are settled in conversation; steps inside agreed scope are taken without asking. Writing a separate design document and stopping for approval is a duplicate gate.

### D25 · Where videos live — settled
I proposed `out/`. **User:** "for the spike and until we perfect the motionmaxd-explainer-video skill, i want the videos to end up in a videos folder in the ai-explainer-video repo, gitignored naturally and obviously".
**Decision:** `ai-explainer-video/videos/`, one subfolder per spike or run, the whole folder in `.gitignore`.

### D26 · Student test for the held-out text — settled (my reading, flagged for the user to overturn)
The skill has no student test (D5). The user asked me to embed the script-generation process I had used into the project CLAUDE.md "for the sake of spike" ('we shall think of later how to incorporate this purely into the skill'), and that process included the student test.
**Decision:** the student test runs in the spike only (CLAUDE.md, "Script generation", step 7), with the answer key written by a separate agent; it stays out of the skill.
**Result on the held-out script:** 78 of 108 questions fully answered (72%), 15 partial, 15 not explained, 0 wrong; the script was not revised afterwards.

### D27 · Script faithfulness — settled for the spike
Added to the spike's script generation: a whole-source read, a coverage ledger with explicit omissions, claims not in the source tagged ADDED, a trace table of numbers and definitions to source lines, and a Python number log. How it folds into the skill is a later decision; D34(2), D43 and D44 extend it.

### D28 · Page contract between a free-HTML scene and the shared renderer — settled
**Options:** (a) scenes expose `renderAt` and `VIDEO_META` themselves; (b) the shared library ships an HTML host adapter and scenes keep motionmaxxing's `__seek(t)`; (c) change the shared renderer to call `__seek`. **Decision: (b).**
**Why:** D11 keeps motionmaxxing's runtime as it is, so scenes stay `__seek`; D10 puts the renderer in the shared library, which the two older skills also use, so it must not learn a second contract.
**Evidence:** spike 1 found the adapter is about 25 lines, waits for fonts, images and `__ready`, and is lossless on identical Chrome flags; the first runtime-build agent of spike 2 missed this and wrongly reported the shim as untested. Spike 2 built it with an awaited seek; a seeded unawaited seek showed stale frames (15 of 23). Merged to `main` as PR #15.

### D29 · One Chrome mode and flag set per film — settled: GPU on, pinned
**Options:** software rasterising (the coursework renderer's `--disable-gpu`) or GPU on (motionmaxxing's flags). Spike 1 measured that this alone decides the pixels: about 48 dB PSNR apart on every frame, and GPU mode was not run-to-run identical on one scene (31 of 42 frames). Mixing modes inside one film is forbidden: segments would differ at their seams.
**User, 2026-12-15:** "u can use the gpu for rendering, like when did i ever stop u?"
**Spike 2:** GPU gave no speed change (90.9 s against 91.1 s); the pixels differ slightly (PSNR minimum 50.1 dB, mean 68.0, text edges only). The two A/B sheets the render agent made were poorly built (unlabelled columns, a black area, stray fragments) and could not answer a look question; the user did not judge them.

### D30 · Who the videos are for — settled as a requirement
Stated by the user on 2026-12-15, after the first spike-2 scenes were built: the videos are the library of a YouTube channel for the CNN and computer-vision coursework, are also used in the user's online class, and for the user's company presentation, where only selected sections are played. **User:** "tacky and exciting and exhilarating YT library".
Also settled in the same message: bibliography and citation keys are never spoken, only author names (the held-out script already omits the bracketed keys). The consequences are D31.

### D31 · What the audience requirement changes — settled for the skill, not yet implemented
**Accepted (user: "ok, a-d i accept"):** (a) every video opens with a hook inside its first 20 seconds; (b) every section and every chapter can be played alone: it states its question at the start and its takeaway at the end, with no "as we saw" or "later module" pointers (two such pointers were found in the held-out script); (c) the publish stage's chapters, each with a title, are the clip boundaries; (d) narration style and scene pacing are set for a YouTube viewer, not a reader.
**Withdrawn by the user:** point (e), an audience pass in the script step that adds hook, recap and standalone lines and never cuts. So (a) and (b) have no implementation route decided yet.
**For the spike:** the user said "let spike 2 be designed in whatever way it is being at the moment", so spike 2's script, audio and scenes stand as built.
**Status:** no stage implements (a) to (d); the matrix rows need their checks built before a spike can test them. Recorded in CLAUDE.md and the skill's `SKILL.md` (D32).

### D32 · The skill carries its own requirements — settled
**User:** "note this audience point down both in claude.md and even in the skill's own markdown because CALUDE.md wont be everywhere. the skill itself needs to stand on its own two feet. claude.md is only a crutch till the skill is able to stand on its own feet".
**Decision:** any rule the skill needs to behave correctly goes into its own `SKILL.md`, not only this repo's CLAUDE.md; CLAUDE.md keeps development-only rules (spike rules, repo workflow).
**Status:** the draft `skills/motionmaxed-explainer-video-from-coursework/SKILL.md` carries the audience, optimization and principles sections; the audit found it still lacks the requirements of D10, D11, D12, D17, D18, D28 and D29.

### D33 · Optimizations are configurable and consented — settled
**User:** "whatever optimization is welcomed, but configurable. never imposed upon. always ask and take consent."
**Decision:** every speed lever (GPU rendering, JPEG frame transport, frame skipping on page state, parallel segments, any later one) is an explicit option with a named default and a measured effect; the skill asks before turning one on, records the choice in the film's render config, and never switches one on silently. A lever that can change pixels always needs consent before it touches a video the user will see.
**Consent so far:** GPU on (D29), parallel segments on separate ports (D18), frame skipping (D38), concurrent direct TTS calls (D41). **Not consented:** JPEG transport. The list with measured effects is in the skill's `OPTIMIZATIONS.md`.

### D34 · Time levers for script and scene authoring — settled
Measured in spike 2: authoring is 77% of stage wall time and almost all model generation. Three levers were put to the user, who answered "optimization 1 and 2 i agree, 3 we should rather not, 3 is playing with fire".
**(1) Agreed:** after the first segment's scene sets the component kit, the remaining segments' scenes are authored in parallel by separate agents (a work queue, not fixed batches); **not yet tested**, since spike 2 built segments 2 and 3 one after another.
**(2) Agreed:** the number-to-source-line trace table is built by a script and the agent resolves only what the script cannot map. Built and tested in spike 2 (87.6% exact agreement with the hand table on one script, in-sample); the reuse test on a different script is still to run; extended by D43 and D44.
**(3) Rejected:** no lower thinking effort and no smaller model on any stage; quality-sensitive work keeps the strongest model and its normal effort.

### D35 · Where the adapter and render tools land — settled for this step
**User:** "proceed with this first" (move the render adapter out of the spike worktree into the skill), then "I will comment on the experiments".
**Options:** (a) copy the tools into the new skill's folder (duplicates, drift: against D10); (b) land the changes in the shared tools folder where all three skills already reach them (`skills/explainer-video-from-coursework/tools/`) as backward-compatible opt-in additions, and have the new skill call them the same way; (c) build the neutral library now (restructures the two older skills: large). **Decision: (b)**, on a short-lived branch from fresh `main`.
**Result:** merged as PR #15 (765 lines added, 26 altered or removed with defaults unchanged; 337 tests with 318 passing). The rename to a neutral library stays open under D10.

### D36 · Sync tolerance for a picture landing after its word — settled
Segment 3 line 1: the negative bars snap to zero at 17.42 s while the word "zero" is spoken at 16.49 to 16.99 s (0.93 s after it starts); the storyboard said the snap lands at the word. **User:** "the sync is rather fine ... this much no human notices."
**Decision:** a lag of this size is acceptable and the scene stays. A zero-height bar is the intended picture of the value zero. The lag check I proposed is withdrawn and was not built; a much larger lag would still be the user's call.

### D37 · User review of the spike-2 slice, first part — settled
On `videos/spike2-tracer/final/m08s3-slice.mp4` the user said the overall feel is "excellent" and the seam and endings "proper".
**Decision:** the slice's feel is accepted as it is; the hard cut with one blank frame at the first seam and the 2.3 to 4.1 s still holds under each segment's last line are acceptable, so the three end-hold flags (3.87, 4.40 and 5.73 s) are closed as accepted, not fixed. The segment-2 ledger column and the made-up kernel numbers in segment 1 were not answered separately; the overall verdict covers them unless the user says otherwise.

### D38 · Frame skipping: visual verdict and consent — settled
**Test:** parallel rendering with frame skipping on the same three segments: 71.1 s and 71.0 s against 100.9 s (29.6% less, reproduced), 51 to 56% of frames repeated; segments 1 and 2 decode identical to a normal render, segment 3 differs on 574 of 1,099 frames (PSNR 61.8 dB or better, 1 to 2 px anti-aliasing). **Cause:** not the page-state probe but Chrome: its pixels for a DOM state depend on which earlier frames were screenshotted, so no DOM probe can see it; the audit cannot catch it either.
**User, after playing the segment 3 videos:** "with skipping is good. as good as the normal one". Asked for consent under D33: "d39 is a yes, lets see what happens afterwards."
**Decision:** frame skipping on page state may be turned on, as a configurable option recorded in the film render config, not a silent default. The skill keeps the caveat that pixels are not guaranteed identical for HTML scenes and that the saving depends on scenes authored with holds; the next films' renders get the same full-capture comparison as evidence. JPEG transport is not consented.

### D39 · Storyboards start before the audio exists — settled
**User:** "so cool, on with the move 2 i guess."
**Decision:** each segment's storyboard starts as soon as its narration text exists, in parallel with audio and alignment, using line durations estimated from the word count at the measured pace (151 to 171 words per minute); beats stay anchored to measured lines and words at build (the parent skill's rule: measured, never guessed); a line whose real duration breaks the storyboard is fixed at build the parent's way (widen the range, redesign the beat, pad only as a last resort). The narration text must be frozen before storyboards start.
**Cost:** up to one revision per segment (about 48 to 80 s and about 7,000 output tokens each in the spike's records, an estimate) and a small duration-estimator script, not yet built. **Expected saving:** about 324 s of elapsed time less at most about 80 s, roughly 250 s.

### D40 · The other moves of the 20-minute plan — settled
**User:** "yes on the 4 remaining moves."
**Decision:** (1) look, publish, plan and orientation run alongside the scenes, off the critical path (about 187 s); (3) stream the script: audio for the first segments starts when their text exists, with the text frozen after a quick coverage pass (about 446 s, assuming the first three segments are ready after about 150 s, not measured); (4) script the handoff note and the commit (about 134 s); (5) script the gate and assembly bookkeeping, the agent still reading every flag and every sheet (about 96 s). The numbers are estimates; none of it is built or measured yet.
**Plan:** with D39 and D41 the plan reaches about 1,180 s (about 19.6 min) by estimate, down from about 2,489 s with parallel scenes. Moves 6 and 7 are D41 and D38.

### D41 · Concurrent direct TTS calls — settled
After listening to the direct-call and batch audio of the same three segments the user said: "they are perfectly aligned, so go ahead with the direct call adoption."
**Decision:** the skill synthesises segments with concurrent direct calls, capped at a configurable number in flight, and falls back to one batch job for segments that hit a quota error (a per-day 429 or repeated per-minute 429s); the batch route stays the tool's default for the older skills (D35).
**Measured:** 3 direct calls 9.8 s against 134.4 s for one batch job. **Built:** `build-audio.mjs --concurrent N` on branch `feat/tts-concurrent` (commit 5f3a847, 346 tests with 327 passing), not merged. **Not known:** the user's Gemini tier and limits, so the cap and the fallback protect a 43-segment film.

### D42 · Frame rate — settled: 30 fps
Offered 24 fps (20% fewer frames, about 20 s less render per film, slightly less smooth motion), the user said "stay at 30fps, even i agree." 30 fps is the skill's frame rate and stays a setting in the film render config.

### D43 · Small numbers in the trace check — settled
**User:** on the 123 small numbers (0 to 5, ordinals, powers) the script-built trace table found that the hand table never covered: "i agree with ur recommendation, go ahead."
**Decision:** small numbers attached to a thing (a stride, a layer count, a version, a formula or step number, a size) must trace to the source or the number log; incidental ones ("one of", "two things", filler ordinals) are ignored so the agent's review list stays short.
**Result (held-out script, in-sample):** WEAK items fell from 30 to 14, 19 incidental mentions ignored, agreement with the hand table unchanged at 87.6%; "stride four" changed to "stride five" and "version three" to "version four" are flagged WEAK; "seven filters" is WEAK, not untraced, because 7 occurs elsewhere in the section.

### D44 · Operands stay on the traced path — settled (a weak signal)
**User:** "ok," to my recommendation that the 86 operand mentions (constants inside spoken formulas, such as "m plus one"), which D43 does not cover, stay traced as before and not be ignored.
**Measured, rechecked by two methods:** 85 of 86 trace and 1 is WEAK; changing one operand by 1 in each of 36 sentences was newly flagged 8 times (22%), six of them the single change nine to eight (8 appears nowhere in the section), so for ordinary values 1 to 5 the check catches about 2 of 28. D43 changed none of this. The recompute step (53 checks) compares typed constants and never reads the narration, so it does not guard operands either.
**Not decided and not built:** a symbolic check of each spoken formula against the source formula. The classifier's rules were written on one script, so these rates are in-sample.

### D45 · One branch for the skill work — settled
The user, when offered a split of the docs branch into a docs PR and a separate skill branch: "everything stays together ... no splitting this time. i dont want ur ... hallucinations ruining something beautiful we are about to create" (the omissions are swearing).
**Decision:** the skill's draft, its decisions, the coverage matrix and the docs stay together on `docs/decisions-render-contract`, which gets `main` merged into it (never rebased); no splitting or renaming is proposed. Shared-tool code changes (D35, D41) go on their own feature branches with a PR, as before.

### D46 · Skill layout and where its tools live — settled
**Decision (taken by me, 2026-12-15, under the delegation in D47):** `skills/motionmaxed-explainer-video-from-coursework/` holds `SKILL.md` (the pipeline, stage by stage), `references/` (stage guides), `runtime/` (the absorbed motionmaxxing runtime with `LICENSE` and `NOTICE`), `components/` (the kit and the scene template), `tools/scene/`, `tools/script/` and `tools/ops/`, and `tests/`. The shared pipeline tools (audio, alignment, render, assemble, publish, stamp) stay in `skills/explainer-video-from-coursework/tools/` and are called by relative path (D35). Every tool takes `--work <dir>`, finds the skill from its own file location, and mentions no spike folder, no `~/.claude/skills` and no absolute path. A run's work folder is self-contained: `init-work` copies the runtime, components and look into `<work>/_kit/`, so the folder can be moved. Standard layout: `<work>/audio/` (script.json of the segments to voice, narration, timeline, beats-input.json, beats.js), `<work>/script/`, `<work>/look/`, `<work>/scenes/<key>/`, `<work>/render/`, `<work>/final/` and per-agent ledgers.
**Why:** it removes the hard-wired spike paths every author and the render agent tripped on, keeps D35's shared tools in one place, and makes the skill a unit that can be invoked from any folder.

### D47 · Unattended build and dry run, with merge authority — settled
**User, 2026-12-15 (going to sleep):** "once done, use the degradataion problem section of m9. i am sleeping so take all decisions, make urself accountable, by the time i wake up i want the mp4 and the table stats printed here, not the misleading number but th eproper number"; "merge all changes , i am giving u the right"; "merge PR whatever"; and that the video is wanted within about 7 hours.
**Decision:** I take the decisions the work needs, inside the existing decisions (D1 to D51), and log each here with its reason; I do not change a user decision. I may merge the skill branch and its PR into `main`. The dry run is the skill invoked on section 1, "The degradation problem", of module 9 (`modules/09-residual-networks/README.md`, lines 83 to 164), followed as written in `SKILL.md`. **"The proper number"** is the clock time from invoking the skill to the finished mp4, measured by `date` marks, reported with the elapsed time (all stage windows counted once), the summed agent work (labelled as misleading when stages overlap) and the all-in tokens of every agent.
**Merge rule I set:** merge at the end, after the dry run, with the PR description stating the real results; `disable-model-invocation: true` stays in `SKILL.md` until the dry run passes.

### D48 · The concurrent TTS branch is merged into the skill branch — settled
`feat/tts-concurrent` (D42) is a dependency of the skill's audio stage, so it was merged into `docs/decisions-render-contract` (commit 73fc896), consistent with D45 (one branch).

### D49 · Decisions taken while packing the skill — settled
Taken by the builder agents and me under D47, 2026-12-15; none changes a user decision.
- **Scene tools (A):** taste rules, references, examples, `LICENSE` and `NOTICE` live under `runtime/` and travel into `_kit`; `beats.js` is `runtime/beats.js`; the render gate G3 uses a pixel test for the end hold by default (the old mean-difference measure called slow staged reveals "held"); G6 stays but an annotated run can be accepted with `--allow-creep`; G2 fails a blank run only if over 3 frames at frame 0 or over 5 elsewhere; layout and text checks sample every timed word onset plus 0.5 s by default; a 4 px graze tolerance for overlaps (a 2 px glyph-bearing overlap was invisible); lint times come from the beats; `scene-status` requires nine record files; `look.json` is validated when the stylesheet is generated.
- **Script tools (B):** per-section settings in `<work>/script/section.json`; `check-all.py --require-resolved` is the last gate before the freeze; per-segment `freeze-text.py lock`; `assemble-prep.mjs` derives the timeline and manifest the shared assemble tool needs from the beats input and the rendered parts; the year form "twenty oh nine" and a missing tag mid-paragraph are now handled; slice keys keep the film's numbering.
- **Operations tools (C):** stage ids as in spike 3 (10a plan, 20a script, 22a audio, 22b alignment, 23a to c scene, 24a render, 24b gates, 24c assemble and review, 25 publish); one private ledger dir per spawned agent; briefs in `scenes/_briefs/` and `briefs/`; `_kit` copied if missing and never overwritten silently; the critical path is the busiest ledger in each stretch of overlapping windows; all-in tokens are the whole life of every registered transcript; `end` without `begin` is flagged `unbegun`.
- **Instructions (D and the fixer):** the conductor does audio, alignment, render, assembly and the report itself and spawns the script agent and one scene author per segment (a work queue, pool 6); the first video of a series lets segment 1's author extend the kit alone first; the clock for "the proper number" starts at `init-work`; frame skipping is enabled only by editing `options.dedup` in the film config; contact and seam sheets are made from the finished video by frame index (`review-sheets.mjs`), because `ffmpeg -ss` returned wrong frames at joins; a vision check (an ffmpeg-made image the model must read) gates the review, and a model that cannot see stops and alerts the user.
- **Mine, for the dry run:** the series look is reused from the earlier runs (one look per series, D13); Chrome is pinned to the system Chrome for both the scene tools and the shared render tools (`CHROME_PATH` and `CHROME_BIN`), because the shared tools otherwise pick the Playwright shell.

### D50 · The skill passed its dry run, is merged and invocable, and the user reviewed it — settled
**Dry run (2026-12-15, unattended, D47):** a conductor agent that read only `SKILL.md` invoked the skill at 22:25:33Z on module 9, section 1, "The degradation problem" (README lines 83 to 164), whole. Result: `videos/skill-run-m9/work/final/m09s1.mp4`, 727.2 s (12.1 min), 1920 x 1080, 30 fps, 20 segments, narration muxed, duration within one frame of the narration track, reviewed by the conductor from contact and seam sheets (the user has not reviewed it).
**The proper number:** 3,990.4 s, **66 min 30 s** from invocation to the finished mp4. Elapsed with overlapping stages counted once: 3,213.9 s; critical path 2,770.2 s; summed agent work 7,239.2 s (double counts the parallel scene authors); all-in tokens 71.4 M (1.14 M output) over 22 transcripts; 10.9 s of video per wall-clock minute.
**What the run found:** 14 skill defects and 14 deviations (a failing `review-sheets` on long videos, the zsh ledger shorthand, untimed spoken numbers, check false alarms, guide contradictions, live-revision logging, an ambiguous transcript marker). A separate run of the publish stage (11 chapters, 247 caption cues, title, description, thumbnail) found 10 more, including a zero-length caption cue in the shared `publish.mjs`. All were fixed afterwards with tests (skill: 156 Node and 54 Python tests; shared tools: 353 tests, 334 passing, 19 skipped, 0 failing). **The fixed skill has not been re-run end to end.**
**Decision (my merge rule from D47):** because the dry run produced a finished, reviewed video, `disable-model-invocation: true` is removed from `SKILL.md`, so the skill can be invoked directly. The branch is merged into `main` by PR.
**The user's review answers (2026-12-16),** after watching the first minute of `m09s1.mp4` and calling it "excellent":
- **One look per course, accent kernel only.** The user's words: "one look/theme per coursework across all the videos of this coursework, which is basically each video for each module". The accent colour means the kernel and nothing else, in every video; other emphasis uses ink weight, size, line weight and shape. The earlier "decide the accent per module" suggestion was wrong (it contradicts D13) and is withdrawn. The user's comment on being asked: "u've answered ur own question". `SKILL.md` no longer lists the accent as an open question.
- **Decoration labels stay.** The user's words: "no, let it be, it can rather turn out to be valuable later on." On-screen words that are in neither the narration nor the README (the 24 filler labels in scene 04, the CIFAR-10 class names in scene 08, the mirrored "overfitting" in scene 01) were found in the run. The skill's text rule covers numbers and formulas only (`text-check` N1 to N4), and the brief says words come from the narration. No check for words is added.
- **The hook's first 3.3 s of dashed slots stays.** The user's words: "Leave it".
- **Audio: nothing off.** The user's words: "Nothing off". Pronunciation of "R e L U", "S G D", "C I F A R" and the timing of spoken numbers were fine.
- **Seams: waiting.** The user saw no abruptness in the first minute and asked for the cut times to check the rest (19 cuts, 0:26.6 to 11:20.5). No change to hard cuts until they answer.
- **Not answered yet:** the sparse left-weighted layouts, and the single-object slides accepted as staged where the render gate said "steady drift".
- **Open, not decided:** one video per module versus one per section. The skill's planning step proposes a split above about 25 minutes of narration; a whole of module 9 sections 1 to 6 would be about 118 minutes at the section-1 ratio (an estimate). Asked of the user, unanswered.

### D51 · At most 6 scene authors at the same time, enforced in code — settled
**Why it came up (2026-12-16):** on another laptop (a DeepSeek harness) the conductor started 20 scene authors at once ("scene author: 55 to 74") and the machine ran very hot. The skill said "pool size 6 (the user's setting)" in words only; no tool stopped a seventh author.
**The user's words:** "only make the language of the parallel no. of scenes being processed to strictly that number: 6. also can we restrict it in code as well, so that if the LLM of the agent tries to play funny business we can cut it?"
**Decision:** 6 is fixed, not a setting. `SKILL.md`, `pipeline.md` and `harness-notes.md` say so. `tools/ops/pool.mjs` holds the constant `POOL_MAX = 6`, and `stage-ledger.mjs begin` of stage 23a, 23b or 23c in a scene-author ledger (`W/ledger-segNN`) exits 4 with "POOL FULL" when six other authors are active, under one lock so two starts at the same instant cannot both take the sixth slot. An author is active from its first scene-stage begin until it ends 23c; between its own stages it keeps its slot. There is no flag that skips the check. `pool.mjs status` shows who is active; `pool.mjs release --agent segNN --reason "..."` frees the slot of an author that died. The scene-author brief tells a refused author to stop and report "pool full, not started".
**Limits, stated:** the code stops an author from starting its work. It does not stop a harness from creating the agent process, and an agent that edits the ledger files by hand can get round it. It catches an over-eager conductor. Rendering is not covered: `render-film.sh` still starts every segment's Chrome at once; the user has not decided a render cap.
**Tests:** `tests/ops/pool.test.mjs` (7 authors, the seventh refused with exit 4; stage moves keep the slot; a redo is refused when full; release; no bypass flag; seven starts at the same instant give exactly six).

### D52 · One video at a time, sequentially — settled
**Why it came up (2026-12-16):** two videos (module 9's compressed study cut, and a video from a written answer) were produced in one session, interleaved: the second video's scene authors took the 6-slot pool first, then the first's, and both runs' stage windows ran over the same clock. Each showed 6.4 h wall clock, and the conductor proposed sharing the scene pool across the two videos to shorten the total.
**The user's words:** "no, i dont agree with this, the video gen should be sequential in manner. at a time only 1 video was supposed to be generated."
**Decision:** a run makes ONE video. A section split into several videos (10a) is several separate, complete runs, one after another: video 1 is finished through publish (25b) before video 2's work folder is created. Never interleave two videos — two work folders in flight, two films in one scene pool, one film's scenes authored while the other renders. The 6-author scene pool (D51) belongs to one film at a time. `SKILL.md` (rule 15 and the 10a note) and `pipeline.md` (10a) say so.

### D53 · Every question is asked before the run; nothing is asked mid-run — settled
**Why it came up (2026-12-16):** following the skill text ("If the user is reachable, show it and ask"), the conductor asked "keep the look?" after segment 1's contact sheet. The user was away and the run stood still: the ledgers show no stage open between 09:30:36Z and 12:09:55Z — 159.3 min of a 367.4 min span, while every other handover was under 3 min. That gap is most of the 6.4 h wall clock (383 min) and none of it was the pipeline working.
**Decision:** all four questions go in the one opening question round (SKILL.md section 1): the source section, the work folder, the series look, and — for the first video of a series — the theme (light or dark). Nothing is asked later. A look sample (segment 1's contact sheet) and the finished scenes go to the user in the final answer for them to judge, and the run keeps going; it is not a gate. `SKILL.md` (section 1 and the "First video of a series only" bullet), `references/pipeline.md` (setup step 3, 10a, "First video of a series") and `references/look.md` say so.

### D54 · Publish is compulsory, thumbnail included — settled
**Why it came up (2026-12-16):** after two videos were delivered, the user read the skill and found stage 25 marked optional. The deliverables existed for both videos, but the skill text told a future run it could stop at 24c.
**The user's words:** "hey, the subtitle, YT video title and YT description with chapters i guess was mistakenly left optional in the skill, that is compulsory!!" then "and a YT relevant thumbnail, attractive enough as well per video obviously".
**Decision:** stage 25 is compulsory in full: 25a (upload title, YouTube description with chapters, subtitles) and 25b (thumbnail, which must be relevant to that video — a moment of its own scenes — and attractive at phone size, judged at 320x180 as well as 1280x720). A run without `chapters.json`, `captions.srt`, `title.txt`, `description.md` and `thumbnail.png` in `W/final/` (and the copies in `final/publish/<videoIndex>-<slug>/`) is unfinished. `SKILL.md` (description, stage table, stage paragraph, Output, "Answer with"), `references/publish-guide.md`, `references/pipeline.md` and `tools/ops/stages.json` (the 25* row) say so; the report carries the title, the chapter table, the caption-check result and the thumbnail hook and still.

### D55 · Pictures, not text: a seventh scene check measures text on screen — settled
**Why it came up (2026-12-25):** planning a nine-video series on a protocol course (abstract: methods, flags, rules), the user asked whether the skill pushes pictures over text. **The user's words:** "do any of ur files/instructions in the skills focus much more on pictorials, visuals, images, etc. over just a fucking written blob of text shown on the screen and being narrated? because natuarlly the latter is just extremely shittier, forget about going viral i will rather start getting hate comments." Then, of the proposed changes: "all 7 steps (0 to 6) suggested are excellent, please proceed with them first".
**Finding:** the guidance was right ("a picture that performs the mechanism… not a slide of bullet text", scene-guide section 4, taste rules) but only slide LAYOUTS were enforced (lint G5: D1, C7). Nothing measured how much text is on screen: a centred paragraph repeating the narration passed every check.
**Decision:** a seventh pre-render check, `tools/scene/density-check.mjs`, run by `run-checks.mjs` and `scene-status.mjs`. At the dense sample times it groups visible text into runs (word-by-word spans on a line and tightly stacked lines are one run; `data-grid` / `data-ui` exempt) and fails D1 a run over 6 words (8 for a `data-header` title), D2 over 15 words visible at once, D3 five or more consecutive narration words on screen; D4 warns above 12. Thresholds are constants, not flags (rule 14). Hard rules for authors in scene-guide section 4 and the taste rules (never-ship 11): text is a label, never the narration; every narrated idea is an object, motion or change of state; at most one storyboard row in five is a text-only change; abstract ideas get a concrete picture. The script guide asks for sentences that can be drawn and a concrete `visual` per segment.
**Built so far:** the check, 10 tests (`tests/scene/density-check.test.mjs`: unit tests of words, runs and echo; browser tests of D1, word-span D1, D2, D3, the grid exemption, run-checks wiring); the fixture scene slimmed to labels so it passes. **Not yet:** measured on a real film.

### D56 · An independent coverage audit with fix rounds before the text is locked — settled
**Why it came up (2026-12-25):** the user's words: "have an oversight to the subsequent scripts generated by the sub agents so as to reprimand the sub agents in case they miss something from the README of that module. because proper coverage is of utmost importance." The tools (`check-all.py`) prove every source line is narrated or omitted with a reason; they cannot judge the reason, a distortion, or a chain told as a list.
**Decision:** a new stage **20b**, between the script (20a) and the lock. A fresh coverage auditor (never the script agent; template `references/agent-briefs/auditor-agent.md`, role `auditor` in `agent-brief.mjs`, ledger `W/ledger-auditor`) writes `W/script/AUDIT.md`: findings by source line, category (MISSING, DISTORTED, CHAIN, POINTER, UNNATURAL, SLOP, HOOK, RETENTION, OVERREACH) and severity. The conductor adds its own reading, merges one numbered list per round (`FIX-ROUND-<n>.md`) and sends it to the SAME script agent, which answers FIXED or DISPUTED per item; the auditor re-audits those items; the conductor adjudicates against the source. At most three rounds; an open MUST item is reported, never dropped. Only then is the text locked. The allowed omission reasons are listed in script-guide section 3. The auditor also checks the packaging in 25a (D58). Not a student test (D5 stands): it checks fidelity and the chain against the source, not a learner's understanding.

### D57 · The thought chain is spoken, section to section — settled
**Why it came up (2026-12-25):** the user's words: "aim of the videos: properly convey the thought transitions and the contents of the module", and "u do understand the whole thought chain pattern with which the whole of origins, and then the whole transition from one module to its next module was written right?"
**Decision:** where the source is written as a chain of reasoning (a question, the first attempt, why it breaks, the fix, the closing question that leads on), the narration speaks every link in the source's order, each section opens on its question and ends on what to keep plus the bridge question into the next. Compatible with D30/D31: the bridge looks forward and stands alone. In `SKILL.md` rule 1 and script-guide section 2; checked by the auditor as CHAIN.

### D58 · YouTube packaging rules: title, description, chapters, subtitles — settled
**Why it came up (2026-12-25):** the user's words: "i guess i forgot to mention that these are supposed to be viral YT videos as well. so that structure of subtitles, proper title, description and chapters will also be needed." (and, of thumbnails, D54 already holds).
**Decision:** publish-guide, "Packaging for YouTube": the script agent proposes titles, chapter titles and a blurb; the conductor chooses; the auditor checks every promise is delivered. Title at most 70 characters with the searchable subject in the first ~40, no clickbait the video does not pay off; description's first two lines carry the hook and subject, then the blurb, the chapter block, a series block with link placeholders (never invented URLs) and at most three hashtags; chapter titles in the viewer's words; subtitles uploaded as a manual track.

### D59 · The skill is course-neutral; series decisions live in the series look — settled
**Why it came up (2026-12-25):** starting a series for a second course (a protocol course) showed course-specific text inside the generic skill: `SKILL.md` stated "the accent means the kernel… for every video of the course" (D50, the CNN coursework) as if for every course, and the taste rules named "the paper ground, the cell grid". Also, motionmaxxing's own world reference lists "grid patterns" as decoration, a slop tell, outside a subject whose data is a grid. Approved by the user with the other steps ("all 7 steps (0 to 6) suggested are excellent").
**Decision:** series decisions (the accent's meaning, what is emphasised without colour, the theme) are recorded once per course in that series' `look.md` under "Series decisions" and read from there; the CNN decision stays as an example. `references/look.md` adds the ground rule: a surface with light and texture derived from what the subject is made of; a background grid only when the data is a grid.

### D60 · Resolve the skill's symlinked path before using it — settled
**Why it came up (2026-12-25):** the installed skill is a symlink (`~/.claude/skills/<name>` into this repository). `T = $S/../explainer-video-from-coursework/tools` then reached two different folders: `ls $S/..` follows the link, `cd $S/..` (and shells that resolve logically) do not, and a command built that way found no `render.mjs`.
**Decision:** `SKILL.md` section 0 and `pipeline.md` say to resolve first: `S=$(cd "$S" && pwd -P); T=$(cd "$S/../explainer-video-from-coursework/tools" && pwd -P)`, and to put the resolved paths in every brief.


## Old numbers to new

| Old | New |
|---|---|
| D1 | D1 |
| D2 | D2 |
| D3 | D3 |
| D8 | D4 |
| D9 | D5 |
| D10 | D6 |
| D11 | D7 |
| D12 | D8 |
| D13 | D9 |
| D14 | D10 |
| D15 | D11 |
| D16 | D12 |
| D17 | D13 |
| D18 | D14 |
| D19 | D15 |
| D20 | D16 |
| D21 | D17 |
| D22 | D18 |
| D24 | D19 |
| D25 | D20 |
| D26 | D21 |
| D28 | D22 |
| D29 | D23 |
| D30 | D24 |
| D31 | D25 |
| D32 | D26 |
| D33 | D27 |
| D34 | D28 |
| D35 | D29 |
| D36 | D30 |
| D37 | D31 |
| D38 | D32 |
| D39 | D33 |
| D40 | D34 |
| D42 | D35 |
| D43 | D36 |
| D45 | D37 |
| D46 | D38 |
| D48 | D39 |
| D49 | D40 |
| D50 | D41 |
| D51 | D42 |
| D53 | D43 |
| D54 | D44 |
| D55 | D45 |
| D23 | inside D13 |
| D6 | inside D6 |
| D41 | inside D12 |
| D52 | inside D12 |
| D44 | inside D31 |
| D47 | inside D38 |
| D27 | inside D22 |
