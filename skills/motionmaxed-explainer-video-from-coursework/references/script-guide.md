# Script guide: writing the narration of one section

For the agent that writes the narration and its fidelity files. It is the whole of the script stage: read it once, then work in the order
below. The tools are in `tools/script/` (reference: `tools/script/README.md`); every command takes `--work <workDir>` and the files live
under `<work>/script/`. You only READ the course source. There is no student-test stage in this skill (D5): the checks below test
fidelity, not understanding, so understanding is your job while you write.

You write from the source text and this guide, never from an earlier script as a template.

## 0. What you hand over

In `<work>/script/`: `narration.tpl.txt`, `narration.txt`, `sentences.json`, `segments/`, `coverage-ledger.md`, `added-claims.md`,
`trace-table.md`, `trace_rows.py`, `ledger_rows.py`, `recompute_numbers.py`, `numbers.log`, `numbers.json`, and (when audio starts) `script.lock.json`.
In `<work>/audio/`: `script.json`, the segments to voice. Everything is written by you or by a tool run by you; nothing is typed into a
generated file by hand.

Start with `python3 tools/script/script_tools.py init --work <work>`: it writes `section.json`, `trace_rows.py`, `ledger_rows.py` and
`recompute_numbers.py` as stubs. Fill `section.json` first: the course README (`source`), the section's first and last line (`lines`,
"60-128"), the segment key prefix (`key_prefix`, for example `m08s1`), and the `title`, `video_index`, `source_label` and `covers` that go into
`script.json`.

## 1. Read the whole source section, every line

No partial reads. Read the section, then the lines just around it enough to know where it starts and ends. Note every heading, number,
formula, definition, worked example, quote, table and probe question. Pointers to other modules or sections ("M5 owns this", "section 6
meets a real case"), code-file names, bibliography keys and course-internal labels carry no idea of their own: they are omitted, with a reason,
in the ledger (section 3).

## 2. Who the narration is for (D30, D31), and the thought chain (D57)

The videos are the library of a YouTube channel for the coursework, are used in the author's online class, and are played in part, one section
alone, at the author's company. Write for the ear, not for the page.
- **Hook inside the first 20 seconds** (about 50 words at the speaking pace). Open on the question, tension or surprise the section answers:
  two published numbers for one network, a result that looks wrong, a cost that does not add up. Not "in this video we will cover". The
  hook is an ADDED row of type `framing` (it adds no fact), built on a source row.
- **Exciting where the source allows.** Short sentences next to long ones, a concrete number or picture before the abstraction, a real
  question the listener can hold ("which one is its real score?"). Do not invent drama, an anecdote or a reason the source does not give.
- **Every section plays alone.** It says early what question it answers and ends on what to keep. No "as we saw", "as in the last video",
  "later in the course", "in a later module", "see the next section". Where the source leans on an earlier idea the listener may not have, define it in a
  sentence (an ADDED `gloss` or `reworded-reason` row) instead of pointing to it.
- **Never speak a citation.** No bibliography key (`szegedy2015googlenet`), reference number, bracket, "see the paper", year-in-brackets. An
  author's name or a named result helps the idea and is allowed ("Simonyan and Zisserman built networks from three by three kernels").
- **The thought chain (D57).** Course notes are often written as a chain of reasoning: a question, the obvious first attempt, why it breaks
  (with the concrete failure), the fix, what is now true, and a closing question that leads into the next section. When the source is
  written that way, the narration speaks every link, in the source's order: each section opens on its question in words that need nothing
  before it; the first attempt sounds like reasoning ("the obvious move is to..."), never like a bullet label ("the instinct, colon"); the
  "why it breaks" step is never dropped (it is the lesson); and each section ends on what to keep, then voices its closing question as the
  bridge into the next. This is not "as we saw": the bridge looks forward and stands alone, so a section played alone still works.
- **Write sentences that can be drawn (D55).** Each explanatory sentence names something a scene can show: an actor, an object or an event
  ("the broker copies the order into three queues", not "fan-out provides decoupled distribution"), and each segment's `visual` field in
  `script.json` names the concrete picture it calls for, taken from the source's own images and metaphors. The screen carries pictures,
  not text: the scene author draws what you say, and the narration itself is never printed on screen.
- Explainability over length (D14): never trim to fit a time. A long section becomes more segments (section 7). Nothing in this guide is a
  reason to cut an idea; a sentence you cut is a ledger omission with a reason, or it was not in the source.

## 3. Coverage ledger first (`ledger_rows.py`)

Before writing, list every item of the section with its source lines, kind, the T rows (section 5) that will carry it, and for each item left
out an explicit reason:

```python
# (source lines, item, kind, [T ids narrated], omission reason or None)
ROWS = [
 ("60", "Heading: why stacks of small kernels", "heading", ["T0"], None),
 ("62-63", "Claim: every network was declared better than the one before", "claim", ["T1"], None),
 ("69-70", "Notation: symbols keep the earlier module's meaning", "notation", [], "Cross-module pointer; none of those symbols appears in this section."),
]
```
**Allowed omission reasons** (D56; the coverage auditor treats any other reason as a coverage miss): navigation (a table of contents,
link-only lines, rules, a bibliography); a pointer to another module or section whose idea is glossed where it is needed or not needed at
all; a literal dump (bytes, a code listing, an ASCII diagram) that the scene shows on screen, ONLY when the narration still says its meaning
and its values; text duplicated elsewhere in the section (cite the line); a heading whose idea opens the narrated section.

Write the line column so that every non-blank line of the section falls in some row (`"250,263,266"` and `"62-63"` forms both work).
`make_ledgers.py` (run by `check-all.py`) writes `coverage-ledger.md` from it and fails on a source line in no row, on a T row in no ledger
row, and on a row that claims to be narrated but is carried by no sentence. Nothing is silently dropped; every omission has a reason.

## 4. Write the narration template (`narration.tpl.txt`)

Paragraphs are separated by a blank line; each paragraph becomes one segment (or several, if long). Every sentence ends with its tags in
braces. Hand-write, section by section, in the order the source's own chain gives.

```
Would you rather build one big filter or a stack of small ones? {T0,A1} A convolution layer with a [[3x3]] kernel sees [[3]] pixels along
each axis. {T1} A second [[3x3]] layer stacked on it sees [[5]] pixels, and a third sees [[7]]. {T2} A pixel is one dot of the image. {A3}
```

**Rules of the text**
1. **Define before first use.** Every symbol, term, abbreviation and acronym is defined in the sentence before the first time it is used. An
   acronym is spoken letter by letter in the text so the voice spells it ("I L S V R C"), and defined. A symbol from a formula (`C`, `m`, `rho`)
   is introduced by what it counts or measures before it appears in an equation.
2. **Numbers are spoken as words, and the working is shown.** Every number in the template is a placeholder (below), so the tool knows its
   value. Say "area" or "length" where units are squared. Show each calculation as a listener can follow: operands, the operation, the result,
   in steps, with full precision kept through the intermediate steps so a listener's arithmetic reproduces the stated result; round only
   at the end and say you rounded ("fifty-five point one, about fifty-five percent").
3. **Spoken text has no digits and no symbols.** `build` fails on any of `0-9 [ ] { } $ × = * _ ` # < > ^ \ |`. Say "times", "equals",
   "squared", "over", "x sub one". Equations are spoken as sentences the ear can follow, never read symbol by symbol without meaning.
4. **One sentence, one tag group.** A sentence is the text up to its closing punctuation and its tags. A sentence with no tag at the
   end merges with the next one into a single sentence and loses its own tag: `build` reports it ("a tag is missing mid-paragraph").
   Avoid full stops inside a sentence (`e.g.`, `vs.`, `Fig.`): the aligner and the beats treat every `. ? !` followed by a space as a line end.
5. **The sentence is also the unit of the picture.** The audio stage aligns by sentence (a "line"), and every scene beat is anchored to a line
   and a word index, so write sentences that each carry one beat of the explanation, not a long chain of clauses.
6. Attribute by author name where it helps; no keys.

**Placeholders** (spelled by `numwords.py`, each records its value for the trace):

| placeholder | spoken | values recorded |
|---|---|---|
| `[[5]]`, `[[200704]]` | five; two hundred thousand, seven hundred four | 5; 200704 |
| `[[10.07]]`, `[[12.0]]` | ten point zero seven; twelve point zero | 10.07; 12.0 |
| `[[11x11]]` (two parts) | eleven by eleven | 11, 11 |
| `[[y:2009]]` | twenty oh nine (2012: twenty twelve; 2000: two thousand) | 2009 |

A percent is `[[55]] percent`, a fraction is "eighteen over twenty-five", a power is "C squared". A number a listener must compute is a
placeholder too, and has an ADDED arithmetic row (section 5) with its working in `recompute_numbers.py` (section 6).

**Tags**
- `T<n>`: a source row: the sentence says what the source says at those lines. Several tags are allowed (`{T4,T5}`).
- `A<n>`: an ADDED row: anything not in the source (section 5).
- `C`: a connective that carries no claim and no number ("Check the cases.", "Here is why."). A `C` sentence that carries a number fails.
Every sentence has at least one tag. Every number in a sentence must be in the source lines of one of its T rows, or listed with an A row.
**Arithmetic carries its operands.** A sentence that works a sum ("twenty-seven point eight eight minus twenty-five point zero three is two point eight five") is tagged with the A row of the result AND with the T rows that hold its operands (`{T12,T13,A5}`): the A row lists only the numbers not in the source (the result), so an operand left to the A row alone fails the number check. Tag every operand's T row on every sentence that says it.

## 5. Source rows, ADDED rows, trace table (`trace_rows.py`)

```python
# T = [(id, first_line, last_line, literal quote of those lines, kind)]    the quote must be literally in the source lines (whitespace collapsed)
T = [
 ("T1", 62, 63, "Every network in this module was declared better than the one before it.", "claim"),
 ("T9", 82, 83, "their 2009 paper described \"12 subtrees with 5247 synsets and 3.2 million images in total\"", "number"),
]
# A = [(id, type, claim, basis, [numbers])]    numbers = every number the narration says under this row that is not in the source lines
A = [
 ("A1", "framing", "Hook: two published numbers for one network; which is the real score.", "rhetorical question built on T24/T30; adds no fact", []),
 ("A6", "arithmetic", "Ten percent error to eight percent is a drop of two percentage points.", "illustration of T4; invented numbers; logged", [10, 8, 2]),
]
```
- Quote the source literally, short, and cover the numbers: `trace` checks the quote is in lines `first..last` and takes the allowed numbers
  from those lines.
- **Tag everything that is not in the source as ADDED, with a type:** `gloss` (a general-knowledge definition of a source word),
  `reworded-reason` (a reason the source implies, in other words: it must not change the source's claim; an invented reason is rejected),
  `example` (an illustration, with its invented numbers logged), `arithmetic` (working shown for a number the source states or implies, recomputed
  in `numbers.log`), `framing` (a hook, signpost or roadmap sentence that adds no fact), `cross-section` (from another part of the same README,
  cite the line), `external-fact` (outside the README: avoid, and say so). `make_ledgers.py` writes `added-claims.md` from the rows and the
  segments each is spoken in.
- Anything you cannot trace is flagged, not shipped: either find its source lines, mark it ADDED with its basis, or remove it.
- Run `script_tools.py trace`: it exits 1 with a flag per problem (unknown tag, untagged sentence, number not in its rows, quote not found,
  arithmetic row with no log entry) and writes `trace-table.md` (every number and definition to its source lines).

## 6. Recompute every derived number (`recompute_numbers.py`)

Copy of `recompute_numbers.template.py` (`init` makes it). One `R.chk(row, label, computed, stated)` per number the narration CALCULATES (a
number the source states and the narration repeats needs none). Keep exact arithmetic (`Fraction`, `Decimal`), round only where the narration
rounds (`nd=`), add to `also=(...)` the other numbers spoken with that result, and add `R.check_spelling("y:2009", "twenty oh nine")` for any
unusual placeholder. Run it; it writes `numbers.log` and `numbers.json` and exits 1 on a mismatch. A mismatch is a mistake in the
narration or in your arithmetic: find which, never edit the stated value to match.

## 7. Split into segments (`script_tools.py split`, `splitcheck`)

Cap 130 words per segment (`cap` in `section.json`). A paragraph over the cap is cut only at sentence ends, into equal-ish parts; a paragraph
under the cap is one segment. Never shorten to fit. `splitcheck` must report zero word differences between the concatenated segments and
`narration.txt`. Segment keys are `<key_prefix>-NN`. `make_script_json.py --segments 1-6` writes `<work>/audio/script.json` for the segments
the audio stage voices (the first N, so voice and storyboards can start early; section 9); keys keep their numbers.

## 8. Run the checks until they pass

`python3 tools/script/check-all.py --work <work>` runs in order: recompute, build, trace, split, splitcheck, audit (every number of the source
is spoken or omitted on purpose), ledgers, trace-build, freeze (if locked). Exit 1 on any flag. Fix the cause, never the check. Each fix loop is
a revision, recorded with its reason in the ledger of the run.

**The script-built trace table (`trace_build.py`, D34).** It reads the spoken narration, finds every number mention, lists the best source
lines with a quote, and classifies it:
- `TRACED` (exact, spoken-form-normalised, or derived from `numbers.log`), `ADDED` (an A row of the same segment carries it), `IGNORED` (a
  small incidental number: "one of the layers", "two things", "first," as a signpost), `WEAK`, `UNTRACED` (fails the run).
- **WEAK** is a small number attached to a noun (a stride, a layer count, a version, a step or formula number) whose value is in the section
  only on lines that do not share the noun. Read the source at the cited lines and decide: write `<id> L246` into `resolutions.txt` when the
  source does say it (`03.1.n1 L10  # 'One 7x7 layer'`), `<id> ADDED A06`, or change the narration if the number is wrong (a real error shows
  as WEAK when the new value happens to be elsewhere in the section: "stride five" for "stride four").
- **Sentences with no number** ("needs agent trace") are listed with their nearest source lines: confirm each is a faithful statement of the
  source or an ADDED row, and write `<sentence id> L246-247`, `<sentence id> ADDED A03` or `<sentence id> C`. The script cannot judge a
  definition or a claim; you can. The line number it quotes is the line of a two-line window that HOLDS the overlap (never a blank line); source lines are hard-wrapped, so a claim may continue on the next line: read the line before and the line after.
- **Resolution file format (`resolutions.txt`).** One decision per line, `<id> <decision>  # comment`. A sentence id is `<segment number>.<sentence number>` (`03.2`); a WEAK number mention id is `<sentence id>.n<k>` (`03.1.n1`: the k-th number mention of that sentence, counted from 1 in the order spoken; a power such as "C squared" is a mention; the id is printed next to every WEAK item in `trace-table-built.md`). A decision is `L<line>` or `L<from>-<to>` (the source says it there), `ADDED A<nn>` (an ADDED row carries it) or `C` (a connective, for a sentence). **A sentence takes ONE decision value**: a sentence that states a source claim and also carries an ADDED gloss gets the source lines (`03.2 L10-11`) and the gloss is covered by its A tag; do not write two lines for it. Each WEAK mention of the same sentence has its own `.n<k>` line.
- `check-all.py --require-resolved` is the last gate: it fails while any item is open.

## 9. Streaming and the freeze rule (D40)

When the first segments pass `check-all.py --require-resolved`, tell the conductor which ones; the CONDUCTOR (never you) locks them: `freeze-text.py lock --segments 1-3`, then `make_script_json.py
--segments 1-3`. Audio, alignment and the storyboards of those segments start then, while you finish the rest. `estimate-durations.py
--segments 1-3` gives per-line duration estimates (word count at 155 words per minute, +-10 percent) in the shape of `beats-input.json`, so a
storyboard can start before the audio exists; the measured beats always win at build. After the lock, text is frozen: `freeze-text.py check`
(also run by `check-all.py`) names any locked segment whose text changed. Changing one is a decision, not a polish: re-lock it, and its audio,
alignment, beats and scene are redone.

## 10. Known limits of the tools, and what you do about them

- **Years.** `[[y:2009]]` speaks "twenty oh nine" and `trace_build` reads "twenty oh nine", "twenty twelve" and "nineteen ninety-five" as years.
  "Twenty twenty" is read as the year 2020 even where you meant two numbers (twenty, then twenty): rephrase. The transcriber writes years and
  spoken numbers as digits, so the aligner leaves them unmatched (null word times): that is expected, not an error in the script.
- **Spoken powers of symbols ("sigma squared", "C squared").** `trace_build.py` reads `<base> squared` as a power and matches it with `\sigma^2`, `\sigma_B^2`, `σ²`, `x^2`, `(a+b)^2` in the source, comparing a Greek base by NAME (`sigma`) and a Latin base by its letter; the exponent must agree. When the source does not write that symbol, do one of two things: narrate the QUANTITY ("the variance", "the squared spread") so no power is spoken, or register the symbol form as an ADDED row (type `gloss`) whose claim contains the spoken form ("the variance is written sigma squared"): the power then reads ADDED. A `resolutions.txt` line cannot clear an untraced power (it is a number mention, not a sentence).
- **A missing tag merges two sentences.** `build` now reports it. Add the tag; do not split the check.
- **Small numbers are a weak signal (D43, D44).** A small number replaced by another that is written elsewhere in the section passes a value
  check. A constant inside a spoken formula ("m plus one") is traced as before and the recompute step never reads the narration. Re-read every
  small number against its noun at the source yourself (the WEAK list is where the script helps; the rest is yours). The incidental list
  ("IGNORED") is worth one scan for a number misread as filler. The rules and word lists were tuned on CNN course notes; on a new course, extend
  the lists at the top of `trace_build.py` if a real number is ignored.
- **Hand-written number words skip the value record.** If you type "seventeen" instead of `[[17]]`, `trace` cannot see it (the built table
  still reads it). Use placeholders for every number that carries a value.
- **Abbreviations with full stops** split a sentence and its line. Spell them out.
- **The checks are by value and by words.** They cannot tell a faithful reworded reason from an invented one, or a correct definition from a
  wrong one: that is your reading of the "needs agent" list and your ADDED tags.
- **Shell on macOS.** BSD `sed -i` needs an empty suffix argument (`sed -i '' 's/a/b/' file`); GNU `sed -i 's/a/b/' file` fails there. Never chain a heredoc after `sed -i ... &&`: a failed sed silently skips the heredoc and the file keeps its old content. Prefer the Edit tool for changing files.
- **Do not edit the source, the checks or the rows to make a check pass.** A check that cannot pass is a finding: report it.

## 11. Final report (short: facts and paths, no narration quotes)

Words and segments (with their word counts), minutes at 155 words per minute, the coverage summary (omissions with reasons), the ADDED rows
by type, `check-all.py` result (counts of TRACED, ADDED, WEAK, IGNORED, UNTRACED and the resolved and open items), whether you wrote the segments the conductor may lock (you never run `freeze-text.py lock` yourself: the
conductor verifies, has the text audited (stage 20b) and locks), and anything unresolved. Add:
- **The chapter list:** each source section to its first and last segment key (with an opening chapter for the hook), and where a
  section runs past about 6 minutes, one proposed split point at one of its own sub-questions.
- **Each section's spoken opening question and closing bridge** (one line each).
- **Packaging proposals (D58):** three upload-title candidates (at most 70 characters, the searchable subject in the first ~40), a title
  per chapter (at most 40 characters, in the viewer's words, all different) and a 2 to 4 sentence blurb. Every claim in them must be one the
  narration makes.

**After your report: fix rounds (stage 20b, D56).** An independent auditor checks your narration against the source. The conductor sends
you ONE numbered list, `FIX-ROUND-<n>.md`; answer every item FIXED (with the sentence id) or DISPUTED (with the source line and why), re-run
`check-all.py --require-resolved`, and record each round as a revision in your ledger (`rev-begin --reason "fix round <n>"` / `rev-end`). Do
not argue a finding you can fix; dispute only what the source contradicts.
