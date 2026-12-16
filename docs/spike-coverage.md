# Spike coverage matrix

One row per decision in `docs/decisions.md`. The spike report is not finished until every row is **pass**, **fail**, or **not testable here** (with the reason), each with evidence (a command output or a file). A blank row fails the spike. Every check that can fail has a seeded fault: a known defect injected on purpose, which the check must catch. An independent agent, not the builder, audits this matrix against `decisions.md`.

| Decision | Check in the spike | Pass criterion | Seeded fault (check must fail on it) |
|---|---|---|---|
| D1 third skill on main | Skill folder `motionmaxed-explainer-video-from-coursework` exists beside the two others, one plugin, one version | Directory and manifest present | n/a (structure) |
| D2 reuse of shared stages | The two existing skills' own tests still pass after the shared tools change | Same results before and after; changes only additive | Break a shared tool's output format: existing tests must fail |
| D3 independence | Run the whole slice with `~/.claude/skills/motionmaxxing` unreadable | Slice completes; no path, `providers.sh`, ElevenLabs, brand or image-plate reference | Leave one reference in: the run must fail |
| D4 free HTML only | Slice scenes are HTML; no host-selection code | grep finds no diagram/code/svg host menu | n/a |
| D5 no student-test stage in the skill | grep the skill for the test stage | none found (the test exists in the spike only) | n/a |
| D6 Gemini only, sound optional | Narration from Gemini; no other TTS call; effects optional | Ledger shows one voice path | Add an ElevenLabs call: check fails |
| D7 token source | Per-stage tokens from this harness's adapter, "unavailable" where none | No estimated value anywhere in the ledger | Put an estimate in: ledger check fails |
| D8 attempts and revisions | Ledger rows for each stage attempt and each in-scene revision with a reason | Counts match the actual reruns | Do an unrecorded rerun: audit must notice |
| D9 switching and resume | Stop inside the scene stage, resume with a fresh agent from files only; handoff note present; per-segment saves | Resume re-verifies the previous stage and continues from the last finished segment; model and harness recorded | Delete a segment file: resume must redo only that segment |
| D9 (Q36) no-vision alert | The alert exists and fires when the model reports no image input | Alert code present (a real text-only model is not reachable here) | not testable here beyond presence |
| D10 neutral shared library | Shared stages are invoked through the library path, not in place | Both older skills and the new one call the same library | Point one skill at a stale copy: drift check fails |
| D11 absorbed gates, licence | `LICENSE`, `NOTICE` and change marks present; every gate flag logged as true fault or false alarm | No false flag on pixel-grid or equation scenes after retuning | Put edge numbers in a grid: retuned lint must not flag it, an actual stray corner label must |
| D12 extras out, 3D kept unused | No brand, image-plate or phone-kit files; no 3D scene in the slice and `hero3d` unused (the user declined the A/B and chose to keep it unused) | Files absent; `grep hero3d` in the scenes finds none | n/a |
| D13 look | Look derived once from the text and recorded; second segment reuses it | One look file; both segments read it | Change the look file mid-run: second segment must pick it up or the check fails |
| D14 long sections | A section over the word cap is split into segments | Concatenated narration equals the original word for word | Trim a word: the equality check fails |
| D15 metric | Seconds of video per wall-minute and tokens per finished minute, per stage | Computed from the ledger, with the run's CPU and render mode noted | n/a |
| D16 component kit | Components reused versus rebuilt, logged for the held-out scenes | A reuse table exists | n/a |
| D17 pre-render checks | Layout-overlap, beats against line indices, on-screen text against the script | All three run before any render | An overlapping label, a bare-second beat, a wrong number on screen: each must be caught |
| D18 render policy | One final-quality render per segment, time-range spot checks, frame skipping, holds, parallel on separate ports | Concurrent renders each produce their own video | Reuse one port: the wrong-video guard must trip |
| D19 names | Skill and tool names exact | Names match the glossary | n/a |
| D20 contact sheets | One sheet per scene at beat onsets, one of the seams | Both exist and cover every beat and join | n/a |
| D21 git workflow | Branch cut from a freshly fetched `main`; pushed early | `git log` and reflog show it | n/a |
| D22 spike design | The held-out rule is followed: material drawn by a recorded seeded rule, never read by the orchestrator | Seed, unread list and draw recorded before opening | Hand-pick a section: audit must fail it |
| D23 user review | Every video produced is in front of the user, with narration, and their verdict is recorded | Verdicts in the report | n/a |
| D24 ask versus act | Each user-owned choice is quoted in `decisions.md` or open in the handoff | None decided silently | A user-owned choice taken without an "open" tag: audit must flag it |
| D25 videos location | All videos in `videos/`, gitignored | `git check-ignore` confirms; no video elsewhere | n/a |
| D26 and D27 script generation | Coverage ledger with omissions, ADDED list, trace table, Python number log, weak-student test with an independent key writer | All five artifacts exist; every number traces | Add an untraceable claim: the trace check must flag it |
| D28 page contract | A real held-out scene (`__seek` only) renders through the shared renderer via the html host adapter | Frames match the scene's own seek output on identical flags | A scene whose seek is not awaited: the stale-frame check must flag it |
| D29 render mode | One Chrome mode and flag set recorded per film; a GPU-versus-software A/B of the same frames made for the user | Mode in the ledger; both modes' stills shown to the user | Render one segment in the other mode: the mode-pin check must fail the film |
| D30 audience | Narration speaks no citation key or bibliography; hook in the first 20 s; each section states its question and takeaway | 0 bracketed keys; hook and standalone framing present (open, D31) | Insert `[zeiler2014visualizing]` into a segment: the check must flag it |
| D31 audience points (a) to (d) | Hook in the first 20 s; each section states its question and takeaway with no pointers to other modules; chapters titled as clip boundaries; narration and scene pace for a viewer | Each met or not met on the film, with the user's verdict on feel (D23) | A "later module" pointer inserted into a segment: the standalone check must flag it |
| D32 skill carries its own requirements | Every rule in CLAUDE.md "Design decisions in force" has a counterpart in the skill's `SKILL.md` | Diff of the rule list shows none missing | Delete one rule from `SKILL.md`: the diff must flag it |
| D33 optimizations configurable and consented | Each speed option in the film render config with default, measured effect and consent; JPEG and frame skipping off in finals | Finals report png and no skipping; `OPTIMIZATIONS.md` lists each | Render a final segment with frame skipping on while the config says off: `mode-pin-check` must fail the film |
| D34 time levers | Parallel scene authoring measured; script-built trace table compared with the hand table; no lower effort or smaller model on any stage | (1) measured or marked untested, (2) measured with seeded faults, (3) every ledger row on the strongest, unchanged model | Wrong digit in narration: the trace builder must flag it |
| D35 adapter and render tools land in the shared tools | PR #15 merged; the older skills' default behaviour unchanged | `npm test` counts identical before and after plus the new tests; legacy Chrome argv identical | Change a default in a shared tool: the legacy-argv test must fail |
| D36 sync tolerance | n/a (the user accepted a lag under 1 s between a word and its picture) | Decision recorded with the measured lag | n/a |
| D37 slice review verdict | The user's verdict on `final/m08s3-slice.mp4` recorded | Verdict in `decisions.md` | n/a |
| D38 frame skipping consent | Skipping is on only when the film render config says so; `mode-pin-check` fails any segment whose skipping differs from the pin | The mismatch test passes in `test/html-host-adapter.test.mjs` | A segment with skipping on against a pin of off: the check must fail the film |
| D39 storyboards before the audio exists | A duration estimator from word count exists; beats still anchored to measured lines and words | Not built yet: not testable here | Estimate off by 20%: the build step must report the shortfall |
| D40 other moves of the 20-minute plan | Look, publish, plan and orientation run alongside the scenes; streamed script with frozen text; scripted handoff and commit; scripted gate and assembly bookkeeping | Not built yet: not testable here | n/a |
| D41 concurrent direct TTS calls | `build-audio.mjs --concurrent N` with a quota fallback to one batch job | 9 offline tests pass (in-flight cap, segment order, quota fallback, non-quota failure, default path unchanged, usage error) | Remove the cap: the in-flight test must fail |
| D42 frame rate | The film render config records 30 fps | `film-render-config.json` shows fps 30 | n/a |
| D43 small numbers in the trace check | Attached small numbers trace, incidental ones are ignored | Seeded faults: "stride five" and "version four" flagged WEAK, "one of the layers" ignored | Run `trace_build_faults_small.py`: each fault must be caught |
| D44 operands stay on the traced path | Operand mentions traced as before | Mutation test recorded: about 22% of off-by-one operand changes flagged | n/a |
| D45 one branch for the skill work | Skill draft, decision log and matrix on `docs/decisions-render-contract`, `main` merged in | `git log` shows one branch | n/a |
| D46 skill layout | The skill folder holds SKILL.md, references, runtime, components, tools/{scene,script,ops,publish} and tests; no tool mentions a spike folder, `~/.claude/skills` or an absolute path | `tests/scene/hygiene.test.mjs` passes | Add an absolute path to a tool: the hygiene test must fail |
| D47 unattended build | The decisions taken are logged (D49, D50); the work was merged only after the dry run | Entries exist | n/a |
| D48 concurrent TTS in the skill branch | `build-audio.mjs --concurrent N` present with its tests | `test/tts-concurrent.test.mjs` passes | Remove the in-flight cap: the cap test must fail |
| D49 decisions while packing | Each builder's decisions listed in the log | Entry exists | n/a |
| D50 dry run and review | The skill invoked on an unseen section produced a finished mp4 with narration | mp4 exists, duration within one frame of the narration, run report with the proper number, review sheets looked at | A segment missing its scene: `scene-status` must report it REDO |
| D51 pool of 6 in code | A seventh scene author cannot begin a scene stage; the docs say 6 is fixed | `tests/ops/pool.test.mjs` passes, including seven simultaneous starts | Raise POOL_MAX to 7: the seventh-refused test must fail |

**Limits of this guarantee.** It covers the decisions in `decisions.md`. If a decision is missing from that log, nothing tests it, so you should read the log for omissions. It does not prove the skill is bug-free. It does not cover things that can't run here: a real switch to another harness and other harnesses' token adapters.
