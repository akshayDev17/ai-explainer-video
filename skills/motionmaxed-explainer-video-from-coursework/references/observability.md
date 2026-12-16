# Observability: what is recorded, how, and what the numbers mean

Decisions: D7 (tokens), D8 (revision attempts), D9 (state on disk, handoff), D15 (headline metric), D40 (scripted bookkeeping), D46 (layout), D47 (the proper number). Tools are in `tools/ops/`; each takes `--work <work folder>` and finds the skill from its own location.

## What is recorded

For every stage attempt of every agent, one row in a ledger (`ledger.jsonl`):

| field | meaning |
|---|---|
| `stage`, `attempt` | stage id (digits then up to two letters, e.g. `23b`; the id table is `tools/ops/stages.json`), attempt number (a retry is attempt 2) |
| `began_at`, `ended_at`, `seconds` | the stage window, ISO times, wall seconds |
| `harness`, `model` | the harness that ran it and the model(s) that produced tokens in the window |
| `tokens` | input, output, cache write and cache read tokens of the window, read from the agent's own harness transcript; `{available:false, reason}` when unreadable. Never estimated (D7) |
| `revisions[]` | every in-stage fix loop: reason, window, tokens, `retroactive` / `unclosed` flags (D8) |
| `flags[]` | `unbegun`, `restarted`, `retroactive-begin`, `unclosed-revision`, `after-end-revision` (a fix loop opened after its stage had ended, recorded against the last attempt) |
| `note`, `group` | free note; optional report row name |

Beside it, `events.jsonl` (every begin, rev-begin, rev-end, end with its timestamp), `timing.jsonl` and `.stamps/` (the shared stamp tool), and `config.json` (`video`, `harness`, `model`, `label`, `transcripts[]`).

Files in the work folder (D46): `RUN.json` (name, source, created, invoked_at, skill commit, harness, `groups` override), `ledger/` (the main run), `ledger-<agent>/` (one private dir per agent: `ledger-script`, `ledger-audio`, `ledger-seg01` ..., `ledger-render`), `HANDOFF.md` (generated), `final/RUN-REPORT.md` (generated at the end).

## How it is recorded

- **One private ledger dir per agent.** Parallel agents (the scene authors) must never share a dir: each would overwrite the others' `config.json` and transcript list. `scene-brief.mjs` and `agent-brief.mjs` create the dir and put its commands, with a unique marker, in the agent's brief.
- **`stage-ledger.mjs register --marker <mk-<run>-<ledger dir name>-<hex nonce>>`** is the agent's first call. The marker is printed by the brief generator, one per agent; it holds the ledger dir's name and a random nonce (anything else is refused). It is in the text of that call, so it is in the agent's own transcript; the tool finds the transcript where a command holding the marker was RUN (a brief or a generator's output shown to another agent does not count), refuses to guess when two transcripts still match (the count and files are printed; `--newest` takes the latest), and adds it to `config.json`. Two agents reported the same transcript in the first full run before this rule. Tokens then come from that transcript, not from a path someone typed. The orchestrating session registers its own transcript in `ledger/` the same way when its tokens should count.
- **`begin` / `end` around every stage**, `rev-begin` / `rev-end` around every fix loop. The tool wraps the shared stamp tool, so the stage seconds are measured the same way as in the older skills.
- **Harness adapters.** Only the claude-code transcript format has an adapter. For any other harness every stage still has its time, but tokens and the model/tool split are `unavailable` and say why. Nothing is estimated.
- **A bookkeeping slip is a recorded fault, not a silent hole.** `end` without `begin` exits 3 with a clear error and records an `unbegun` row; `begin` on an open stage records `restarted`; `rev-begin` with another revision open is refused; `end` with a revision open closes it and flags `unclosed-revision`. The run report lists every flag.

## The live-revision rule

A revision is one fix loop: a check, a gate or the review finds something, the author changes the work, the check runs again. It is recorded **live**: `rev-run --reason "<why>" -- <command>` around the command of the loop (it always closes), or `rev-begin --reason "<why>"` when the loop starts and `rev-end` when it ends. Revisions written after the fact are possible (`--at <iso>`), but they are flagged `retroactive` and shown as such in the report. The first spike logged 17 of 22 revisions after the fact and missed at least three fix loops; the rule and the flags exist because of that (D8).

## The final stats table and the totals

`run-report.mjs --work <W> --started <iso> --ended <iso|now>` prints one row per stage group (the script, audio, alignment, one row per scene segment merging its storyboard, build and review stages, render, gates, assemble and review): agent seconds, model seconds, tool seconds, other seconds, thinking tokens, output tokens, revisions, and when the group began and ended. The group of a row comes from the row's `group` field, then `groups` in `RUN.json`, then `tools/ops/stages.json`, then the ledger dir name.

Then the totals. They answer different questions; the report labels each with what it counts and what it is not:

| label | what it is | when it misleads |
|---|---|---|
| (a) agent work summed | every stage window added up | **double counts parallel work**: six scene authors working for ten minutes are sixty minutes here. Never quote it as the time the run took |
| (b) elapsed, all stage windows counted once | the union of the windows: time when at least one agent had a stage open | leaves out the gaps between stages and anything no stage recorded |
| (c) clock span | first stage begin to last stage end | includes the gaps; leaves out the setup before the first stage and the wrap-up after the last |
| (d) critical path | in each stretch where agents overlapped, the busiest agent's time, stretches added up | the least the structure allows, not what happened |
| (e) all-in tokens | every token of every registered transcript over its whole life, reading before the first stage included: input, output, cache write, cache read | agents whose transcript is not registered are missing; cache reads dominate the sum, so output tokens are shown beside it |
| (f) wall clock, invocation to finished video | `--started` (default: `RUN.json` `invoked_at`) to `--ended` | needs both marks; this is the headline |

**The headline (D15) and the proper number (D47).** The number the user wants is (f): the clock time from invoking the skill to the finished mp4, measured by marks (`init-work` writes `invoked_at`; the last step runs `run-report.mjs ... --ended now --save`), reported together with (b), (a) labelled as double counting, and (e). From it the report derives the D15 metric: seconds of finished video per wall-clock minute, and tokens per finished minute, with the same per group. Targets are set after the first baseline.

Worked check of the arithmetic (the six-author parallel test run, 24 stage rows): agent work summed 4,226.8 s, elapsed 1,901.4 s, clock span 2,467.2 s; the stage windows add up to 4,226.8 s but cover only 1,901.4 s of clock, 55 percent less, and the critical path is 1,864.2 s. Quoting 4,226.8 s as the run time would be the misleading number.

## Known limits

- **Idle time between stages belongs to no row.** The user thinking, a wait for another agent, an orchestrator reading before it starts a stage: none of it is in (a), (b) or a table row. It shows as the difference between (c) and (b), and between (f) and (c).
- **Tokens only for harnesses with an adapter; otherwise "unavailable"**, with the reason in the row. Never an estimate.
- **The model/tool split reads the agent's own transcript.** It cannot say which tool was slow, a subagent's own time is in its own transcript (register it), and parallel tool calls overlap. Model seconds is generation latency including queueing, not "thinking time"; thinking tokens are shown beside it as a size. Full text: `stage-report.mjs` output.
- **Rows with no transcript lines in their window are unavailable**, not zero. A group row marked `*` is partial: its split and tokens cover only the rows that had data.
- **(e) counts what is registered.** An orchestrating session that does the work itself between stages is in (f) but not in (e) unless its transcript is registered, and a registered session that did unrelated work earlier counts all of it (`--tokens-since <iso>` restricts).
- **Time zones and clocks.** All marks are ISO UTC from one machine's clock. Agents on another machine would need their clocks aligned.

## Handoff (D9, D40, D41)

`handoff.mjs --work <W>` writes `HANDOFF.md` from the ledgers and the files present: stages done with times, per-segment scene state, files per folder, what is next (the first stage in `stages.json` with no finished row, with the verification to run first), what is open (stages begun and never ended, unbegun and retroactive rows, files a done stage should have left and did not, missing transcripts, rows without token data), the registered transcripts, and the commands to resume. No agent hand-writes it; run it after every stage. A note an agent wants to leave goes in `HANDOFF-notes.md`, which is appended verbatim.
