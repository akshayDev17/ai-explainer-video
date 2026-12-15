# Stage ledger summary (stage group A). PROTOTYPE - throwaway

Harness: claude-code. Model: read from the transcript messages (claude-sonnet-5-5). Tokens: summed from this agent's transcript, never estimated; four usage fields kept separate (output includes thinking). Each stage total is a floor by at most one in-flight message.

| stage | name | attempt | seconds | revisions | tokens |
|---|---|---|---|---|---|
| 0 | instrument | 1 | 41.8 | 0 | 5 msgs | in 10 | out 4850 | cache-create 5390 | cache-read 441030 |
| 1 | plan (planner command only) | 1 | 4.5 | 0 | 1 msgs | in 2 | out 495 | cache-create 1844 | cache-read 93926 |
| 3 | script | 1 | 621.3 | 5 | 36 msgs | in 72 | out 89041 | cache-create 122113 | cache-read 6110189 |

## Revisions (stage 3; recorded after the fact, flagged retroactive, windows from transcript timestamps)

| n | reason | seconds | tokens |
|---|---|---|---|
| 1 | build check flagged 5 sentences with digits (top-5, top-1): rewrite as words | 11.6 | 2 msgs | in 4 | out 1324 | cache-create 5922 | cache-read 322512 |
| 2 | trace check flagged 20 items: 7 wrong quote/line ranges in trace rows, 13 numbers missing an A35 tag | 15.3 | 3 msgs | in 6 | out 1896 | cache-create 3438 | cache-read 517143 |
| 3 | read-through: 'Later, the authors said' asserted an ordering the source does not state; reworded | 18.4 | 1 msgs | in 2 | out 2134 | cache-create 1304 | cache-read 174281 |
| 4 | coverage review: section heading was not narrated; added opening sentence and trace row T84; corrected ledger wording about build order | 59.1 | 4 msgs | in 8 | out 8555 | cache-create 10051 | cache-read 742776 |
| 5 | read-through: two clumsy number sentences (H times W times; sixty-four times sixty-four, times) rewritten | 9.7 | 1 msgs | in 2 | out 1275 | cache-create 6549 | cache-read 196115 |

## Outside any stage (not attributed to a stage)

- pre-ledger reading and setup (08:02:52Z to ledger start): 18 msgs | in 36 | out 9990 | cache-create 86409 | cache-read 1165869
- after stage 3 ended (2026-12-15T08:15:45.788Z) to 2026-12-15T08:16:27.931985Z: handoff, summaries, commit: 3 msgs | in 6 | out 5919 | cache-create 6180 | cache-read 663337

Whole group A (stages + pre-ledger + post): in 126 | out 110295 | cache-create 221936 | cache-read 8474351

Headline metric (D19) is not computable for group A: no finished video yet (seconds of video per wall minute and tokens per finished minute are for group B onward).

## Stage group B (audio and alignment, 3-segment slice, 112.13 s of finished narration; no video yet)
Harness claude-code, model claude-sonnet-5-5, tokens summed from `agent-a9039ca388d49acd8.jsonl` (never estimated; floor by one message per stage). Gemini TTS and transcription API usage: unavailable (no adapter).

| stage | name | attempt | seconds | revisions | tokens |
|---|---|---|---|---|---|
| 4 | audio (verify A, 3 segments, 2 cache fault tests) | 1 | 346.8 | 0 | 10 msgs, in 20, out 5649, cache-create 27891, cache-read 820708 |
| 4b | alignment (1 request) | 1 | 96.3 | 1 (8.5 s, in 2, out 969, cache-create 4378, cache-read 107354: own-copy line-time repair, live) | 6 msgs, in 12, out 12006, cache-create 16482, cache-read 616004 |

Outside any stage: before stage 4 (reading CLAUDE.md, decisions, handoff, tool sources): 9 msgs, in 18, out 2721, cache-create 48567, cache-read 480667. After stage 4b to the end of the handoff and commit: 4 msgs, in 8, out 6196, cache-create 10631, cache-read 468195 (the final report message is not included). Whole group B up to that point: 30 msgs, in 60, out 27318, cache-create 104902, cache-read 2480688.

D19 metric for the slice (audio only, not finished video): 112.13 s of narration per (346.8 + 96.3) s of stages 4+4b wall = 0.25 s of narration per wall second; most of the wall time is batch TTS polling (~2 min per job) and the two seeded-fault runs.

## Stage group D1 (absorbed runtime, look, pre-render checks, scene guide; no scene built, no video)

Harness claude-code, model claude-sonnet-5-5, tokens summed from `agent-a7011a6ab51cc171f.jsonl` (never estimated; floor by one message per stage; this agent only, no subagent). 5a and 5c revisions are retroactive (windows from edit timestamps).

| stage | name | attempt | seconds | revisions | tokens |
|---|---|---|---|---|---|
| 5a | absorbed runtime, lint and look.py retune, proofs | 1 | 527.2 | 2 (lint X1 guard refused a lone data-eq equation (false alarm of my own r [30.0 s, out 5171]; look.py G0 NO MOTION failed a hold-heavy test video (1 of 179 frames m [27.0 s, out 3476]) | 46 msgs, in 92, out 62516, cache-create 120183, cache-read 8872944 |
| 5b | look (json, css generator, look-check, seeded fault) | 1 | 116.8 | 0 | 8 msgs, in 16, out 17182, cache-create 24486, cache-read 2094593 |
| 5c | three pre-render checks (beat, layout, text) and 24 fixtures | 1 | 553.3 | 3 (beat-check printed one B6 'never used' failure per beat when the scene [20.3 s, out 6299]; spoken-number parser dropped a sentence-final number word ('four.' not [5.1 s, out 700]; text-check judged a formula split over inline spans in pieces ('R = 1  [50.0 s, out 6496]) | 21 msgs, in 42, out 55262, cache-create 70588, cache-read 6697907 |
| 5d | scene guide, flag log, decisions, handoff | 1 | 264.1 | 0 | 13 msgs, in 26, out 20404, cache-create 29075, cache-read 4686898 |

Totals for D1 stages: 1461.4 s wall, in 176, out 155364, cache-create 244332, cache-read 22352342.

Outside any stage: reading the governing docs, the installed skill and the coursework tools before stage 5a began (about 08:29:24Z to 08:31:19Z); the final commit and report after stage 5d. Not attributed.

D19 headline metric is not computable (no finished video in this group). Stage 5c is the longest: most wall time was fixture runs in Chrome (24 fixtures x 4 tools, about 2 min per full matrix run).

## Group D2 (scene m08s3-01), stages 6, 6b, 6c (harness claude-code, model claude-sonnet-5-5; tokens read from the transcript, floor by one message per stage)
| Stage | What | Attempt | Seconds | Output tokens | Cache read | Revisions |
|---|---|---|---|---|---|---|
| 6 | storyboard.md (line by line) | 1 | 324.1 | 39,336 | 574,713 | 0 |
| 6b | build index.html + 3 components, checks | 1 | 214.7 | 30,169 | 1,397,615 | 0 (first passing draft at 8 min 54 s from stage 6 start) |
| 6c | visual review on stills and contact sheet, fix loop | 1 | 277.9 | 31,634 | 5,411,267 | 2 (72.6 s and 48.2 s) |
