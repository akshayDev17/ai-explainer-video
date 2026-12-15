---
name: motionmaxed-explainer-video-from-coursework
description: DRAFT, not runnable yet. Turn coursework notes into narrated explainer videos with creative free-HTML scenes, measured Gemini narration and line-anchored beats. Built as a spike result; do not invoke until this notice is removed.
disable-model-invocation: true
---

# motionmaxed-explainer-video-from-coursework (draft)

**Status: draft skeleton.** The pipeline is being proven by a spike (see the repository's `docs/decisions.md` and `docs/spike-coverage.md`). This file already carries the requirements the skill must keep when it runs anywhere, without the repository's CLAUDE.md. Sections marked *(open)* are not decided.

## Who the videos are for (D36)

The videos are the library of a YouTube channel for a coursework (the first one: a CNN and computer-vision course). The same videos are used in the author's online class, and selected sections are played alone at the author's company. So:
- A video must be exciting to watch, not the course notes read aloud. Every scene shows the mechanism being narrated.
- Never speak a bibliography, citation key, reference number or "see the paper" pointer. Name an author or a result when it helps the idea; that is attribution, not citation.
- Open every video with a hook inside its first 20 seconds (D44).
- Plan for sections being played alone: a section says what question it answers when it starts and what the viewer should keep when it ends, and does not lean on "as we saw" or "in a later module" (D44).
- The chapters the publish stage makes, each with a title, are the clip boundaries (D44).
- Narration style and scene pacing are set for a YouTube viewer, not a reader (D44).
- *(open, D45)* An audience pass in the script step that only adds the hook, recap and standalone lines, never cuts. Not decided; these requirements have no implementation route until it is.

## Principles that already hold
- The list of optimizations, with measured effect and consent status, is in `OPTIMIZATIONS.md` beside this file.
- Never trade quality for speed by lowering thinking effort or using a weaker model on any stage (D40). Time is saved by parallel scene authoring (segment 1 sets the component kit, the other segments are authored in parallel from it) and by letting scripts, not the agent, do bookkeeping such as the number-to-source-line trace table.
- Optimizations are configurable and never imposed (D39): GPU rendering, JPEG frame transport, frame skipping and parallel segments are options with a named default and a measured effect. Ask the user before enabling one, show what it buys, and record the choice in the film's render config. A lever that can change pixels (JPEG, frame skipping) is never on without consent.
- Explainability over length: never trim narration or a video to fit a time box. A long section is split into more segments at sentence boundaries (D18).
- The source material is text only; the skill derives one look per series from it and reuses it (D17).
- Scenes are free HTML, a pure function of time, with beats declared against narration line indices, never bare seconds (D8, D21).
- Voice is Gemini TTS only; the key is read from the host's secret store at call time and never printed (D10).
- Every stage records its time, tokens (read from the harness, "unavailable" where none, never estimated), attempts, revisions, harness and model, and every run keeps a handoff note on disk so another model or harness can resume (D11 to D13).
- A vision model reviews contact sheets of every scene; if the model cannot see images the skill alerts the user instead of skipping the review (D25).

## Pipeline
*(open: filled in from the spike results; the stages are plan, script, audio, alignment, beats, scenes with pre-render checks, render, assembly, review, publish.)*
