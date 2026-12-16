# ai-explainer-video

Read `GLOSSARY.md`, `docs/adr/`, `docs/decisions.md` (every decision, with the user's words) and `docs/spike-coverage.md` before designing or building anything. Use the glossary's terms exactly.

## Working in this repo
- Develop on short-lived branches cut from a freshly fetched `main`. Run `git fetch` at the start of work and before every commit, push early, merge `main` into the branch before opening a PR, and merge by PR. Never commit videos (`*.mp4` and `out/` are ignored). No co-author or agent-name trailer in commit messages.
- Never edit the installed motionmaxxing skill. The motionmaxed skill carries its own absorbed copy, with `LICENSE` and `NOTICE` kept and every change marked.
- **Videos live in `videos/` in this repo (gitignored), one subfolder per spike or run,** until the motionmaxed skill is perfected. Every spike and test video, with narration attached where it has any, goes there and nowhere else: not `/tmp`, not another repo.
- Anything throwaway is marked "PROTOTYPE - throwaway" in every file and lives on a `spike/*` branch that is never merged.

## Design decisions in force (full log and reasons: `docs/decisions.md`)
- **Time levers (D34):** parallel scene authoring after the first segment sets the kit, and a script-built trace table, are agreed; lowering thinking effort or using a smaller model is rejected, never do it.
- **Optimizations are listed in `skills/motionmaxed-explainer-video-from-coursework/OPTIMIZATIONS.md`** (option, default, measured effect, consent); add every new one there.
- **Optimizations are configurable and consented (D33).** Never turn a speed lever on silently: each is an option with a default and a measured effect, the user is asked first, the choice is recorded. Consented: GPU on, parallel segments. Not yet: JPEG transport, frame skipping.
- **CLAUDE.md is a crutch (D32).** The skill must stand on its own: any rule it needs when run elsewhere goes into its own `skills/motionmaxed-explainer-video-from-coursework/SKILL.md`, not only here. This file keeps development-only rules (spikes, repo workflow).
- **Audience (D30, D31):** the videos are the library of a YouTube channel for the CNN and computer-vision coursework, are used in the author's online class, and are played in part (selected sections) at the author's company. They must be exciting and worth watching, not read-aloud notes: hook early, each section able to be played alone, no spoken bibliography or citation keys (author names only). Spike 2 runs as designed and is not redone for this (the user's call); points (a) to (d) are accepted (D31): hook in the first 20 s, sections playable alone, chapters as clip boundaries, viewer-paced narration and scenes; the audience pass in the script step was withdrawn by the user, so how the hook and standalone framing reach a script is not decided yet.
- **Skill:** `motionmaxed-explainer-video-from-coursework`, a third skill in the same plugin on `main` (D1, D19). It owns what it absorbs and depends on no parent skill: shared tools (audio, alignment, rendering, assembly) live in a neutral library all skills use as equals (D3, D10).
- **Scenes:** free HTML only, no host menu (D4). The skill absorbs motionmaxxing's runtime, taste rules and render gates, retuned for explainers so equations and pixel grids are not flagged, with `LICENSE` and `NOTICE` kept and changes marked (D11). Left out: brand capture, generated image plates, the phone UI kit. The 3D hero code stays in the runtime copy, built into no scene (D12). The component kit grows only from components that actually repeat (D16).
- **Look:** the course supplies only text; the skill derives one look per series from it and reuses it (D13).
- **Voice:** Gemini TTS only; sound is narration plus optional local effects, no paid music (D6).
- **Script:** long sections are split into more segments, never trimmed (D14). The skill has no student-test stage (D5).
- **Before any render:** beats declared against narration line indices and validated; an automated layout-overlap check; on-screen numbers and formulas checked against the script (D17).
- **Render:** each segment once at final quality, time-range spot checks, frame skipping on page state, holds over creep, segments in parallel on separate ports (D18).
- **Review:** one contact sheet per scene at beat onsets and one of the seams; a vision model is required, and if the model cannot see images the skill alerts the user instead of skipping (D20, D9).
- **Observability:** per stage, time, tokens (harness adapters, "unavailable" when none, never estimated), stage attempts and in-scene revisions, each with harness and model (D7, D8). Headline metric: seconds of finished video per wall-clock minute and tokens per finished minute, per stage (D15).
- **Resumable:** all state in files, a handoff note rewritten every stage, resume verifies the previous stage first, the scene stage saves per segment (D9).

## Spikes and tests (these rules exist because the first spike broke them)
- **Write the design down before building, as the record of what was agreed in conversation.** A list of questions is not a design: state what is rendered, with or without narration, what is compared, and what is measured. The user's decisions are taken in conversation; the written design is not a second approval gate.
- **A spike tests the proposed skill itself, as one thin end-to-end slice through every stage** (script, audio, alignment, beats, scene, layout check, render, assembly, review), not one stage.
- **Test material must be held out.** The development set is whatever the design was built and tuned on (currently M1). Evaluation uses material drawn by a rule fixed before looking (a seeded random pick) that was never read, edited or tuned against in the session; evaluation numbers are measured before any fixing, and the final skill is also judged on a source from a different course.
- **Measure per stage: time, tokens, attempts and revisions, and the harness and model that did it.** Tokens come from a harness adapter, and are recorded "unavailable" where no adapter exists, never estimated.
- **Every video produced, tests included, goes to the user for review** (stable path, narration attached, 2 to 4 specific questions). Gate numbers are not the verdict.

## Spike completeness
- `docs/spike-coverage.md` is the contract. The spike report is not finished until every row is pass, fail or "not testable here", each with evidence, and each check that can fail has had its seeded fault caught. An independent agent audits the matrix against `docs/decisions.md`. A decision with no row is a bug in the matrix: add the row before running.

## Script generation (spike only, until it is folded into the skill)
This is how the M1 script was made, with the fidelity controls it lacked. The writer is a fresh agent given only the source text and this section, never an earlier script as a template.
1. **Read the whole source section, every line.** No partial reads.
2. **Build a coverage ledger first:** every heading, number, formula, definition and worked example in the source, each mapped to a narration section, or to an explicit omission with a reason. Nothing is silently dropped.
3. **Write the narration section by section,** by hand, in the order the source's own chain gives. Define every symbol and term before first use, show the working for every number, and keep full precision through intermediate steps so a listener's arithmetic reproduces the stated result. Say "area" or "length" aloud where units are squared. Never trim to fit a length.
4. **Tag every claim that is not in the source as ADDED** (a general-knowledge gloss, a reworded reason, an example) with its type. The script's faithfulness report lists them. A reworded reason must not change the source's claim; an invented reason is rejected.
5. **Trace table:** every number and definition in the narration points to a source line. Anything that cannot be traced is flagged, not shipped.
6. **Recompute every stated number in Python** and keep the output.
7. **Spike only: weak-student test per section.** The answer key is written by a different agent from the source alone, before it sees the script. Fresh student agent (smallest model) reads only the script and answers; every NOT EXPLAINED, undefined word or number it cannot reproduce is fixed by adding definitions, working or derivation lines (never by cutting), then re-tested with a new student. This test checks understanding, not fidelity; steps 2, 4 and 5 check fidelity. It is not part of the skill (decision D5).
8. **Outputs:** the narration, the coverage ledger with omissions, the ADDED list, the trace table and the number log, all in the video's work folder.

## Decisions
- Record every decision in `docs/decisions.md` the moment it is made: the question, the options, the recommendation, the user's decision in their words, and a status. Never decide silently; list open decisions as open. The user re-grills from this file.
- Decisions that are the user's (scope, look, anything changing what they see or a run's cost) are settled in conversation. Steps inside agreed scope are taken without asking, and a separate design document is not a second approval gate.

## A spike must cover (checklist, from the first spike's misses)
Plan with the completeness proof; script and the split of long sections (never trim); look derivation from the text; Gemini audio and alignment; beat export and validation; the html scene; layout-overlap check; on-screen-text faithfulness check; window render with the pinned mode; speed levers (GPU render, JPEG transport, parallel segments); assembly with at least two segments and the seam; contact-sheet review (vision model required, alert the user if the model cannot see); a stop-and-resume by a fresh agent from files only; every motionmaxxing gate flag logged as a real fault or a false alarm; components reused versus rebuilt; per-stage time, tokens, attempts, harness and model. Also: run the slice with the installed motionmaxxing skill unreadable, to prove independence (no `$SKILL` paths, `providers.sh`, ElevenLabs, brand capture or image plates); include a 3D-versus-flat A/B for the user; run two renders concurrently on separate ports and verify neither produced the other's video; interrupt inside the scene stage and resume from the last finished segment; run the publish stage (chapters and captions) once; exercise the shared stages through the neutral library, not in place. A check that the script is faithful to the source text is NOT yet decided (log it as open). Not testable on this machine: a real harness switch, other harnesses' token adapters, and the text-only-model alert (check only that the alert exists); say so in the report instead of claiming it. The skill has no student-test stage.

## Tooling quirks
- This machine's ffmpeg has no `drawtext`: contact sheets must not draw timecodes.
- Pin one Chrome render mode and flag set per film: GPU and software rasterising give different pixels.
- State lives in files, never in a conversation, so another model or harness can resume (see the handoff note in the glossary).
