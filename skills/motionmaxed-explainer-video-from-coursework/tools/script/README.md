# tools/script: the script and audio-prep tools

Offline tools for the script stage (narration, fidelity checks, segments) and the prep of the audio stage (what is voiced, what the aligner
returns, what the scenes anchor to, what the shared assembler needs). The audio, alignment, render and assembly tools themselves are the
shared ones in `skills/explainer-video-from-coursework/tools/` (D35); nothing here calls an API.

Every tool takes `--work <workDir>` (default: the current directory) and finds the skill from its own file location. Python 3.9+ standard
library only; `assemble-prep.mjs` needs Node. Read the instructions for the agent that writes the narration in
`../../references/script-guide.md`; this file is the tool reference.

## Work layout (D46)

```
<work>/script/   section.json  narration.tpl.txt  narration.txt  sentences.json  segments/ (seg-NN.txt, segments.json)
                 trace_rows.py  ledger_rows.py  recompute_numbers.py  numbers.log  numbers.json
                 coverage-ledger.md  added-claims.md  trace-table.md  number-audit.tsv  trace-build/  resolutions.txt  script.lock.json
<work>/audio/    script.json  narration/ (per-segment wav, words.json)  narration.wav  timeline.json  lines.json
                 beats-input.json  beats.js  line-word-table.md  estimates.json
<work>/assemble/ manifest.json  timeline.json  narration.wav            (made by assemble-prep.mjs for the shared assemble.mjs)
```

The agent supplies four inputs: `narration.tpl.txt` (the narration with placeholders and tags), `trace_rows.py` (the source rows `T` and the
ADDED rows `A`), `ledger_rows.py` (the coverage ledger) and `recompute_numbers.py` (built from the template). `script_tools.py init` writes
stubs of all of them. `section.json` holds the settings of the section:

| key | meaning |
|---|---|
| `source`, `lines` | the course README (relative to the work folder, or absolute) and the section's first and last line, `"60-128"` |
| `key_prefix` | segment keys are `<key_prefix>-NN` |
| `cap` | words per segment, default 130; longer paragraphs are split at sentence ends, never trimmed (D14) |
| `title`, `video_index`, `form`, `style`, `source_label`, `covers`, `visual_exclude_rows`, `wpm` | what `make_script_json.py` writes into `script.json` (`wpm` default 155 for the plan length) |

A flag with the same name as a key wins over the file.

## Script stage

| tool | does | main inputs | outputs | exit 1 when |
|---|---|---|---|---|
| `script_tools.py init` | writes stubs of the four agent inputs and `section.json`, never overwrites | none | the stubs | never |
| `script_tools.py build` | template to words: `[[...]]` placeholders spelled by `numwords.py`, tags read from the end of each sentence | `narration.tpl.txt` | `narration.txt`, `sentences.json` | a digit or symbol is left in spoken text; two sentences share one tag group (a tag is missing mid-paragraph) |
| `script_tools.py trace` | the hand trace check: each T quote is literally in its source lines; each A number is in `numbers.json` or the section; each sentence is tagged, with known tags, and every number it speaks is in its tagged rows | `sentences.json`, `trace_rows.py`, `numbers.json`, `section.json` | `trace-table.md` | any flag (unknown tag, untagged sentence, untraceable number, missing quote, arithmetic row without a log entry) |
| `script_tools.py split` | paragraphs to segments, cutting only at sentence ends when a paragraph is over `--cap` | `narration.txt` | `segments/seg-NN.txt`, `segments/segments.json` | a segment is over the cap |
| `script_tools.py splitcheck` | the concatenated segments equal the narration word for word | `narration.txt`, `segments/` | `split-diff.txt` | any difference |
| `recompute_lib.py`, `recompute_numbers.template.py` | the library and the template for the section's own `recompute_numbers.py`: recompute every derived number, compare with the stated one, write the log | the section's arithmetic | `numbers.log`, `numbers.json` | any mismatch |
| `coverage_audit.py` | every numeric token of the source lines is spoken, spoken elsewhere, a pointer, an equation label, a code span, omitted on purpose (a ledger omission row), or UNSPOKEN | `sentences.json`, `trace_rows.py`, `ledger_rows.py` | `number-audit.tsv` | any UNSPOKEN token |
| `make_ledgers.py` | `added-claims.md` and `coverage-ledger.md` from the rows and the mechanical sentence-to-segment map | `trace_rows.py`, `ledger_rows.py`, `sentences.json`, `segments/` | the two files | a row says narrated but no sentence carries its tags; a T row is in no ledger row; a non-blank source line of the section is in no ledger row |
| `trace_build.py` | the script-built trace table (D34, D43, D44): finds every number the narration speaks, lists candidate source lines, quotes them, classifies each TRACED / ADDED / WEAK / IGNORED / UNTRACED; lists sentences with no number for the agent. `--small-max N` (default 10, `-1` off), `--list-ignored`, `--resolutions FILE`, `--require-resolved`, `--ctx-threshold`, `--prior` | `segments/segments.json`, source, `numbers.log`, `numbers.json`, `added-claims.md` | `trace-build/trace-table-built.md`, `trace-build.json` | a number is UNTRACED; exit 2 with `--require-resolved` while the agent has open items |
| `check-all.py` | runs `recompute`, `build`, `trace`, `split`, `splitcheck`, `audit`, `ledgers`, `trace-build` and, when a lock exists, `freeze`, in order; skips a step whose prerequisite failed | all of the above | a summary table | any step fails or is skipped; `--require-resolved` also fails on open agent items; `--resolutions` (default `resolutions.txt`) |
| `freeze-text.py lock\|check` | the freeze rule (D40): `lock [--segments 1-3]` writes the sha256 of each chosen segment's text; `check` names every locked segment whose text changed, vanished or moved | `segments/segments.json` | `script.lock.json` | `check` finds a change, or there is no lock; re-running `lock` is the explicit way to accept a change |

### Evaluation and seeded-fault tools (for the people who tune the checks)

| tool | does |
|---|---|
| `eval_trace_build.py` | compares the built table with the hand table (sentence, number pairs: same line, adjacent, top-4, different line) |
| `eval_small_numbers.py before.json after.json eval.json` | before (`--small-max -1`) and after the small-number rules: counts, where WEAK items went, examples of each class |
| `trace_build_faults.py` | seeds faults into a copy of the segments: an untraceable claim, an untraceable size, single-number changes; a correct sentence must stay clean. Exit 1 if a must-catch case is missed |
| `trace_build_faults_small.py` | seeded faults for the small-number check: incidental sentences must be IGNORED, an attached number with an unknown noun must be caught |
| `small_mutation_test.py` | changes one small number per sentence and counts how many the check flags (a rate measured on that script, in-sample) |
| `fault_lib.py` | shared helpers of the two fault scripts |

## Audio prep

| tool | does | inputs | outputs |
|---|---|---|---|
| `make_script_json.py [--segments 1-6]` | the file the shared `build-audio.mjs` voices: `videoIndex`, `title`, `form`, `planTargetMinutes`, `segments[{key,text,style,visual,covers}]`; `--segments` picks a slice by number (`1-6`, `3`, `1,4,7-9`); keys keep their numbering | `segments/`, `sentences.json`, `trace_rows.py`, `section.json` | `audio/script.json` |
| `estimate-durations.py [--segments 1-3] [--wpm 155] [--calibrate timeline.json]` | per-line duration estimates from word counts (D40), in the shape of `beats-input.json`, so storyboards start before the audio exists | `audio/script.json` or `segments/segments.json` | `audio/estimates.json` |
| `make_beats_input.py [--audio DIR] [--video-id ID] [--min-coverage 0.5] [--align-log FILE] [--validate-only]` | the beats the scenes anchor to: repaired line times (the aligner's last unmatched words are put back into their line), per-word scene times (null where the aligner could not match a word, with an estimate `startEst` beside it; spoken numbers written as digits count as covered), `beats.js`, the reading table (`~` = estimate); then validates | `audio/script.json`, `timeline.json`, `lines.json`, `narration/*.words.json` | `beats-input.json`, `beats.js`, `line-word-table.md`; exit 1 when windows do not tile, line count differs from sentence count, lines are not monotone or leave their window, a word is outside its line, word entries do not match script words, or coverage is below `--min-coverage` |
| `assemble-prep.mjs [--parts-dir DIR] [--out DIR] [--name N] [--film-config F] [--link]` | writes `manifest.json`, `timeline.json` (with `windows`) and `narration.wav` for the shared `assemble.mjs --parts-dir`, and prints the command; refuses a missing part or sidecar, a part rendered for another segment, keys that differ from `script.json`, windows that do not tile | `audio/beats-input.json`, `script.json`, `narration.wav`, `<parts-dir>/<key>/part-<key>.mp4` + `.render.json` | `<work>/assemble/` |

## Known limits of the checks (details in the guide)

- The trace check reads numbers and claims by value and word overlap. It cannot judge a definition or a reason: sentences with no number are
  listed for the agent. A number replaced by another number that appears elsewhere in the section passes a value check (D44: a weak signal).
- The small-number rules (D43) and the vocabulary lists at the top of `trace_build.py` were tuned on CNN course notes; the rates quoted in
  `docs/decisions.md` are in-sample. On a new course, read the IGNORED list once and extend the lists if a real number is ignored.
- Hand-written number words in the template are not recorded as values (the hand trace cannot see them); the built table reads the spoken
  words, so it still checks them. Use placeholders for every number that carries a value.
- `make_beats_input.py` derives lead, gap and tail from `timeline.json`. A spoken number the transcriber writes as digits ("27.88", "25.03%,") and an acronym it writes
  differently have no aligned time (null), but every such word carries an ESTIMATE (`startEst`/`endEst`, `est: "digits"` or `"gap"`) that a scene reads with `B.fEst` after declaring the sub-beat `est: true`
  (`../../references/scene-guide.md` section 2). A gap of script words that is made only of spoken-number words and sits where the transcriber wrote digits counts as COVERED: `coverage = (aligned + numberWords) / script words`
  (a worked-subtraction segment went from 0.455 to 1.000). Any other unmatched word still counts against `--min-coverage` (default 0.5) and is listed when coverage is under 0.8; a deliberate lower value is
  recorded with its reason in `W/HANDOFF-notes.md`, never lowered silently.
- `trace_build.py` reads a spoken power ("sigma squared") against `\sigma^2`, `\sigma_B^2`, `σ²`, `x^2`, `(a+b)^2` (Greek bases by name, exponent compared); a symbol the source does not write is traced through an ADDED row
  whose claim names its spoken form, or not spoken (narrate the quantity). The needs-agent list names the line of the window that holds the overlap.

## Tests

`python3 -m unittest discover -s tests/script -v` from the skill root: a tiny fixture section, each tool on a clean fixture and on a seeded
fault, a fake aligner for the beats, and (when Node and ffmpeg are installed) the shared `assemble.mjs` accepting the prepared folder.
