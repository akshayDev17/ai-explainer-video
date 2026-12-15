# trace-build: results (PROTOTYPE - throwaway, spike/tracer-1, never merged)

Decision D40, lever 2: the number-to-source-line trace table is built by a script; the agent only resolves what the script cannot map.
Held-out material: module 08 section 3 (README lines 237-372). The narration, `work/script/script.json` and the README were only READ.
Stage id 10a in the spike ledger. Tool: `wt/spike2/tracer/trace_build.py`; evaluation: `eval_trace_build.py`; seeded faults: `trace_build_faults.py`; all three run by `run_trace_build.sh`.

## Commands (exact)
```
# build (0.8 s wall, 0.74 s user, measured with `time`, three runs 0.81 to 0.85 s)
python3 wt/spike2/tracer/trace_build.py --script work/script/script.json --source work/scratch/notes/08-classic-architectures.md --lines 237-372 \
  --numbers-log work/numbers.log --numbers-json work/numbers.json --added work/added-claims.md --out work/script/trace-build
# evaluate against the hand-written table (trace_rows.py + sentences.json tags, the table the script agent wrote)
python3 wt/spike2/tracer/eval_trace_build.py work/script work/script/trace-build/trace-build.json work/script/trace-build/eval.json
# seeded faults (edits copies of script.json only)
python3 wt/spike2/tracer/trace_build_faults.py work work/script/trace-build/faults wt/spike2/tracer
# all of it:  wt/spike2/tracer/run_trace_build.sh
```
Outputs in `work/script/trace-build/`: `trace-table-built.md` (the table), `trace-build.json`, `eval.json`, `eval-summary.txt`, `faults-output.md`, `faults/<case>/` (the edited copies and their tables). Exit code: 1 if any number is UNTRACED; with `--require-resolved` 2 while the agent has open items.

## What the tool does
1. Splits the 43 segments into 212 sentences (same 212 as the hand table) and finds every number in the spoken text: cardinals ("one hundred thirty-eight million", "four thousand, ninety-six"), decimals, percent, ordinals, years, sizes ("eleven by eleven"), ratios ("eighteen over twenty-five"), powers ("C squared"). 444 mentions.
2. Indexes every number written in source lines 237-372 (digits with thousands commas, decimals, percent, "11×11" / "11x11", `\frac{18}{25}`, `X^2`, number words, ordinals; citation keys and code spans blanked).
3. For each mention, candidate lines = lines holding the same value in any written form. They are ranked by idf-weighted word overlap between the sentence and the source words within 150 characters of the token (source lines are hard-wrapped and one is very long), plus a bonus for words next to the number, plus a proximity prior from the sentence's anchored large numbers (the narration follows the source order). The best line, its quoted text and the kind are written to the table.
4. Kinds: `exact` (digit literal in the source), `spoken-form-normalised` (needed a mapping: "A by B" to A×B, number word or ordinal in the source, "N million" to N, X squared to X^2, "A over B" to \frac), `derived` (value found on the result side of a line of `numbers.log`, or the sentence is arithmetic and shares two or more numbers with a log line; the log line number and id are linked), `ADDED:<type>` (an ADDED row of the same segment in `added-claims.md` carries the number), `UNTRACED` (none of these; fails the run).
5. A small number (below 20) must also have a neighbouring word of the narration within 45 characters of the source token; otherwise it is `WEAK` (listed for the agent, exit code unchanged). A signpost ordinal ("First, ...") with no ordinal in the source is `LABEL`.
6. Every sentence with no number is listed as "needs agent trace" with its 3 nearest source lines by word overlap (and its nearest ADDED row if the overlap is at least 0.34). The script does not judge it.
7. Optional `--resolutions file`: one line per agent decision (`05.2 L248-249`, `01.5 C`, `07.3.n1 L256`, `03.4 ADDED A06`); resolved items leave the open list. Tested for mechanics only (3 decisions: open 54 to 52, exit 2 under `--require-resolved`).

## Result of the build (real script, no edits)
444 number mentions in 212 sentences: TRACED 412 (exact 158, spoken-form-normalised 126, derived 128), ADDED 1 (external-fact, "224 by 224", row A35), WEAK 30, ordinal LABEL 1, **UNTRACED 0**.
Of the 160 "specific" numbers (a size, ratio, decimal, year, or an integer of 20 or more) all 160 are traced or ADDED, none WEAK.
Sentences with no number, which the script cannot judge: **54 of 212 = 25.5%** ("needs agent trace"). The other 158 sentences carry a number; 132 of them are fully traced, 26 carry a WEAK or LABEL mention. Their non-numeric content (definitions, claims, glosses) is also not judged by the script (see limits).

## Evaluation against the hand-written table
Unit: (sentence, number value). The hand table gives 258 such pairs (376 spoken values, repeats merged). For each, the hand mapping is the cited lines of the sentence's T rows that contain the value, or its A row (derived / ADDED) when no cited line holds it.
```
Counter({'SAME_LINE': 177, 'SAME_DERIVED': 49, 'IN_TOP4_NOT_TOP1': 12, 'ADJACENT_LINE(hard wrap)': 9, 'DIFFERENT_LINE': 6, 'HAND_DERIVED_SCRIPT_SOURCE': 4, 'SCRIPT_NO_SOURCE_LINE': 1}) hand pairs 258 new mentions 123
hand pairs (sentence, number value): 258; with a cited source line 205; derived/ADDED only 53
  SAME_LINE: 177
  SAME_DERIVED: 49
  IN_TOP4_NOT_TOP1: 12
  ADJACENT_LINE(hard wrap): 9
  DIFFERENT_LINE: 6
  HAND_DERIVED_SCRIPT_SOURCE: 4
  SCRIPT_NO_SOURCE_LINE: 1
hand T rows that carry a spoken number: 62; all their pairs reproduced on the same line: 51; same or adjacent line: 55
  T rows with at least one pair not reproduced: ['T26', 'T33', 'T35', 'T36', 'T49', 'T76', 'T81']
specific numbers (>=20 or decimal): 90; same/adjacent/derived-agree: 87
small numbers (<20): 168; same/adjacent/derived-agree: 148
```
Reading it:
- **Reproduced exactly: 177 on the same line** and **49 derived or ADDED in agreement** (the script links the same arithmetic as the hand's A rows) = 226 of 258 = 87.6%. Add **9 on the line next to the hand's range** (the source is hard-wrapped, the number sits on the adjacent line of the same statement) = 235 of 258 = 91.1%.
- At the level of the hand's T rows: 62 T rows carry a spoken number; 51 of them are reproduced on the same line for every number they cover, 55 within one line. The 7 with at least one pair not reproduced: T26, T33, T35, T36, T49, T76, T81.
- By size of number: the 90 specific numbers (20 or more, or decimal): 87 agree; the 168 small numbers (below 20): 148 agree. All disagreement is concentrated in small numbers inside formula and working sentences, where the same value (1, 2, 3, 4, 5, 9) sits on many lines.
- **Mapped to a different line: 23 pairs.** Verdicts (my reading of the narration sentence against both lines), listed below. In 20 the hand table is right, in 3 the script is right or both are defensible. In 12 of the 23 the hand's line is among the script's top 4 candidates.
- **Hand rows the script misses: 0** (every hand pair has a script mention). One needed a fix during the build: "Station two's" (possessive) was not parsed at first; fixed.
- **Rows the script finds that the hand table lacks: 123 mentions** (not (sentence, value) pairs of the hand). All are values 0 to 5 (1: 44, 2: 23, 5: 12, 3: 6, 0: 3, 4: 3) plus 22 ordinals and 10 powers; none is 10 or more. These are the hand-typed number words the hand check could not see (the placeholder check only covers `[[n]]` values; the handoff lists this blind spot). Of the 123: 91 cardinals (70 traced, 21 WEAK for the agent), 22 ordinals (21 traced, 1 LABEL), 10 powers (all traced). No new number is UNTRACED, so the hand table has no missed untraced number; it has an uncovered class. Worth the agent's look among the WEAK ones: "Inception version three" (source writes "v3"), "formula five" and "step five" (the source's equation number 5), subscripts "e one", "e two", "layer-one".

### The 23 mappings that differ
| sentence | value | hand lines | script top line | verdict |
|---|---|---|---|---|
| 07.4 | 1000 | A14 only (no line) | 256 | script right: "1000-way" is on line 256; the hand tagged only the gloss, so its row lacks the source line (hand gap) |
| 12.2 | 3 | 269-270 | 307 | hand right (3×3 layer from 64 to 64 channels); script's 307 is another 3×3 filter; hand line is its 3rd candidate |
| 12.2, 12.3 | 9 (two sentences) | 269-270 | 272 | hand right (9·64·64); 272 has 9C^2, same number in symbolic form |
| 15.1 | 9, 2, 1 (three pairs) | 277-278 | 273 | hand right (the ratio formula is on 277); 273 holds 9mC^2 and (2m+1) |
| 15.3 | 2 | 277-278 | 283 | hand right (rho(2) = 18/25 is on 277); 283 is "for m ≥ 2" |
| 17.6 | 4, 1 | 283-284 | 281, 273 | hand right ((4m-1)(m-1) on 284); script lines are unrelated |
| 17.7 | 2, 1 | 283-284 | 321 | hand right; 321 is the one-template argument |
| 18.4 | 3, 4 | 284-285 | 288, 281 | hand right; script lines are unrelated |
| 25.5, 25.6 | 1 (3 pairs), 5, 0 | 314-315 | 338, 282, 307 | hand right (the check e=(1,1), (5,0), (100,0) is on 314-315); 338 is "1-2 point ablations", 307 "zero weight" |
| 36.5 | 64 | A35 only | 369 | hand and script differ: 64 channels of stage 1 is on 255 (script's 3rd candidate), so the hand row could cite 255 (hand gap); script top-1 369 is wrong |
| 36.5 | 224 | 363-364 | none (ADDED) | hand right: "224 px" is on 363; the narration says "224 by 224", a size the source never writes, so the script falls back to ADDED A35 |
| 37.2 | 3 | A35 only | 364 | hand right (three convolutions per stage is the external VGG layout); 364 "stages 3 to 5" is a coincidence |
| 41.1 | 2 | A37 only | 369 | script right or equal: "station 2" is on 369 in the section; hand cited the opening scene |
| 42.1 | 3 | 369 | 367 | hand right (369 "three 3×3 layers"); 367 is the neighbouring tradeoff paragraph with 3×3 |

Net: where they differ the script is right 2 times (07.4 1000, 41.1 station two), once the hand is incomplete (36.5 sixty-four), and the hand is right otherwise. The script's wrong lines are all for small numbers inside formula sentences; for the 90 numbers of 20 or more (or decimal) the script agrees with the hand (same or adjacent line, or the same derived link) in 87; the 3 exceptions are 1000 (script right), 64 and 224 (rows above).

## Needs-agent sentences (share, and how good the script's proposals are)
54 sentences with no number = 25.5% of 212. Against the hand's tags:
- 36 sentences have a hand source line and the script's top-1 nearest line is that line (within 1 line); 4 more have it among the top 3; 0 miss. (31 T-only, 5 T plus an ADDED row; 4 top-3.)
- 4 sentences are ADDED-only in the hand table and the script's ADDED hint names the same row.
- 10 sentences are connective ("Here is why.", "Check the cases.") with no source line; the script cannot tell them from a short claim (its nearest-line scores overlap), so the agent marks them `C`.
So the agent's job on these 54 is to confirm a proposed line, not to find one. This is the script proposing from word overlap against the hand's answer; it does not show that the line supports the claim (that stays the agent's reading).

## Estimated tokens the agent would still write (an estimate, not a measurement)
- What was hand-written today (from `trace_rows.py`, counted by me): 84 T rows = 2,077 words, 39 A rows = 610 words, 212 sentence tags = 249 tag tokens, about 2,940 words. Note: `work/trace-table.md` (5,193 words) is generated by `script_tools.py trace` from those rows; the agent did not type it. If the stage report counts its 5,200 words as the agent's writing, check that.
- The tool's table replaces the 30 T rows of kind number and formula (649 words), the number quotes, the numbers column and the sentence-to-row mapping for numeric sentences. The T rows of kind claim, definition, quote and heading (54 rows, 1,344 words) become one decision line each (about 3 to 5 words with a line number): 54 decisions plus 31 WEAK/LABEL decisions is about 85 lines, roughly 300 to 400 words. The A rows (610 words) and `added-claims.md` (1,158 words) stay hand-written, because the script reads them.
- Estimate for the trace-table authoring: from about 2,330 words (T rows plus tags) to about 400 words, about 80% less writing; reading rises by the needs-agent list, which is 2,047 words (the section of `trace-table-built.md`; the 54 sentences alone are 625 words). Tokens: multiply words by about 1.3 to 1.5; I did not measure it.
- Not covered: a numeric sentence also carries definitions and claims; the script only checks its numbers. Today the hand T row judges both. The estimate assumes the agent still reads the 158 numeric sentences' wording once, which costs reading, not writing.

## Seeded faults (copies of script.json; the original is untouched)
(a) untraceable claim, (b) a digit changed in a stated number, (c) a number correctly spoken in words, plus the ADDED path and two known-limit cases.
### a1 added untraceable claim (42 percent, 17,000) in segment 13
exit code 1 (1 = a flag was raised)
```
trace_build: 213 sentences, 446 mentions, TRACED 412, ADDED 1, WEAK 30, LABEL 1, UNTRACED 2; needs-agent sentences 54
UNTRACED 13.3 'forty-two' = 42
UNTRACED 13.3 'seventeen thousand' = 17000
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 13.3 spoken='forty-two' value=42 -> UNTRACED / None; no candidate source line
  mention 13.3 spoken='seventeen thousand' value=17000 -> UNTRACED / None; no candidate source line

### a2 added claim with a size not in the source (13 by 13), segment 13
exit code 1 (1 = a flag was raised)
```
trace_build: 213 sentences, 445 mentions, TRACED 412, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 13.3 'thirteen by thirteen' = 13
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 13.3 spoken='thirteen by thirteen' value=13x13 -> UNTRACED / None; no candidate source line

### a3 an ADDED-row number (112, row A35) said in segment 36, where A35 applies
exit code 0 (1 = a flag was raised)
```
trace_build: 213 sentences, 446 mentions, TRACED 413, ADDED 2, WEAK 30, LABEL 1, UNTRACED 0; needs-agent sentences 54
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 36.7 spoken='one hundred twelve by one hundred twelve' value=112x112 -> ADDED / ADDED:external-fact; no candidate source line

### a4 the same sentence in segment 13, where no ADDED row carries it
exit code 1 (1 = a flag was raised)
```
trace_build: 213 sentences, 446 mentions, TRACED 413, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 13.3 'one hundred twelve by one hundred twelve' = 112
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 13.3 spoken='one hundred twelve by one hundred twelve' value=112x112 -> UNTRACED / None; no candidate source line

### b1 36,864 -> 36,684 (first occurrence, segment 12)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 12.3 'thirty-six thousand, six hundred eighty-four' = 36684
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 12.3 spoken='thirty-six thousand, six hundred eighty-four' value=36684 -> UNTRACED / None; no candidate source line

### b2 14.8 -> 14.9 (segment 5)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 05.6 'fourteen point nine' = 14.9
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 05.6 spoken='fourteen point nine' value=14.9 -> UNTRACED / None; no candidate source line

### b3 11x11 -> 11x17 (segment 1)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 412, ADDED 1, WEAK 29, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 01.2 'eleven by seventeen' = 11
open for the agent: 54 sentences, 30 number mentions (0 decisions loaded)
```
  mention 01.2 spoken='eleven by seventeen' value=11x17 -> UNTRACED / None; no candidate source line

### b4 55 percent -> 56 percent (segment 13)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 13.2 'fifty-six' = 56
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 13.2 spoken='fifty-six' value=56 -> UNTRACED / None; no candidate source line

### b5 144 million -> 143 million (segment 7)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 07.6 'one hundred forty-three million' = 143000000
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 07.6 spoken='one hundred forty-three million' value=143000000 -> UNTRACED / None; no candidate source line

### b6 7.3 -> 7.8 (segment 35)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 35.3 'seven point eight' = 7.8
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 35.3 spoken='seven point eight' value=7.8 -> UNTRACED / None; no candidate source line

### b7 'eleven to nineteen weight layers' -> 'eleven to sixteen' (16 is on the same source line, as VGG-16) (segment 7)
exit code 0 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 412, ADDED 1, WEAK 30, LABEL 1, UNTRACED 0; needs-agent sentences 54
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 07.5 spoken='sixteen' value=16 -> TRACED / exact; best source line 257: ......E run from 11 to 19 weight layers; D is VGG-16 and E...
  (exit code 0, nothing UNTRACED: the edited number exists in the section, so a substitution by another number from the section is invisible to a value check; only the WEAK count can move, see the header line)

### b8 'stride four' -> 'stride five' in segment 4 (5 is elsewhere in the section)
exit code 0 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 31, LABEL 1, UNTRACED 0; needs-agent sentences 54
open for the agent: 54 sentences, 32 number mentions (0 decisions loaded)
```
  mention 04.3 spoken='five' value=5 -> WEAK / exact; best source line 249: ......heir single model beat AlexNet's by 1.7% top-5 on the...
  (exit code 0, nothing UNTRACED: the edited number exists in the section, so a substitution by another number from the section is invisible to a value check; only the WEAK count can move, see the header line)

### c1 correctly spoken 'eleven by eleven', 'seven by seven' (extra sentence, segment 1)
exit code 0 (1 = a flag was raised)
```
trace_build: 213 sentences, 446 mentions, TRACED 414, ADDED 1, WEAK 30, LABEL 1, UNTRACED 0; needs-agent sentences 54
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 01.7 spoken='eleven by eleven' value=11x11 -> TRACED / spoken-form-normalised; best source line 239: ...AlexNet's first layer used 11×11 kernels at stride 4. Did a network need larg...
  mention 01.7 spoken='seven by seven' value=7x7 -> TRACED / spoken-form-normalised; best source line 248: ......uced the 1st layer filter size from 11x11 to 7x7" and "made the stride of the...


Summary of the seeded faults:
- (a) caught: a1 (42 percent, 17,000), a2 (13 by 13). a3/a4 show the ADDED path: the same claim is ADDED (listed with type external-fact) in the segment whose ADDED row carries it, and UNTRACED in a segment where no ADDED row does.
- (b) caught: 36,864 to 36,684; 14.8 to 14.9; 11×11 to 11×17 (flagged because a size is checked as a whole: no 11×17 in the source); 55 to 56 percent; 144 to 143 million; 7.3 to 7.8. All six exit 1.
- (c) matched: "eleven by eleven" is matched to `11×11` (line 239, kind spoken-form-normalised), "seven by seven" to `7x7` (line 248, the source writes it as 7x7 with a letter x).
- Missed by design (b7, b8): a digit changed to another number that really is in the section ('nineteen' to 'sixteen' next to VGG-16; 'four' to 'five' for the stride). b7 passes silently (16 is on the same line as 19). b8 now moves from TRACED to WEAK (the count of WEAK goes 30 to 31, exit stays 0) because a small number needs an adjacent word. Before the adjacency rule b8 passed silently. The hand pipeline's tagged-line check (`script_tools.py trace`) catches b7-type changes because the tag limits the numbers a sentence may use; the built table cannot, so keep that check or add a per-sentence line pick.

## Limits and what I am unsure about
1. Value matching cannot see a substitution by another number that is in the same line or section (b7). Small numbers (0 to 5) are only weakly checked (context and adjacency); 30 of 444 mentions end up WEAK for the agent.
2. The hand-vs-script comparison uses the hand table as ground truth, though it can be wrong; where they differ I judged by reading, listed above.
3. Thresholds (context score 4.0, adjacency, proximity prior) were tuned on this one script, so the agreement figures are in-sample for the thresholds; no second held-out script was tried. The ranking and the prior would need re-checking on another section.
4. `derived` is assigned when the sentence is arithmetic and shares two or more values with a numbers.log line, or the value is on the result side of a log line. 128 mentions carry it; for small operands this is circumstantial (the link is to the working line, not to the specific operand).
5. Sentence ids differ from the hand's (segment.sentence, e.g. `12.3`, versus paragraph/sentence `p10s3`); the evaluation maps them by sentence text (212 of 212 equal).
6. Quoted source text is the 90-character window around the token after blanking citation keys and code spans.
7. Stage 10a ledger row (`ledger/ledger.jsonl`, stage id `10a`, attempt 1): 838.7 s wall (10:10:51Z to 10:24:50Z), harness claude-code, model claude-sonnet-5-5; tokens read from this agent's own transcript by `token-reader.mjs` (not estimated): 53 messages, input 106, output 96,617, cache creation 152,908, cache read 9,781,033. Four revisions with reasons, recorded **retroactively** (flagged `retroactive: true`; windows taken from my transcript's timestamps, because I did not call `rev-begin` live): 1 local-window scoring and log links (8,515 output tokens), 2 proximity prior (6,147), 3 adjacency, possessive and partial-size rules after fault b8 (7,319), 4 resolutions file and run script (7,206). The stage began after I had read the instructions, CLAUDE.md, the handoff and the hand table (about 90 s, not counted). Tokens are a floor by one message (the one issuing `end`). Because the render agent works at the same time, I ran the stage in a private ledger dir (`ledger-10a`, config lists only my transcript) and appended its rows to the shared `ledger/*.jsonl` afterwards; the shared config's windows would otherwise have summed the render agent's transcripts too. Before and after the append I compared the shared ledger: all 25 earlier rows intact, 26 now.
