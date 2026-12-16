# tools/ops: work folder, observability, briefs, handoff, report

Every tool takes `--work <work folder>` (default: the current folder), finds the skill from its own file location, and writes nothing outside the work folder. Node 22 or later (the shared audio, alignment and render tools need the global WebSocket), no dependencies. `init-work.mjs` ends with an environment check: it warns when Node is older than 22 and prints the Chrome that the scene tools (`CHROME_PATH`) and the shared render tools (`CHROME_BIN`) each resolve to, warning when they differ; set both to the same binary. What the numbers mean and the limits: `../../references/observability.md`.

| tool | what it does |
|---|---|
| `init-work.mjs --work W [--source path] [--name slug] [--harness h] [--model m] [--refresh]` | creates `W/{audio,script,look,scenes,render,final,ledger,_kit}`; copies the skill's `runtime/` and `components/` (whatever they hold) into `W/_kit/`; renders `W/look/look.json` to `look.css` with the scene tools' look generator and mirrors the look into `W/_kit/look/`; writes `W/RUN.json` (name, source, created, `invoked_at`, skill commit, harness, `groups`). Idempotent, relocatable; the kit is copy-if-missing (a file the kit author changed is kept; `--refresh` overwrites) |
| `stage-ledger.mjs <begin\|rev-begin\|rev-end\|rev-run\|end\|register\|status\|init> (--ledger D \| --work W [--agent a]) --stage id ...` | the per-stage record: time, tokens, attempts, live revisions with a reason, harness and model. `begin --at <iso>` and `rev-* --at` record after the fact, flagged retroactive. `end` without `begin` records an `unbegun` row and exits 3. `rev-run --stage S --reason R -- <command ...>` wraps a command in `rev-begin` / `rev-end` (the revision always closes; the command's exit code is returned). `rev-begin` on a stage that already ended is recorded against its last attempt with the flag `after-end-revision` instead of being refused. `register --marker <mk-...-<ledger dir name>-<hex nonce>>` finds the calling agent's transcript: the marker is the one the brief generators print per agent; more than one match is refused with the count (`--newest` to take the most recent). `--ledger` must be an existing ledger dir or inside `--work`; a flag with no value is an error (no stray `ledger` folder). `status` lists open stages and open after-end revisions. In zsh define `L(){ node "$S/tools/ops/stage-ledger.mjs" "$@"; }`, not a variable holding a command |
| `pool.mjs status\|release --work W ...` | the scene-author pool: at most 6 active at once, enforced inside `stage-ledger.mjs begin` (exit 4, POOL FULL); `status` lists who is active, `release` frees a dead author's slot |
| `token-reader.mjs` | the claude-code token adapter (window sums, whole-life sums, `--find-marker`); other harnesses give `unavailable` |
| `stage-report.mjs --work W [--dirs a,b,c] [--out f]` | per stage row: wall, model, tool and other seconds, thinking and output tokens, from each ledger dir's own registered transcripts; merges many dirs |
| `run-report.mjs --work W [--started iso] [--ended iso\|now] [--video-seconds n] [--out f] [--json] [--save]` | the final stats table and the totals (a) summed, (b) elapsed, (c) clock span, (d) critical path, (e) all-in tokens, (f) wall clock from invocation to finished video, and the D15 metric |
| `scene-brief.mjs --work W --segment key \| --all \| --table` | fills the scene-author brief from `audio/beats-input.json` (key, lines, duration, paths, a unique ledger marker, which is also printed on the line after the brief), creates the author's private ledger dir, writes `audio/line-word-table.md`. Briefs go to `W/scenes/_briefs/<key>.md` |
| `agent-brief.mjs --work W --role script\|audio\|render [--set NAME=value] [--source path]` | the same for the script, audio and render agents (the marker of the agent is printed after the brief path); refuses to write a brief with a placeholder unfilled |
| `handoff.mjs --work W` | writes `W/HANDOFF.md` from the ledgers and the files: stages done, segments, what is next, what is open, transcripts, how to resume |

Library files: `ops-lib.mjs` (paths, argument parsing, groups, unions), `brief-lib.mjs` (template filling, the line and word table), `stages.json` (stage id to report row and next step).

## A run, in order
```
node init-work.mjs --work W --source <the section's text file> --name <slug>
node agent-brief.mjs --work W --role script --set SOURCE_RANGE="..." --set SECTION="..."      # then the audio brief ...
node scene-brief.mjs --work W --all                                                           # after alignment
node stage-ledger.mjs status --work W                                                         # nothing may stay open
node handoff.mjs --work W                                                                     # after every stage
node run-report.mjs --work W --ended now --save --out W/final/RUN-REPORT.md                   # at the end
```

## Tests
`node --test tests/ops/*.test.mjs` from the skill folder: offline, synthetic transcripts and ledgers with hand-computable numbers (model/tool split, union and clock-span arithmetic on six parallel stages of different lengths, init-work idempotent and relocatable against a stub skill, every brief placeholder filled).
