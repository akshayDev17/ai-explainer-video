# Spike coverage matrix

One row per decision in `docs/decisions.md`. The spike report is not finished until every row is **pass**, **fail**, or **not testable here** (with the reason), each with evidence (a command output or a file). A blank row fails the spike. Every check that can fail has a seeded fault: a known defect injected on purpose, which the check must catch. An independent agent, not the builder, audits this matrix against `decisions.md`.

| Decision | Check in the spike | Pass criterion | Seeded fault (check must fail on it) |
|---|---|---|---|
| D1 third skill on main | Skill folder `motionmaxed-explainer-video-from-coursework` exists beside the two others, one plugin, one version | Directory and manifest present | n/a (structure) |
| D2 reuse of shared stages | The two existing skills' own tests still pass after the shared tools change | Same results before and after; changes only additive | Break a shared tool's output format: existing tests must fail |
| D3 independence | Run the whole slice with `~/.claude/skills/motionmaxxing` unreadable | Slice completes; no path, `providers.sh`, ElevenLabs, brand or image-plate reference | Leave one reference in: the run must fail |
| D8 free HTML only | Slice scenes are HTML; no host-selection code | grep finds no diagram/code/svg host menu | n/a |
| D9 no student-test stage in the skill | grep the skill for the test stage | none found (the test exists in the spike only) | n/a |
| D10 Gemini only, sound optional | Narration from Gemini; no other TTS call; effects optional | Ledger shows one voice path | Add an ElevenLabs call: check fails |
| D11 token source | Per-stage tokens from this harness's adapter, "unavailable" where none | No estimated value anywhere in the ledger | Put an estimate in: ledger check fails |
| D12 attempts and revisions | Ledger rows for each stage attempt and each in-scene revision with a reason | Counts match the actual reruns | Do an unrecorded rerun: audit must notice |
| D13 switching and resume | Stop inside the scene stage, resume with a fresh agent from files only; handoff note present; per-segment saves | Resume re-verifies the previous stage and continues from the last finished segment; model and harness recorded | Delete a segment file: resume must redo only that segment |
| D13 (Q36) no-vision alert | The alert exists and fires when the model reports no image input | Alert code present (a real text-only model is not reachable here) | not testable here beyond presence |
| D14 neutral shared library | Shared stages are invoked through the library path, not in place | Both older skills and the new one call the same library | Point one skill at a stale copy: drift check fails |
| D15 absorbed gates, licence | `LICENSE`, `NOTICE` and change marks present; every gate flag logged as true fault or false alarm | No false flag on pixel-grid or equation scenes after retuning | Put edge numbers in a grid: retuned lint must not flag it, an actual stray corner label must |
| D16 extras out, 3D kept | No brand, image-plate or phone-kit files; a 3D-versus-flat A/B in the slice | Files absent; A/B produced for the user | n/a. **A/B not run: the user did not want it (D41); D16's 3D question stays open.** |
| D17 and D23 look | Look derived once from the text and recorded; second segment reuses it | One look file; both segments read it | Change the look file mid-run: second segment must pick it up or the check fails |
| D18 long sections | A section over the word cap is split into segments | Concatenated narration equals the original word for word | Trim a word: the equality check fails |
| D19 metric | Seconds of video per wall-minute and tokens per finished minute, per stage | Computed from the ledger, with the run's CPU and render mode noted | n/a |
| D20 component kit | Components reused versus rebuilt, logged for the held-out scenes | A reuse table exists | n/a |
| D21 pre-render checks | Layout-overlap, beats against line indices, on-screen text against the script | All three run before any render | An overlapping label, a bare-second beat, a wrong number on screen: each must be caught |
| D22 render policy | One final-quality render per segment, time-range spot checks, frame skipping, holds, parallel on separate ports | Concurrent renders each produce their own video | Reuse one port: the wrong-video guard must trip |
| D24 names | Skill and tool names exact | Names match the glossary | n/a |
| D25 contact sheets | One sheet per scene at beat onsets, one of the seams | Both exist and cover every beat and join | n/a |
| D26 git workflow | Branch cut from a freshly fetched `main`; pushed early | `git log` and reflog show it | n/a |
| D27 and D28 spike design | The held-out rule is followed: material drawn by a recorded seeded rule, never read by the orchestrator | Seed, unread list and draw recorded before opening | Hand-pick a section: audit must fail it |
| D29 user review | Every video produced is in front of the user, with narration, and their verdict is recorded | Verdicts in the report | n/a |
| D31 videos location | All videos in `videos/`, gitignored | `git check-ignore` confirms; no video elsewhere | n/a |
| D32 and D33 script generation | Coverage ledger with omissions, ADDED list, trace table, Python number log, weak-student test with an independent key writer | All five artifacts exist; every number traces | Add an untraceable claim: the trace check must flag it |
| D34 page contract | A real held-out scene (`__seek` only) renders through the shared renderer via the html host adapter | Frames match the scene's own seek output on identical flags | A scene whose seek is not awaited: the stale-frame check must flag it |
| D35 render mode | One Chrome mode and flag set recorded per film; a GPU-versus-software A/B of the same frames made for the user | Mode in the ledger; both modes' stills shown to the user | Render one segment in the other mode: the mode-pin check must fail the film |

**Limits of this guarantee.** It covers the decisions in `decisions.md`. If a decision is missing from that log, nothing tests it, so you should read the log for omissions. It does not prove the skill is bug-free. It does not cover things that can't run here: a real switch to another harness and other harnesses' token adapters.
