# Harness notes: sub-agents or not, the vision check, tokens, switching

The skill is written for a conductor that can spawn sub-agents (the scene authors work in parallel). It also runs on a harness that cannot, and survives a switch of model or harness in the middle, because all state is on disk. Notation as in `pipeline.md`: `S` skill root, `W` work folder, `L` the stage ledger command.

## On Claude Code (sub-agents available)

- Spawn with the Agent tool: `subagent_type: general-purpose`, `run_in_background: true`, and NO `model` override: the sub-agent runs on your own model and effort. Never pick a smaller model or lower effort for a sub-agent, however mechanical the stage looks.
- The prompt is short because the brief is the task: "You are the scene author for segment `<key>` of the video `<name>`. Your whole task is the brief at `<W>/scenes/_briefs/<key>.md`: read it now and follow it exactly. Work folder `<W>`, skill folder `<S>`. Your private ledger is `<W>/ledger-segNN`." The script agent gets `<W>/briefs/script.md` plus "also read `<S>/references/script-guide.md` first". Each brief creates its ledger dir and tells the agent to `register` with a unique marker as its first call, so its tokens are read from its own transcript.
- The pool is exactly 6 at most, never more (fixed; `begin` refuses a seventh author, `pool.mjs status --work $W` shows the slots). Keep it full: start the next segment as each agent's completion notification arrives. Do not poll files or sleep in a loop; do independent work (look at a finished sheet, run `handoff.mjs`) or end your turn and wait for the notification. A sub-agent cannot spawn sub-agents, and its final report is not shown to the user: relay what matters.
- To send an agent back with failing lines, continue the same agent with `SendMessage` (it keeps its context) rather than starting a new one; a new attempt in its ledger is recorded by its next `begin`.
- Long commands (the render, the audio) run in the foreground with a long timeout, or in the background with a notification; never `sleep` to wait.
- Register your own transcript at setup (`L register --work $W --marker "mk-<name>-ledger-<8 hex digits you make up>"`; an agent registers with the exact marker its brief carries) so your tokens count in the all-in total.

## On a harness without sub-agents: serial

Everything a sub-agent would do, you do yourself, in order, from the same briefs, with the same private ledger dirs and the same commands. Nothing else changes: the artefacts are identical.
1. **Script (20a).** Generate `W/briefs/script.md` (`agent-brief.mjs --role script ...`), then read it and `script-guide.md` and do the stage yourself with its ledger (`W/ledger-script`), then verify with `check-all.py --require-resolved` and `freeze-text.py lock`.
2. **Scenes (23).** Pool size 1. Run `scene-brief.mjs --all [--no-kit-author]`, then take the segments in key order. For each: open only its brief, do 23a, 23b, 23c with its ledger (`W/ledger-segNN`: `begin` and `end` around each stage, live revisions), finish with `L status --ledger W/ledger-segNN`, then `handoff.mjs`. Keep the independence rule even though you wrote the neighbours: build each scene from its own segment's lines, never copy from another scene folder, never depend on another segment's frames.
3. **Context.** A long film will not fit one context. After each segment (or at any stage boundary) run `node $S/tools/ops/handoff.mjs --work $W` and, if the context is heavy, stop and resume in a fresh one from the handoff (next section). Prefer to stop at a segment boundary: a half-built scene is redone from its brief.
4. The film takes longer (serial, not parallel); say so in the report with the number; the proper number (f) is still the wall clock from `invoked_at` to the finished mp4.
5. The optional render agent and audio agent are not used; you run 22 and 24 yourself, as by default.

## The handoff note and resuming on another model or harness

`handoff.mjs` writes `W/HANDOFF.md` from the ledgers and the files: stages done, per-segment scene state, files present, what is next with the verification to run first, what is open (stages begun and never ended, unbegun or retroactive rows, files a done stage should have left), the registered transcripts, and the resume commands. A script writes it; never hand-write it. Anything you want the next agent to know goes in `W/HANDOFF-notes.md` (appended verbatim): a decision taken, an assumption, a blocked step, what the user was told. Run `handoff.mjs` after every stage and before you stop for any reason.

A new agent resumes with: read `W/HANDOFF.md` and `W/HANDOFF-notes.md`; `stage-ledger.mjs status --work $W`; `scene-status.mjs --work $W`; verify the last finished stage's files; continue with the next stage. When the model or harness changes, give the new agent its own ledger dir so every attempt carries the right harness and model: `node $S/tools/ops/stage-ledger.mjs init --work $W --agent resume-2 --harness <name> --model <id>`, and use `--work $W --agent resume-2` in place of `--work $W` for its stages. Never delete finished work to "start clean".

## The vision check, and what to do when the model cannot see images

Reviewing scenes needs a model that can read images (D9, D20). Check it at setup, before the scene stage, and again when a review is due:
```
ffmpeg -v error -y -f lavfi -i "color=c=red:s=320x180" -f lavfi -i "color=c=green:s=320x180" -filter_complex hstack -frames:v 1 $W/final/vision-check.png
```
Open `W/final/vision-check.png` with the image-reading tool and say which colour is on the left and which on the right. If the tool returns no image, or you cannot say red on the left and green on the right, you cannot see images.

If you cannot: **alert the user, never skip the review.** Say plainly: "This model cannot read images, and the visual review of the scenes (and the finished video) needs one that can. Please switch to a model with vision (or run the review in a harness that has it) and tell me to continue; everything else is saved and the run resumes from `W/HANDOFF.md`." Write the same into `W/HANDOFF-notes.md` marked BLOCKED, and leave stage 23c (or 24c) unended. You may finish every stage that does not need images (script, audio, alignment, the checks, even the render and the gates) before you stop, so the user's switch costs nothing; you may not mark any review stage done, and a scene author that reports it could not see must have its review redone by a model that can. In an unattended run this is the only stop that is the right answer.

## Tokens and models: adapters

Per-stage tokens come from a harness adapter: only the claude-code transcript format has one (`token-reader.mjs`). On any other harness every stage still has its time, attempts and revisions, but its tokens and its model/tool time split are `unavailable`, with the reason in the row. Never estimate a token count, never fill a cell with a guess, and do not describe the all-in total (e) as complete unless every agent's transcript was registered. `stage-ledger.mjs register` on a harness other than claude-code writes an explicit `tokens: unavailable` record into the ledger config, prints it and exits 0, so carry on and do not retry. Record the harness and the model on the first command (`init-work.mjs --harness ... --model ...`) so the report can show them.

## Other platforms

Port inspection: `lsof -nP -iTCP:9451-9470 -sTCP:LISTEN` on macOS and Linux (`ss -ltn` where `lsof` is absent). The Gemini key is read by the tools from the macOS Keychain, the Linux Secret Service (`secret-tool lookup service gemini-tts`) or the Windows Credential Manager (target `gemini-tts`); the Linux and Windows branches are written from documented behaviour and not tested on those systems: if the key is not found the tools say how to store it; do not paste a key into a command or a file.
