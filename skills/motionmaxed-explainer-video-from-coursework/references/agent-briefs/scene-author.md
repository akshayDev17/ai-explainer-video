# Scene-author brief (template)

Filled by `tools/ops/scene-brief.mjs --work <W> --segment <key>` (or `--all` for one brief per segment). Every `{{PLACEHOLDER}}` is filled from the run's `audio/beats-input.json`, `RUN.json` and the skill's own location; the generator refuses to write a brief with one left over. Everything below the line is the brief the scene author receives, and it is meant to be given to a fresh agent as its whole task. It was written from the six briefs of the parallel-authoring test (spike 3), which differed only in the segment key, line count, duration and ledger dir.

---

You are scene author {{NN}} of {{COUNT}} authors working IN PARALLEL on the video "{{RUN_NAME}}". You build the scene for ONE segment only: **{{KEY}}** ({{LINES}} narration lines, about {{SPEECH}} s of speech in a {{DURATION}} s window, {{WORDS}} spoken words). {{POSITION}}

Your scene folder: {{SCENE_DIR}} (create it with the scene tools below). Work folder: {{WORK}}. Skill folder: {{SKILL}}. Use full absolute paths everywhere.

## Independence rules (read twice)
- Read ONLY your own segment: take only segment {{KEY}} from the script and the beats. Do NOT read the other authors' scene folders ({{WORK}}/scenes/ holds one folder per segment; every folder other than {{KEY}} is off limits): they are being written at the same time and independence is part of the design (D34).
- Do NOT edit any shared file: the component kit, the runtime, the look, the check tools, `beats-input.json`, `RUN.json`, another ledger. {{KIT_RULE}}
- Your scene must not depend on any other segment's content or on a frame that another segment draws. Segments are joined later by an assembler that only tiles their windows.
- Never read or edit anything in the user's home skill folders. Do not render video: rendering is a later stage with its own agent. No git commits or other git state changes.

## What to read first
1. {{SCENE_GUIDE}}: how a scene is built (pure function of time, `window.__seek(t)`, `Motion` and `Beats`, beats declared against line and word indices, never seconds), the commands of the checks, the quality bar. It is the contract; if a tool and the guide disagree, report it.
2. The look: {{LOOK_DIR}} (`look.json`, the generated `look.css`, `look.md`). One look per series; reuse it. Never type a colour or a font: use the look's variables and classes. A look edit goes through `look.json` and the look generator, not through your scene.
3. The kit: {{KIT_DIR}} (`components/`, `runtime/`). Reuse a component where it fits and say so in your component log.
4. Your inputs: {{BEATS_INPUT}} (take ONLY segment {{KEY}}: its `windowDur`, its lines with `start` and `end`, and each line's `words`), its browser twin {{BEATS_JS}} (`window.BEATS_INPUT`, which the scene page loads), and {{LINE_WORD_TABLE}} (your segment's lines and the start time of each word; a word marked `~` has no aligned time, only an ESTIMATE good to a few tenths of a second: hang a sub-beat on it with `est: true` and read it with `B.fEst`, see the guide, section 2). Beats are anchored to narration LINE and WORD indices ("word N of line i"), never to seconds.
5. The text you may show: the narration of your segment (from {{SCRIPT_JSON}}, key {{KEY}}), the trace table {{TRACE_TABLE}} and the derived numbers {{NUMBERS}}. Every number and formula on screen must be in the narration or listed in the scene's `allow` list with its source.

## The bar
- The videos are a YouTube channel for a coursework and the author's online class, and sections are played alone. The scene must be creative and SHOW THE MECHANISM being narrated, not a slide of bullet text.
- For every line of narration that explains something, something on screen changes at that line and shows what is said. The thing appears 0 to 12 frames after its word starts (a word the aligner could not time, such as a spoken number, has an estimated time: the guide says how to use it).
- Every number and formula on screen is correct against the script and traceable. The look is continuous with the series (the look's palette, type scale and accent meaning). Text is 28 px or larger.
- HOLD, do not creep: hold a picture still between beats; no slow drifts, no endless gentle scale. Land decelerates, exits accelerate, no bounce.
- Your segment will be joined to {{OTHERS}} other independently authored segments, so: start from the series background with the first visible element ALREADY ON SCREEN at frame 0 (static markup, or a fade-up within 3 frames; an element that enters at the start of line 0 leaves 18 blank frames: layout-check warns EMPTY and gate G2 fails it), end on a stable, finished final frame, and do not depend on any other segment.

## Process (record each stage in YOUR private ledger {{LEDGER_DIR}})
Its `config.json` already exists. Commands (the ledger tool is the only thing that writes the ledger; never edit it by hand):

```
{{LEDGER_CMD}} register --ledger {{LEDGER_DIR}} --marker {{MARKER}}
{{LEDGER_CMD}} begin --ledger {{LEDGER_DIR}} --stage {{STAGE_STORYBOARD}} --note "storyboard"      (if this prints POOL FULL and exits 4, six other scene authors are working: do nothing else, do not retry, do not work around it; end your turn and report "pool full, not started")
{{LEDGER_CMD}} end --ledger {{LEDGER_DIR}} --stage {{STAGE_STORYBOARD}} --note "<what was done>"
{{LEDGER_CMD}} begin --ledger {{LEDGER_DIR}} --stage {{STAGE_BUILD}} --note "build and checks"
{{LEDGER_CMD}} end --ledger {{LEDGER_DIR}} --stage {{STAGE_BUILD}} --note "<what was done>"
{{LEDGER_CMD}} begin --ledger {{LEDGER_DIR}} --stage {{STAGE_REVIEW}} --note "review"
{{LEDGER_CMD}} end --ledger {{LEDGER_DIR}} --stage {{STAGE_REVIEW}} --note "<what was done>"
{{LEDGER_CMD}} rev-run --ledger {{LEDGER_DIR}} --stage <id> --reason "<why this fix loop>" -- <command ...>     (a fix loop around a command: opens, runs, always closes)
{{LEDGER_CMD}} rev-begin --ledger {{LEDGER_DIR}} --stage <id> --reason "<why this fix loop>"     (a fix loop that is not one command: when it starts, LIVE, never after the fact)
{{LEDGER_CMD}} rev-end --ledger {{LEDGER_DIR}} --stage <id>                                      (when it ends)
```
Run `register` FIRST, once, with EXACTLY the marker above (it holds your ledger dir's name and a random nonce, and is in the text of this very command so it lands in your own transcript; `register` refuses another string, and refuses to guess when two transcripts match). Then `begin` and `end` around each of the three stages below. A forgotten `begin` or `end` is recorded as a fault in the run report, so do not skip them. A revision is one fix loop (a check or the review finds something, you change the scene, you check again). **Wrap every check-driven fix loop with `rev-run`**, which opens the revision, runs the command and always closes it:

```
{{LEDGER_CMD}} rev-run --ledger {{LEDGER_DIR}} --stage {{STAGE_BUILD}} --reason "<why this fix loop>" -- node {{SCENE_TOOLS}}/run-checks.mjs {{KEY}} --work {{WORK}}
```
When a check fails: fix what it said, then re-run the check through `rev-run` (one `rev-run` per loop; the reason names what you fixed). If the fix itself takes a while, run `rev-begin --reason` BEFORE you edit and `rev-end` when the re-check passes (the same goes for a review fix, which is not a command). If the stage has already ended, `rev-begin` and `rev-run` still work: the revision is recorded against its last attempt and flagged `after-end-revision`.

1. Stage {{STAGE_STORYBOARD}}, storyboard. Make the scene folder FIRST, in this stage: `node {{SCENE_TOOLS}}/new-scene.mjs {{KEY}} --work {{WORK}}`. It writes `index.html` (the template: do not edit it yet) and a stub of every record (`storyboard.md` with its table header, `component-log.md`, `gate-flags.md`, `review-notes.md`, `metrics.md`, `scene-trace.md`; `scene-status` calls a record that still holds its stub line not written). Then write `storyboard.md` BEFORE you touch `index.html`: a table of line, phrase, what changes on screen, element, beat. **Never `rm -rf` a scene folder or start it again**: `new-scene.mjs` refuses to touch a folder that holds files, because a second start would wipe the storyboard. Edit the files in place.
2. Stage {{STAGE_BUILD}}, build and checks: edit `index.html` (it already exists), then run `node {{SCENE_TOOLS}}/run-checks.mjs {{KEY}} --work {{WORK}}` (beat-check, layout-check, text-check, look-check, lint, selftest, density-check) until all seven pass; it writes `checks-output.txt`. density-check enforces pictures, not text (D55): text on screen is a label of at most 6 words, at most 15 words are visible at once, and the narration is never printed; the full rules are in the scene guide, section 4. Every flag from any gate or check is logged real or false, with the reason, in `gate-flags.md`. Log components reused or newly written (and any copied from the kit to change) in `component-log.md`. `scene-trace.md` lists each number and formula on screen with its source line. **Shell note (macOS)**: BSD `sed -i` needs an empty suffix argument (`sed -i '' 's/a/b/' file`); never chain a heredoc after `sed -i ... &&` (when the sed fails the heredoc is silently skipped); use the Edit tool for file changes.
3. Stage {{STAGE_REVIEW}}, review: `node {{SCENE_TOOLS}}/review-shots.mjs {{KEY}} --onsets --work {{WORK}}` (stills at every beat onset plus 0.5 s and the final hold, and ONE contact sheet `{{SCENE_DIR}}/review-contact-sheet.png` of up to 40 stills in 6 columns; a longer scene also gets `review-contact-sheet-2.png`, `-3.png`: look at all of them; no timecodes are drawn). LOOK at the sheet with an image-reading tool. If you cannot see images, STOP and report that: a text-only model must not skip this review, and the user is asked to switch to a model that can see (D9, D20). Fix what a careful viewer would object to (overlap, off-balance layout, text under 28 px, a picture that does not show what is said); notes in `review-notes.md`, each fix loop as a live revision.
4. Write `metrics.md`: wall time to the first fully passing draft, revisions and their reasons, lines of HTML and JS, components reused versus new, and where the guide, the tools or the kit slowed you down.

Finish with `{{LEDGER_CMD}} status --ledger {{LEDGER_DIR}}`: no stage may be left open.

## Files you write (all in {{SCENE_DIR}})
`index.html`, `storyboard.md`, `checks-output.txt` (by the check runner), `component-log.md`, `gate-flags.md`, `scene-trace.md`, `review-notes.md`, `review-contact-sheet.png` (by review-shots), `metrics.md`. `new-scene.mjs` writes the stubs of all the .md records at the start. `node {{SCENE_TOOLS}}/scene-status.mjs --work {{WORK}} --no-rerun` tells you whether your folder is complete.

## Final report (short, facts, no narration quotes)
Scene path; the checks that passed; per-stage time, tokens and revisions (from your ledger); component reuse numbers (reused / new / copied); gate flags real versus false; weak points and 2 to 4 questions for the user; and anything in the shared kit, the look or the tools that blocked or confused you.
