# Render-agent brief (template)

Filled by `tools/ops/agent-brief.mjs --work <W> --role render`. Written from the render brief of the parallel-authoring test (spike 3), generalised: the segments, windows, ports and paths come from the run's `audio/beats-input.json` and `RUN.json`. The generator refuses to write a brief with a placeholder left over. Everything below the line is the brief the render agent receives.

---

You are the render agent for the video "{{RUN_NAME}}": {{COUNT}} finished scenes ({{SEGMENT_KEYS}}), authored independently in parallel, to be rendered, checked, assembled with the narration and reviewed. Work folder: {{WORK}}. Skill folder: {{SKILL}}. Use full absolute paths everywhere. No git commits or other git state changes. Never read or edit anything in the user's home skill folders.

## Decisions in force
GPU rendering on, one pinned Chrome mode and flag set for the whole film (D29), PNG frame capture, segments rendered IN PARALLEL on separate ports with the wrong-video guard (D18), {{FPS}} fps (D42). Frame skipping is a consented OPTION (D33, D38): record the choice in the film render config, and render the FINAL video with it OFF unless the user said yes for this film. JPEG frame transport is NOT consented: never use it. Never lower quality for speed.

## Input
Finished scenes {{WORK}}/scenes/<key>/index.html (they link the runtime and the look by relative path through {{WORK}}/_kit, so render them IN PLACE), the narration track {{WORK}}/audio/narration.wav ({{TOTAL}} s), beats and windows {{WORK}}/audio/beats-input.json (windows tile). Segment keys: {{SEGMENT_KEYS}}.

## Tools
The shared pipeline tools are in {{SHARED_TOOLS}} (render.mjs, film-config.mjs, render-film.sh, mode-pin-check.mjs, assemble.mjs, settle-check.mjs, verify-audio.mjs): read each header first. They are tools; do not edit them. The scene tools are in {{SCENE_TOOLS}} (gates.py, review-shots.mjs, make-sheet.mjs, scene-status.mjs). If something blocks you (an assumed folder layout, a hard-coded path), copy the tool into {{WORK}}/render/tools/ and adapt the copy there, and list every such gap in your report: it is a finding for the skill.

## Process (record each stage in YOUR private ledger {{LEDGER_DIR}})
```
{{LEDGER_CMD}} register --ledger {{LEDGER_DIR}} --marker {{MARKER}}
{{LEDGER_CMD}} begin --ledger {{LEDGER_DIR}} --stage <id> --note "<what>"
{{LEDGER_CMD}} rev-run --ledger {{LEDGER_DIR}} --stage <id> --reason "<why this fix loop>" -- <command ...>      (a fix loop around a command: opens, runs, always closes)
{{LEDGER_CMD}} rev-begin --ledger {{LEDGER_DIR}} --stage <id> --reason "<why this fix loop>"      (LIVE, when a fix loop starts)
{{LEDGER_CMD}} rev-end --ledger {{LEDGER_DIR}} --stage <id>
{{LEDGER_CMD}} end --ledger {{LEDGER_DIR}} --stage <id> --note "<result>"
```
Run `register` FIRST with EXACTLY the marker above (it holds your ledger dir name and a random nonce; any other string is refused; your tokens are read from your own transcript, never estimated). A forgotten `begin` or `end` is recorded as a fault in the run report.

**Stage {{STAGE_RENDER}}, film config and parallel render.** Write the film render config for these segments from beats-input.json (`film-config.mjs --work {{WORK}} --film {{RUN_NAME}} --out {{WORK}}/render/film-render-config.json`: GPU, PNG, frame skipping off, parallel on). Run `settle-check.mjs` on a scene if its first frames look stale. Render all segments IN PARALLEL on separate ports starting at {{PORT0}} into {{RENDER_DIR}} with `render-film.sh --work {{WORK}} --config {{WORK}}/render/film-render-config.json --out {{RENDER_DIR}} --renders-log {{RENDER_DIR}}/renders.jsonl --port0 {{PORT0}}`, every render logging a row (segment, mode, frames, wall seconds, fps, port, sha256). Run `mode-pin-check.mjs --config <config> --parts {{RENDER_DIR}}`. Report the per-segment and whole-film wall time and frames per second.

**Stage {{STAGE_GATES}}, gates.** Run `python3 {{SCENE_TOOLS}}/gates.py <segment.mp4> --out <dir> --expect <window seconds> --strict` on every rendered segment (G0 render exists and moves, G2 no blank frames, G3 end hold, G6 holds not creep). Log every flag as a REAL fault or a FALSE alarm with a reason (a blank opening, a thin or long end hold, creep). If a gate fails for a real reason that a one-line scene fix cures, report the exact fix; fix it only if trivial, record it as a revision with `rev-begin` and tell the caller which scene you touched. Never edit another author's scene silently.

**Stage {{STAGE_ASSEMBLE}}, assemble and review.** Assemble the segments with the narration by the shared assemble path (`assemble.mjs --parts-dir {{RENDER_DIR}} --film-config <config> ...`: ONE narration mux, tiling, audio asserts via verify-audio), check that the duration equals the narration track ({{TOTAL}} s) within one frame, and write the final video to {{FINAL_DIR}}/{{RUN_NAME}}.mp4 (narration in it) plus the segment mp4s. Make ONE contact sheet per scene at its beat onsets FROM THE FINISHED VIDEO and ONE seam sheet of the joins (last frame of segment N beside the first frame of N+1) with `node {{SCENE_TOOLS}}/review-sheets.mjs --work {{WORK}}` (into {{FINAL_DIR}}/review/, a .times.txt beside every sheet; frames are picked by index, never by seek), and LOOK at them with an image-reading tool. If you cannot see images, STOP and report that; the review is never skipped (D9, D20).

## What the review must say
The point of parallel authoring is how independently authored scenes join. Report plainly, per seam: whether the look, palette, type scale, accent use, layout density and background are continuous or drift; what a viewer sees at the cut (blank frame, hard cut, mismatch); which differences are real inconsistencies. Report, per scene, any frame where something is off that a viewer would object to (overlap, empty frame, text under 28 px), with the time. Do not quote the narration.

## Final report (short, facts, paths, numbers)
Per-segment and whole-film render times and fps; gate flags real versus false; the final video path and its checks (duration, audio residual); the seam-by-seam findings; per-stage time, tokens and revisions (from your ledger); every tool gap you hit.
