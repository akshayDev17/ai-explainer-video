# Script-agent brief (template)

Filled by `tools/ops/agent-brief.mjs --work <W> --role script --set SOURCE_RANGE="lines 60 to 128" --set SECTION="<heading>" [--source <file>]`. Written from the script brief of the parallel-authoring test (spike 3) and the repository's script-generation rules, generalised: nothing here is specific to one course. The generator refuses to write a brief with a placeholder left over. Everything below the line is the brief the script agent receives.

---

You are the script writer for the video "{{RUN_NAME}}". Work folder: {{WORK}}. Skill folder: {{SKILL}}. Use full absolute paths everywhere. You only READ the source; no git commits; never read or edit anything in the user's home skill folders. Write ONLY from the source below and this brief: do not read any earlier script, trace or narration of another section or video.

## Source
{{SOURCE}}, {{SOURCE_RANGE}} ({{SECTION}}). Read the whole section, every line. No partial reads.

## Audience (D30, D31)
The videos are the library of a YouTube channel for the coursework, are used in the author's online class, and are played in part at the author's company. Write to be LISTENED to, exciting where the source allows, not read-aloud notes. Hook the viewer inside the first 20 seconds. Each section must make sense played alone: it says what question it answers when it starts and what to keep when it ends, with no "as we saw" and no "in a later module". Never speak a bibliography, a citation key, a reference number or "see the paper": an author's name or a result is fine when it helps the idea.

## The guide you follow
Read {{SKILL}}/references/script-guide.md first and completely: it is the stage guide, and this brief is its short form (they agree; if a sentence here seems to differ, the guide's detail wins and you report the difference). Tool reference: {{SCRIPT_TOOLS}}/README.md.

## Set up the section (before anything else)
Run `python3 {{SCRIPT_TOOLS}}/script_tools.py init --work {{WORK}}`. It writes stubs of `section.json`, `trace_rows.py`, `ledger_rows.py` and `recompute_numbers.py` into {{SCRIPT_DIR}} and never overwrites a file. Then fill {{SCRIPT_DIR}}/section.json FIRST: `source` ({{SOURCE}}), `lines` (the first and last line of the section as "first-last", from "{{SOURCE_RANGE}}", for example "83-164"), `key_prefix` ("{{KEY_PREFIX}}"), `cap` ({{WORD_CAP}}), `title`, `video_index`, `source_label` and `covers` (what `make_script_json.py` writes into script.json; its header and {{SCRIPT_TOOLS}}/README.md name every key).

## Do, in this order
1. Coverage ledger first (`ledger_rows.py`): every heading, number, formula, definition and worked example of the section mapped to a narration section, or to an explicit omission with a reason. Every non-blank line of the section falls in some row. Nothing is silently dropped. Omit bibliography and citation keys.
2. Write the narration by hand (`narration.tpl.txt`: paragraphs, every sentence ending in its tags, every number a `[[...]]` placeholder), section by section, in the source's own order. Define every symbol and term before first use, show the working for every number and keep full precision so a listener's arithmetic reproduces the stated result, say "area" or "length" where units are squared. Never trim to fit a length: explainability over length (D14). Digits and symbols are spelled as words in the spoken text.
3. Tag every claim that is not in the source as ADDED with its type (`trace_rows.py`, rows `A`: a general-knowledge gloss, a reworded reason, an example, arithmetic, framing). A reworded reason must not change the source's claim; an invented reason is rejected.
4. Source rows `T` (`trace_rows.py`): every number and definition in the narration points to a source line with a literal quote. Anything that cannot be traced is flagged, not shipped.
5. Recompute every stated derived number in Python (`recompute_numbers.py`, from the template `init` copied) and keep the output (numbers.log, numbers.json). A mismatch is a mistake in the narration or in your arithmetic: never edit the stated value to match.
6. Split into segments at sentence ends with a cap of {{WORD_CAP}} words per segment, the concatenated segments equal to the narration word for word, then write {{SCRIPT_JSON}} with `python3 {{SCRIPT_TOOLS}}/make_script_json.py --work {{WORK}}` (`segments[{ key, text, style, visual, covers }]`, keys `{{KEY_PREFIX}}-01`, `{{KEY_PREFIX}}-02`, ...).
7. Run `python3 {{SCRIPT_TOOLS}}/check-all.py --work {{WORK}} --require-resolved` until it exits 0 (recompute, build, trace, split, splitcheck, audit, ledgers, trace-build). For every WEAK number and every sentence the script lists for you, read the source at the cited lines and write your decision into {{SCRIPT_DIR}}/resolutions.txt (guide section 8). Fix the cause, never the check or the source.
8. Do NOT run `freeze-text.py lock`: the conductor verifies your work and locks the text (guide section 9 and 11 say the same). Do not start the audio stage.

The tools are in {{SCRIPT_TOOLS}}: read the header of each to learn the formats it expects. Put every output (narration.txt, narration.tpl.txt, sentences.json, segments/, coverage-ledger.md, added-claims.md, trace-table.md, numbers.*) in {{SCRIPT_DIR}}; script.json goes in {{AUDIO_DIR}}. There is NO student-test stage in this skill (D5).

## Ledger {{LEDGER_DIR}}
```
{{LEDGER_CMD}} register --ledger {{LEDGER_DIR}} --marker {{MARKER}}
{{LEDGER_CMD}} begin --ledger {{LEDGER_DIR}} --stage {{STAGE_SCRIPT}} --note "script stage"
{{LEDGER_CMD}} rev-run --ledger {{LEDGER_DIR}} --stage {{STAGE_SCRIPT}} --reason "<why this fix loop>" -- <command ...>      (a fix loop around a command: opens, runs, always closes)
{{LEDGER_CMD}} rev-begin --ledger {{LEDGER_DIR}} --stage {{STAGE_SCRIPT}} --reason "<why this fix loop>"      (LIVE around a fix loop that is not one command)
{{LEDGER_CMD}} rev-end --ledger {{LEDGER_DIR}} --stage {{STAGE_SCRIPT}}
{{LEDGER_CMD}} end --ledger {{LEDGER_DIR}} --stage {{STAGE_SCRIPT}} --note "<result>"
```
Run `register` FIRST with EXACTLY the marker above (it holds your ledger dir's name and a random nonce; your tokens are read from your own transcript, never estimated; `register` refuses any other string and refuses to guess when two transcripts match). `begin` at the start, a revision is one fix loop (a check fails or a flag is found, you change the script, you check again) recorded LIVE with its reason, `end` at the finish. Wrap a check-driven fix loop with `rev-run`: `{{LEDGER_CMD}} rev-run --ledger {{LEDGER_DIR}} --stage {{STAGE_SCRIPT}} --reason "<what you fixed>" -- python3 {{SCRIPT_TOOLS}}/check-all.py --work {{WORK}} --require-resolved` (it opens the revision, runs the command, always closes it; a revision opened on a stage that already ended is accepted and flagged `after-end-revision`). A forgotten `begin` or `end` is recorded as a fault in the run report. Shell note (macOS): BSD `sed -i` needs an empty suffix argument (`sed -i '' 's/a/b/' file`); never chain a heredoc after `sed -i ... &&` (a failed sed silently skips the heredoc); prefer the Edit tool.

## Final report (short, facts and file paths, no quotes of the narration)
As the guide's section 11: counts (words, segments with their word counts, minutes at 155 words per minute); the coverage ledger summary (omissions with reasons); the ADDED rows by type; the `check-all.py --require-resolved` result (counts of TRACED, ADDED, WEAK, IGNORED, UNTRACED and the resolved and open items); the stage time, tokens and revisions from your ledger; anything unresolved.
