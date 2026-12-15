# Publish guide: chapters, captions, title, thumbnail

Stage 25 is OPTIONAL: the video is finished at 24c. Offer it in the final answer (or do it when the user asked for a publish-ready folder). It uses the shared tools `publish.mjs` and `thumbnail.mjs`; both are offline (no API), need only Node, ffmpeg and (thumbnail) Chrome, and never upload anything. Notation: `S` skill root, `T` shared tools, `W` work folder, `L` the stage ledger command (`pipeline.md`).

Why chapters matter here: the videos are played in part (D31), so the chapters, each with a title, are the clip boundaries. Make each chapter a stretch that stands alone.

## 25a Chapters, captions, title, description

```
$L begin --work $W --stage 25a --note "chapters, captions, title"
# write $W/audio/publish.json (below), then
node $T/publish.mjs --work $W/audio --script $W/audio/script.json --captions-words $W/audio/beats-input.json --dest $W/final/publish
$L end --work $W --stage 25a --note "<chapters, cues>"
```
`--work` is the AUDIO folder: the tool reads `timeline.json`, `publish.json` and `narration/<key>.src` there. `--script` makes the output folder name (`<videoIndex>-<slug of the title>`) and cross-checks the keys.

**`W/audio/publish.json`** (you write it from the script; a chapter is a run of consecutive segments):
```json
{ "youtubeTitle": "Why deeper networks got worse",
  "blurb": "Two to four plain sentences: the question the video answers and what the viewer keeps. No citation, no link.",
  "chapters": [ { "title": "The puzzle", "segments": ["m09s1-01", "m09s1-02"] },
                { "title": "The test",   "segments": ["m09s1-03"] },
                { "title": "The fix",    "segments": ["m09s1-04", "m09s1-05"] } ] }
```
The tool checks, and exits 2 listing every error: at least 3 chapters (YouTube ignores fewer); the first chapter starts at 0:00 (anchor it to the first segment); chapter starts strictly increase; every chapter is at least 10 s; a title is 1 to 40 characters and no two are the same; every key has a window; `youtubeTitle` is one line of at most 100 characters (a warning past 70, and for all capitals or stacked `!` and `?`). A chapter starts at its first segment's window start, so chapters can only fall on segment boundaries: pick the boundaries where a new question or idea begins (the script's paragraphs), and title each chapter by its idea in the viewer's words. A video with fewer than three segments cannot make three chapters: skip the chapters, say so, and still write the title and description by hand.

**Captions.** Without `--captions-words` the tool makes one cue per segment (a 35 s cue is not a caption); always pass `--captions-words $W/audio/beats-input.json`: it builds cues from the aligned words (a cue ends at punctuation once it has 4 words, at 9 words, or past 3.5 s; a word with no time is placed by linear interpolation between its neighbours; global time is the segment's window start plus the scene time). It also writes `captions.cues.json`. The caption text is the script's own words, verbatim. Spot-check three cues against the video: first, middle, last.

**Outputs.** In `W/audio/`: `title.txt`, `description.md` (the blurb, a blank line, then `0:00 Title` lines: paste-ready), `captions.srt`. With `--dest`, copied into `W/final/publish/<videoIndex>-<slug>/`. Warnings print with a warning sign and do not stop the run; read them.

## 25b Thumbnail

Needs `title.txt` in the destination folder first (run 25a), and a PNG still taken from this video's own scenes:
```
$L begin --work $W --stage 25b --note thumbnail
node $S/tools/scene/shot.mjs <key> <t> $W/audio/thumb-still.png --work $W      # a still of the scene at time t seconds
echo '{"videos":[{"index": <videoIndex>}]}' > $W/plan.enriched.json            # videoIndex as in audio/script.json
# write $W/audio/thumbnail.json (below), then
node $T/thumbnail.mjs --work $W/audio --script $W/audio/script.json --plan $W/plan.enriched.json --dest $W/final/publish --standalone
$L end --work $W --stage 25b --note "<hook>"
```
**`W/audio/thumbnail.json`:**
```json
{ "hook": "Deeper got worse", "still": "thumb-still.png", "highlight": ["worse"],
  "focus": { "x": 0.5, "y": 0.5, "zoom": 1.4 }, "accent": "#FFD400", "badge": "NEW" }
```
`hook` (required): 5 words or fewer, 32 characters or fewer, adds to the upload title and does not repeat it (an error when it does; a warning when most words are shared); `still` (required): a PNG path relative to the audio folder or absolute; `highlight`: hook words to colour; `focus`: `x`, `y` fractions 0 to 1 and `zoom` 1 to 4; `accent`: a hex colour; `badge`: 1 to 16 characters. Exit 0 written, 1 a missing input, 2 the config or the PNG fails a check, 3 a series with no playlist decision.

The series label reads `<playlist>-Part <X>, <title>`. The playlist name is only ever the user's: with more than one video in the plan and neither `--playlist "<name>"` nor `--standalone`, the tool exits 3 and you ask the user; never invent a name. For one video, `--standalone`. Output: `W/audio/thumbnail.png` (1280 x 720, under 2 MB, a real PNG), `thumbnail.small.png` (320 x 180, the phone size), copied to `W/final/publish/<videoIndex>-<slug>/thumbnail.png`. LOOK at both with an image-reading tool: the hook must read at the small size and the still must show the mechanism, not a mostly empty frame. Remove a stray `thumbnail.jpg` it warns about.

## Report

List the files with paths, the chapter table (time and title), the title, and anything the user must decide (the playlist name, the blurb's wording). Do not upload; the user does.
