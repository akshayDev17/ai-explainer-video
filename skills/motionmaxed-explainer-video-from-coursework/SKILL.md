---
name: motionmaxed-explainer-video-from-coursework
description: Turn one section of course notes (text) into a narrated explainer video. Writes a faithful script from the source, voices it with Gemini TTS, measures every line and word, has one sub-agent author a free-HTML animated scene per segment in parallel, renders the segments in parallel, assembles, reviews contact sheets with a vision model, and makes the upload title, the YouTube description with chapters, the subtitles and a YouTube-relevant, attractive thumbnail (publish, thumbnail included, is compulsory: see stage 25). Use when a user gives a section of a course (a file plus a heading or line range) and wants a narrated explainer video of it for a YouTube channel or a class. Runs unattended after one question.
---

# Motionmaxed explainer video from coursework

One section of course text in, one narrated mp4 out (1920 x 1080, 30 fps), plus the files to resume, audit and publish it. You are the **conductor**: you run setup, audio, alignment, render, assembly and the report yourself, and you spawn sub-agents for the script and for the scenes. This file is the whole contract; the details are in `references/`. Nothing outside this skill and the repository's shared tools is needed.

## 0. Notation and prerequisites

- `S` = the folder holding this SKILL.md. `T` = `$S/../explainer-video-from-coursework/tools` (the shared pipeline tools: audio, alignment, render, assemble, publish). `W` = the run's work folder, an absolute path. Use absolute paths in every command and brief.
- **Resolve `S` first (D60).** An installed skill is usually a symlink (`~/.claude/skills/<name>` pointing into a repository), and then `$S/..` means two different folders: `ls $S/..` follows the link, `cd $S/..` does not. Before anything else: `S=$(cd "$S" && pwd -P); T=$(cd "$S/../explainer-video-from-coursework/tools" && pwd -P)`, and put these resolved paths in every brief.
- Needs Node 22+, Python 3.9+, `ffmpeg` and `ffprobe` on PATH, a system Chrome (set `CHROME_BIN` if it is not in the usual place), and a Gemini API key in the OS secret store under the name `gemini-tts` (the tools read it at call time; never print, store or pass it on a command line). Check it exists without showing it: macOS `security find-generic-password -s gemini-tts >/dev/null && echo present`; Linux `secret-tool lookup service gemini-tts >/dev/null && echo present`.
- A model that can read images is required for the visual review (section 3, rule 11). Run the vision check in `references/harness-notes.md` before the scene stage.

## 1. Ask once, then run

If the invocation does not already answer them, ask these in ONE message and then do not stop again:
1. **The source section**: the file and the heading or line range (for example `modules/09-residual-networks/README.md`, heading "The degradation problem", or lines 83 to 164). Find the lines yourself from the heading: it ends at the next heading of the same or higher level.
2. **The work folder** for this run (default `./video-<name>`; `<name>` is a short slug used as the segment key prefix, for example `m09s1`).
3. **The series look**: does one already exist for this course (give the previous run's work folder or its `look.json`), or is this the first video of the series?
4. **The theme**, for the first video of a series only: light or dark (`references/look.md`).

**That is the whole question round: ask nothing later.** The theme is the easy one to leave out and the expensive one to ask later: a question put mid-run blocks the entire pipeline behind it (one run stood still for 2.6 h on a look question, D53). A look sample (segment 1's contact sheet) or a finished scene is shown in the final answer for the user to judge; it is never a gate that stops the run.

Say in the same message that at most 6 scene authors ever work at the same time (fixed, not an option; `pool.mjs` enforces it), and, as options the user may change: TTS concurrency 6, voice Aoede, frame skipping OFF, and that the final report will list what the user must judge.

**Unattended run.** If the user is not reachable (a run they started and left), do not wait and do not ask: take the defaults above, write every assumption you take into `W/HANDOFF-notes.md` as you take it, and list them all in the final report. The one stop that stays the right answer is a model that cannot see images (rule 11).

## 2. Roles: who does what

| who | does |
|---|---|
| **Conductor** (you) | init the work folder, look, vision check, audio (22a), alignment (22b), briefs, the scene work queue, render (24a), gates (24b), assemble and review (24c), publish (25), the handoff after every stage, the run report. Verifies every agent's output with the tools, never on its word. |
| **Script agent** (sub-agent, one) | the whole script stage 20a, from the brief `W/briefs/script.md` (template `references/agent-briefs/script-agent.md`) and `references/script-guide.md`. Private ledger `W/ledger-script`. Kept addressable: the fix rounds of 20b go back to the SAME agent. |
| **Coverage auditor** (sub-agent, one, never the script agent; D56) | stage 20b, the independent audit of the narration against the source, from `W/briefs/auditor.md` (template `references/agent-briefs/auditor-agent.md`); later the packaging round of 25a. Private ledger `W/ledger-auditor`. It writes only `W/script/AUDIT.md`. |
| **Scene authors** (sub-agents, one per segment) | stages 23a storyboard, 23b build and checks, 23c review of ONE segment, from the brief `W/scenes/_briefs/<key>.md` that `scene-brief.mjs` fills. Private ledger each: `W/ledger-seg01`, `W/ledger-seg02`, ... (the segment's number). They never read each other's scenes. |
| **Audio agent** (optional) | 22a and 22b from `W/briefs/audio.md` (ledger `W/ledger-audio`), if you want to hand them off. The default is that you run them. The brief can be filled before alignment (`COUNT` is read from `audio/script.json`). |
| **Render agent** (optional) | 24a to 24c from `W/briefs/render.md` (ledger `W/ledger-render`), for a very long film. The default is that you do it. |

Spawn recipe (Claude Code; other harnesses: `references/harness-notes.md`): the Agent tool, `subagent_type: general-purpose`, no `model` override (the agent runs on your own model; never a smaller one), `run_in_background: true`. Prompt: "You are the <role> for the video <name>. Your whole task is the brief at `<brief path>`: read it now and follow it exactly. Work folder `<W>`, skill folder `<S>`." For the script agent add: "Also read `<S>/references/script-guide.md` first; it is the stage guide." The auditor gets the same recipe on `W/briefs/auditor.md`. Each agent records its own stages in its private ledger dir (the brief gives the commands, and its exact `register` marker, which `agent-brief.mjs` and `scene-brief.mjs` print per agent). **Never begin or end a sub-agent's stage (20a, 20b, 23a to 23c, and the audio and render agents' stages) in your own (conductor) ledger**: a stage ended there without a begin is recorded as an UNBEGUN fault and the agent's real row stays in its own dir. When it reports back, check its files with the tools below.

## 3. Rules (they hold on every harness)

1. **The audience (D30, D31).** The videos are the library of a YouTube channel for a course, are used in a class, and single sections are played alone. Every video opens with a hook inside its first 20 seconds; each section says what question it answers at the start and what to keep at the end, with no "as we saw" or "in a later module"; where the source is written as a chain of reasoning (a first attempt, why it breaks, the fix, the question that leads on), every link of that chain is spoken in the source's order and each section ends by voicing the question that opens the next (the thought chain, D57; `references/script-guide.md` section 2); the publish stage's chapters (each with a title) are the clip boundaries; narration and pacing are for a viewer, not a reader. Never speak a bibliography, citation key, reference number or "see the paper": an author's name or a named result is fine.
2. **Scenes are worth watching (the quality bar).** A YouTube explainer for a channel and a class: creative, and it shows the mechanism being narrated (the kernel sliding, the two quantities on one ruler), never a slide of bullet text. Something on screen changes at every line that explains something. **Pictures, not text (D55):** text on screen is a label (a name or a value on the thing it names), never a sentence and never the narration itself, which is heard and subtitled; every narrated idea is an object, a motion or a change of state. `density-check.mjs`, the seventh scene check, fails a run of more than 6 words, more than 15 words visible at once, or 5 consecutive words of the narration printed on screen. `references/scene-guide.md` section 4 is the full bar and goes to every author through its brief.
3. **Explainability over length (D14).** Never trim narration or a video to fit a time. A long section becomes more segments, cut only at sentence ends.
4. **One look per series (D13)**, derived from the course text once and reused unchanged (`references/look.md`). A later video of the series reuses it; do not derive a new one or tweak a token for one video.
5. **Scenes are free HTML (D4)**, pure functions of time (`window.__seek(t)`), built with the runtime in `<W>/_kit`. No host menu, no diagram/code/svg kinds.
6. **Beats are anchored to narration line and word indices, never to seconds (D17).** The measured `audio/beats-input.json` always wins over any estimate.
7. **Optimizations are configurable and never imposed (D33).** Each is an option with a named default and a measured effect (`OPTIMIZATIONS.md`, which also holds the consent state). Ask before turning one on; record the choice in the film render config. Defaults here: GPU rendering on and pinned for the whole film, PNG frames, frame skipping OFF, segments rendered in parallel on separate ports, concurrent TTS, scene pool 6. JPEG frame transport is never used; frame skipping is on only when the user said yes for this film (it can change pixels). Consent already given (GPU, parallel segments, concurrent TTS) and consent not given (JPEG, skipping by default) is recorded in `OPTIMIZATIONS.md`; write a new consent there, dated, when the user gives one.
8. **No lower thinking effort and no smaller model on any stage (D34).** Not for sub-agents, not for "mechanical" stages. Time is saved by parallelism and scripts, never by weaker work.
9. **Voice is Gemini TTS only (D6).** The key comes from the secret store, never printed or stored; scrub error messages.
10. **30 fps and GPU on (D29, D42).** One Chrome mode and flag set for the whole film, written by `film-config.mjs` and checked by `mode-pin-check.mjs`. 24 fps was offered and declined.
11. **Review is never skipped (D9, D20).** A vision model looks at one contact sheet per scene (from the rendered video) and one seam sheet. If your model cannot see images, stop and tell the user to switch to one that can, then resume from the handoff. A gate PASS is not the verdict.
12. **Log revisions live.** Every fix loop is wrapped with `rev-run --reason "<why>" -- <command>` (it opens the revision, runs the command, always closes it), or, when the fix is not one command, `rev-begin --reason "<why>"` when it starts and `rev-end` when it ends, never written afterwards; every stage has `begin` and `end`. A stage that has already ended still accepts a revision (flagged `after-end-revision`). Every gate flag is logged real or false with a reason (`gate-flags.md`).
13. **State lives on disk.** Nothing important stays only in your conversation: run `handoff.mjs` after every stage so another model or harness can resume, and write every decision and assumption you take (an unattended run especially) into `W/HANDOFF-notes.md`.
14. **Do not edit shared tools, the look, the kit files or another agent's scene to make a check pass.** A check that cannot pass is a finding: report it. Never touch the user's home skill folders, never commit unless asked, never put videos in git.
15. **One video at a time, sequentially (the user's rule, 2026-12-16; D52).** A run makes ONE video. A section split into several videos (10a) is several separate, complete runs, one after another: video 1 is taken through publish (25b) before video 2's work folder exists. Never interleave two videos — two work folders in flight, two films in one scene pool, one film's scenes being authored while the other renders. The 6-author scene pool (D51) belongs to one film at a time.

## 4. The stages

| id | stage | who | done when |
|---|---|---|---|
| (setup) | work folder, look, vision check | you | `RUN.json` exists, `look/look.json` valid, vision check passed |
| 10a | plan (optional) | you | the user agrees how many videos |
| 20a | script | script agent | `check-all.py --require-resolved` exits 0 |
| 20b | coverage audit and fix rounds | auditor (audit), script agent (fixes), you (adjudicate, lock) | `AUDIT.md` has no open MUST item, `check-all.py --require-resolved` exits 0 again, text locked |
| 22a | audio | you | every segment's wav, `timeline.json`, `narration.wav` |
| 22b | alignment and beats | you | `make_beats_input.py` exits 0 |
| 23a, 23b, 23c | storyboard, build and checks, review (per segment) | scene authors | `scene-status.mjs` exits 0 |
| 24a | render, all segments in parallel | you | `render-film.sh` exits 0 and mode-pin PASS |
| 24b | gates on the rendered parts | you | every flag logged real or false |
| 24c | assemble, duration check, sheets, look at them | you | the mp4 exists, duration matches, sheets seen |
| 25a, 25b | **publish (compulsory, thumbnail included)**: upload title, description with chapters, subtitles, thumbnail | you | `chapters.json`, `captions.srt`, `title.txt`, `description.md`, `thumbnail.png` in `W/final/`, the same files in `final/publish/<videoIndex>-<slug>/`, `caption-check.mjs` exits 0, the thumbnail looked at at 1280x720 and at 320x180 |

Ledger shorthand for the conductor's own stages, a shell FUNCTION (it works in bash and zsh; `L="node ..."; $L ...` does not: zsh does not split the variable into words):
```
L(){ node "$S/tools/ops/stage-ledger.mjs" "$@"; }
L begin --work $W --stage 22a --note audio        # ... the stage ...
L end --work $W --stage 22a --note "<result>"
L rev-run --work $W --stage 22a --reason "<why>" -- <the command of the fix loop>      # or rev-begin ... / rev-end ...
```
Wrap every stage you run yourself in `begin` and `end` (a forgotten one is a recorded fault), and after every stage run `node $S/tools/ops/handoff.mjs --work $W`. Only YOUR stages go in `W/ledger` (setup, 10a, 22a, 22b, 24a to 25b); the script agent's 20a, the auditor's 20b and each scene author's 23a to 23c are begun and ended by the agent in its own ledger dir: never begin or end them yourself. The tool refuses a `--ledger` path that is not an existing ledger dir and not inside `--work` (a stray folder from a malformed path), and a flag with no value. Exact flags, outputs and checks of every command: `references/pipeline.md`.

**Setup (do this first, in this order).**
```
node $S/tools/ops/init-work.mjs --work $W --source <source file> --name <slug> --harness <claude-code|other> --model <your model id>
L register --work $W --marker "mk-<slug>-ledger-<8 hex digits you make up>"      # claude-code only: finds your transcript so your tokens are counted (type it out; it must hold the dir name 'ledger' and a hex nonce)
```
`init-work` writes `RUN.json` with `invoked_at`: that is the clock start of the run (section 5). It creates the folders, copies the runtime, components and look into `W/_kit`.
Look: if a series look exists, copy its `look.json` and `look.md` into `W/look/`, copy new component files from the earlier run (`cp -n <prev>/_kit/components/* $W/_kit/components/`), then `node $S/tools/scene/look-gen.mjs --work $W`. If not, derive it from the course text by `references/look.md` into `W/look/look.json` and `look.md`, then run `look-gen.mjs`. Then vision check (harness-notes).

**10a Plan (optional).** Only when the section's narration would run past about 25 minutes (about 3,900 words): propose splitting it into several videos at its own headings and ask the user. Otherwise skip. A split means several videos and therefore several complete runs, taken one after another (rule 15, D52): video 1 goes through publish (25b) before video 2 starts.

**20a Script (script agent).**
```
node $S/tools/ops/agent-brief.mjs --work $W --role script --set SOURCE_RANGE="lines 83 to 164" --set SECTION="The degradation problem"
```
Spawn the script agent on `W/briefs/script.md`. When it reports, verify: `python3 $S/tools/script/check-all.py --work $W --require-resolved` exits 0 and `W/audio/script.json` exists. Do NOT lock yet: the text is audited first (20b).

**20b Coverage audit and fix rounds (D56).** The tools prove every source line is narrated or omitted with a reason; they cannot tell a good omission reason from a lazy one, a faithful sentence from a distorted one, or a spoken chain from a list. So, before anything is voiced:
```
node $S/tools/ops/agent-brief.mjs --work $W --role auditor --set SOURCE_RANGE="lines 83 to 164" --set SECTION="The degradation problem"
```
1. Read `W/script/narration.txt` against the source yourself, and every omission reason in `coverage-ledger.md` (allowed reasons: `references/script-guide.md` section 3).
2. Spawn the auditor (a fresh agent, never the script agent) on `W/briefs/auditor.md`. It writes `W/script/AUDIT.md`: numbered findings with source lines, category (MISSING, DISTORTED, CHAIN, POINTER, UNNATURAL, SLOP, HOOK, RETENTION, OVERREACH) and severity (MUST, SHOULD).
3. Merge your findings and the auditor's into ONE numbered list, `W/script/FIX-ROUND-<n>.md`, and send it to the SAME script agent (continue it, so it keeps its context). It answers each item FIXED (sentence id) or DISPUTED (source line and reason), and re-runs `check-all.py --require-resolved`. Send the auditor the same file to re-audit only those items; you adjudicate disputes against the source.
4. At most 3 rounds. A MUST item still open after round 3 is a finding for the user in the final report (an unattended run carries on with it marked), never silently dropped.
5. Then freeze: `python3 $S/tools/script/freeze-text.py lock --work $W`. The text is frozen from here (D39/D40): changing a locked segment is a decision, and its audio, beats and scene are redone. List the ledger's omissions and every dispute with its outcome in the final report.

**22a Audio (conductor).** Gemini TTS, concurrent direct calls (a quota error falls back to one batch job by itself):
```
node $T/build-audio.mjs --script $W/audio/script.json --out $W/audio --voice Aoede --model gemini-3.8-flash-lite-tts --concurrent 6
```
The audio cache is keyed by segment text only: after changing voice or model, delete `W/audio/narration/` first.

**22b Alignment and beats (conductor).**
```
node $T/align.mjs --script $W/audio/script.json --work $W/audio --whole-track > $W/audio/align.log 2>&1 && tail -n 8 $W/audio/align.log
python3 $S/tools/script/make_beats_input.py --work $W --align-log $W/audio/align.log
```
`--work` of `align.mjs` is the audio folder. One transcription request for the whole track (a daily quota of 100): never re-run it needlessly. `make_beats_input.py` writes `beats-input.json`, `beats.js`, `line-word-table.md` and must exit 0 (windows tile, lines monotone, coverage above 0.5). Spoken numbers the transcriber writes as digits ("27.88", "25.03%,") are counted as covered and get estimated times, so a numbers-heavy segment no longer fails on them. If a segment STILL fails coverage, read the unmatched words the tool lists: if they are spoken numbers or acronyms (not a bad recording), re-run with `--min-coverage <lower>` (for example `0.4`) and record the value, the segment, its coverage and the reason in `W/HANDOFF-notes.md` and the final report. Never lower it silently, never alter the text to pass; a re-transcription would return digits again. Details: `references/pipeline.md` (22b).

**23a/b/c Scenes (scene authors, work queue).**
```
node $S/tools/ops/scene-brief.mjs --work $W --all --no-kit-author        # later videos of a series: every segment in parallel
node $S/tools/ops/scene-brief.mjs --work $W --all                         # first video of a series: segment 1 is the kit author
```
Briefs land in `W/scenes/_briefs/<key>.md`, each with its own ledger `W/ledger-segNN`. They need the measured `audio/beats-input.json` (`scene-brief.mjs` refuses without it), so storyboards do not start from `estimates.json` with these tools (`references/pipeline.md`); wait for the measured lines and words.
- **Work queue, at most 6 scene authors at the same time, always** (fixed; not a setting): spawn up to 6, one per segment, in key order, and never a seventh. The code enforces it: `stage-ledger.mjs begin` of 23a, 23b or 23c in a scene-author ledger exits 4 with "POOL FULL" when six others are active, and the refused author stops. `node $S/tools/ops/pool.mjs status --work $W` shows who is active; `pool.mjs release --work $W --agent segNN --reason "..."` frees the slot of an author that died. Each time one reports, check its folder with `scene-status.mjs --work $W --no-rerun` and start the next unstarted segment. No segment waits for another: the kit already exists in `W/_kit`.
- **First video of a series only:** run segment 1 (the kit author, which may extend the kit) alone first. Look at its `review-contact-sheet.png`: it is the look's first sample frame. Do NOT stop to ask whether the look is right (every question is asked before the run, section 1): the run continues, the sample goes to the user in the final answer, and the report says the look was judged by the conductor only. Then release the pool for the rest.
- When all have reported, `node $S/tools/scene/scene-status.mjs --work $W` must exit 0: every segment FINISHED. It re-runs the seven checks (it never trusts a saved PASS). A REDO or a hole: section 7. `stage-ledger.mjs status --work $W` must show no open stage.
- Collect each author's 2 to 4 questions and weak points for the final report.

**24a Render (conductor).** All segments in parallel on separate ports, GPU, PNG, skipping off:
```
node $T/film-config.mjs --work $W --film <name> --out $W/render/film-render-config.json
bash $T/render-film.sh --work $W --config $W/render/film-render-config.json --out $W/render --renders-log $W/render/renders.jsonl --port0 9451
node $T/mode-pin-check.mjs --config $W/render/film-render-config.json --parts $W/render
```
Parts land in `W/render/<key>/part-<key>.mp4`. Frame skipping (D38) only with the user's yes: before rendering, edit the key `options.dedup` in `$W/render/film-render-config.json` from `false` to `true` (by hand; no tool flag sets it) and write the consent, dated, into `consent.frame_skipping_on_page_state` and `OPTIMIZATIONS.md`. `mode-pin-check.mjs` then expects every part's sidecar to carry `dedup: true` and fails the film if one does not; see `references/render-guide.md`.

**24b Gates (conductor).** Per rendered part: `python3 $S/tools/scene/gates.py $W/render/<key>/part-<key>.mp4 --work $W --key <key> --strict`, and `node $S/tools/scene/min-text-scan.mjs <key> --work $W`. Judge every flag real or false and log it; the known false alarms (G6 staged reveals, G3, G2) and how to handle them: `references/render-guide.md`.

**24c Assemble and review (conductor).**
```
node $S/tools/script/assemble-prep.mjs --work $W --parts-dir $W/render --film-config $W/render/film-render-config.json --name <name>
node $T/assemble.mjs --script $W/audio/script.json --work $W/assemble --name <name> --parts-dir $W/render --film-config $W/render/film-render-config.json
cp $W/assemble/<name>.mp4 $W/final/<name>.mp4
```
Check the duration equals `audio/narration.wav` within one frame (1/30 s). Make one contact sheet per scene and the seam sheet FROM THE FINISHED VIDEO with `node $S/tools/scene/review-sheets.mjs --work $W` (into `W/final/review/`; details in `references/render-guide.md`), LOOK at them with an image-reading tool, and write what you see per seam and per scene. A real fault in one scene: fix it (live revision), re-render only that segment (`render-film.sh --keys <key>`), gate it again and re-assemble.

**25a/25b Publish (COMPULSORY — the video is not finished until these exist).** The upload title, the YouTube description with its chapters, the subtitles and the thumbnail are deliverables, never an offer: a run that stops at 24c has NOT finished. Do 25a (title, description, chapters, subtitles) first: `references/publish-guide.md`, including its packaging rules (title, the description's first lines and series block, chapter titles in the viewer's words, D58). Start from the script agent's packaging proposals (its 20a report), then send the draft title, description and chapters to the auditor for its packaging round (no promise the video does not keep) before you accept them. Write `audio/publish.json`, run the shared `$T/publish.mjs --captions-words` (title, description, captions; it writes nothing when a check fails), then `$S/tools/publish/make-chapters.mjs` (`final/chapters.json`, the chapter start rule is in the guide) and `$S/tools/publish/caption-check.mjs` (validate the SRT; it must exit 0; it replaces spot-checking). Then 25b: `shot.mjs <key> <t>` takes SCENE seconds, not film time. Copy the deliverables into `W/final/` (`chapters.json`, `captions.srt`, `title.txt`, `description.md`, `thumbnail.png`) as well as into `final/publish/<videoIndex>-<slug>/`. A publish sub-agent keeps its own ledger `W/ledger-publish` (the guide gives the commands). Then 25b, the thumbnail: it is compulsory too, and it must be a YouTube-relevant, attractive image for that video — a moment of its own scenes where the mechanism is on screen, a hook of 5 words or fewer that a browsing viewer can read at phone size (look at `thumbnail.small.png`), in the series look's one accent. Read `references/publish-guide.md` section 25b (the framing rule: the hook sits on the left, so pick a still whose subject is on the right; keep `zoom` 1.0); look at the finished `thumbnail.png` at 1280x720 and at 320x180 before you accept it, and try another still or hook if it is weak. Report the title, the chapter table, the caption-check result and the thumbnail hook in your answer.

**Finish.** `node $S/tools/ops/handoff.mjs --work $W`, then the report (section 5), then the Output section.

## 5. Time, tokens and the proper number

- `run-report.mjs` prints the stats table and the totals (`references/observability.md`). **The proper number (D47) is (f): the wall-clock time from `invoked_at` (written by `init-work`) to the finished mp4**, reported with (b) the elapsed time with every stage window counted once, and (e) the all-in tokens of every registered transcript. (a) agent work summed double counts parallel work: always label it "summed agent work, misleading when stages overlap", never quote it as the run time.
- Headline metric (D15): seconds of finished video per wall-clock minute, and tokens per finished minute.
- Tokens come only from the claude-code adapter; on any other harness every token cell is `unavailable` with its reason. Never estimate a token count.
- Final command: `node $S/tools/ops/run-report.mjs --work $W --ended now --video-seconds <final duration> --save --out $W/final/RUN-REPORT.md`, then print the table in your answer. Every agent must have registered its transcript (its brief does it); an unregistered agent is missing from (e).

## 6. Resuming

All state is on disk. To continue a run, or to take over on another model or harness: `node $S/tools/ops/handoff.mjs --work $W` (writes `W/HANDOFF.md`: stages done, per-segment scene state, what is next, what is open, the commands), `node $S/tools/ops/stage-ledger.mjs status --work $W` (stages left open; close or `begin` again as an attempt 2), and `node $S/tools/scene/scene-status.mjs --work $W` (FINISHED, REDO or NOT STARTED per segment). Verify the last finished stage's files before building on them. Re-run `init-work.mjs` only to top up the folder (it keeps files the kit author changed); never delete `W/audio`, `W/script` or a scene folder to "start clean" without the user's word. A scene the previous session left half done is redone from its brief (a new attempt in the same ledger).

## 7. Failure handling

- **A scene fails its checks or `scene-status` says REDO.** Read `scenes/<key>/checks-output.txt` and `gate-flags.md`. Send the author the failing lines (continue the same agent, or spawn a fresh one on the same brief with "the folder exists; fix the failing checks"); each retry is a new attempt in its ledger. After two failed retries, report the check as a finding and ask the user; do not weaken the check or edit the scene to silence it.
- **An author cannot see images.** Its review (23c) is not done; switch to a model that can see, or do the review yourself from the contact sheet if you can; never mark 23c finished unseen.
- **A segment's audio fails.** Re-run the same `build-audio.mjs` command: finished segments are reused (cached by text), only the missing one is synthesised. A quota error falls back to one batch job on its own; if it still fails, say exactly how and wait or ask the user. Do not change the text to make TTS pass without re-locking.
- **A quota error on alignment.** One request is spent per run; do not loop. Wait, or ask the user; `--per-segment` uses more requests.
- **Chrome or port leftovers.** `render.mjs` refuses a busy port. Find them with `lsof -nP -iTCP:9451-9470 -sTCP:LISTEN`, and stop only headless Chrome processes this run started (`pgrep -fl 'headless.*remote-debugging-port=94'`), never the user's own browser.
- **A render gate flags.** Never silence it: look at the flagged frames, log real or false, fix real ones in the scene and re-render that segment only (`references/render-guide.md`).
- **A stage was left open or unbegun.** `stage-ledger.mjs status`, then `end` it with a note, or re-`begin --at <iso>` (flagged retroactive; the report shows the flag).

## 8. Output

In `W/final/`: `<name>.mp4` (the video, narration in it), the per-segment mp4s, `review/` (contact sheets, seam sheet), `RUN-REPORT.md` (the stats table and totals); `W/HANDOFF.md`; `W/script/` (narration, coverage ledger, ADDED claims, trace table, numbers log); `W/audio/` (script.json, narration wav files, beats-input.json); `W/scenes/<key>/` (scene, storyboard, check output, gate flags, review notes); and, compulsory (stage 25), `chapters.json`, `captions.srt`, `title.txt`, `description.md`, `thumbnail.png` in `W/final/` and the same files (without `chapters.json`) in `W/final/publish/<videoIndex>-<slug>/`. A run without any of the four 25a files, or without a thumbnail, is an unfinished run.

**Series decisions live with the series look, not in this file (D59).** What the accent means, what is emphasised without colour, the theme: these are decided once per course, recorded in that series' `look.md` (section "Series decisions", `references/look.md`), and never asked again within the series. The run reads them there and does not edit `look.json`; a change is the user's, made for the whole series, never per video. (Example, the CNN coursework: the accent means the kernel and nothing else, recorded as D50; a video about layers, loss, a shortcut or a landscape emphasises with ink weight, size, line weight and shape, not colour. Another course decides its own.)

Answer with: the path of the mp4 and its duration; the stats table with the proper number (f), elapsed (b), summed agent work labelled as double counting, all-in tokens (e) or "unavailable"; the gate flags judged real versus false (for G6: how many creep runs were accepted as staged, by the rule in `references/render-guide.md`, and the uncertain ones the user should look at, usually a single object sliding that the gate labelled "steady drift"); any `--min-coverage` below 0.5 that was used, with the segment and the reason; script omissions; the coverage audit (findings per category, fix rounds run, disputes and how they were settled, any MUST item left open); the assumptions taken; then the publish deliverables with their paths: the upload title, the chapter table (time and title per chapter), the caption-check result (cues, reading-speed warnings) and the thumbnail's hook, still and your judgement of it at 320x180; and 2 to 4 specific questions only the user can judge (the look, the pacing, one scene against another). Give file paths; do not push files at the user. The user reviews every video: it is not done until they have, or skip it.

## 9. References

`references/pipeline.md` (every stage, exact commands), `render-guide.md` (render, gates, false alarms, assembly, review), `publish-guide.md`, `harness-notes.md` (sub-agents or not, vision check, token adapters), `script-guide.md`, `scene-guide.md`, `look.md`, `observability.md`, `agent-briefs/` (the prompts), `OPTIMIZATIONS.md` (options, effects, consent). Tool references: `tools/ops/README.md`, `tools/scene/README.md`, `tools/script/README.md`, `tools/publish/README.md`.

**Tests** (offline), from `$S`: `node --test tests/scene/*.test.mjs tests/ops/*.test.mjs tests/publish/*.test.mjs` and `python3 -m unittest discover -s tests/script`; from the repository root `npm test` (the shared tools, including `test/publish-captions.test.mjs`).
