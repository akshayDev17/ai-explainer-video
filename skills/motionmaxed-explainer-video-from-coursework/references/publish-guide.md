# Publish guide: chapters, captions, title, thumbnail

Stage 25 is COMPULSORY: the video is NOT finished at 24c. A run without `chapters.json`, `captions.srt`, `title.txt` and `description.md` in `W/final/` (and the same files plus `thumbnail.png` in `W/final/publish/<videoIndex>-<slug>/`) is an unfinished run; do not report it as done and do not offer the publish — do it. The thumbnail is not a chore either: it must be relevant to the video (a moment of THIS video's own scenes where the mechanism is on screen) and attractive at phone size — look at `thumbnail.small.png` at 320x180 and at the 1280x720 file, and try another still or hook if it is weak. It uses the shared tools `publish.mjs` and `thumbnail.mjs` (`$T`) and this skill's `make-chapters.mjs` and `caption-check.mjs` (`$S/tools/publish/`, README there); all are offline (no API), need only Node, ffmpeg and (thumbnail) Chrome, and never upload anything. Notation: `S` skill root, `T` shared tools, `W` work folder, `L` the stage ledger command (`pipeline.md`).

Why chapters matter here: the videos are played in part (D31), so the chapters, each with a title, are the clip boundaries. Make each chapter a stretch that stands alone.

**The ledger.** When the conductor runs 25a and 25b itself, they go in `W/ledger` as in SKILL.md. When a publish sub-agent runs them, it keeps its own ledger dir, made first (the tool refuses a `--ledger` that does not exist, and with neither `--work` nor `--ledger` it refuses to guess a place):
```
L(){ node "$S/tools/ops/stage-ledger.mjs" "$@"; }       # a function: zsh does not split a variable holding a command
L init --work $W --agent publish                         # makes $W/ledger-publish
L register --ledger $W/ledger-publish --marker <marker>  # FIRST, with the marker in the text of this very command
L begin --ledger $W/ledger-publish --stage 25a --note "chapters, captions, title"
```
The marker is the one the brief generator printed for this agent: `agent-brief.mjs` has no `publish` role, so the conductor makes one by the same rule (`mk-<run name>-ledger-publish-<8 hex characters>`, it must contain the ledger dir's name and a random hex nonce of 6 or more characters), puts it in the agent's brief, and the agent registers with exactly that string. In the commands below `L begin|end --work $W` means `--ledger $W/ledger-publish` for such an agent.

## 25a Chapters, captions, title, description

```
L begin --work $W --stage 25a --note "chapters, captions, title"
# 1. write $W/audio/publish.json (below)
# 2. cues, title, description, destination copy
node $T/publish.mjs --work $W/audio --script $W/audio/script.json --captions-words $W/audio/beats-input.json --dest $W/final/publish
# 3. chapters.json and the chapter block from the same titles
node $S/tools/publish/make-chapters.mjs --work $W --titles $W/audio/publish.json
# 4. leave the deliverables in W/final/, then check the captions
cp $W/final/publish/<videoIndex>-<slug>/{title.txt,description.md,captions.srt} $W/final/
node $S/tools/publish/caption-check.mjs --work $W
L end --work $W --stage 25a --note "<chapters, cues>"
```
`--work` of `publish.mjs` is the AUDIO folder: it reads `timeline.json`, `publish.json` (and, without `--captions-words`, `narration/<key>.src`) there. `--script` makes the output folder name (`<videoIndex>-<slug of the title>`, the slug cut at 64 characters) and cross-checks the keys.

**`W/audio/publish.json`** (you write it from the script; a chapter is a run of consecutive segments):
```json
{ "youtubeTitle": "Why deeper networks got worse",
  "blurb": "Two to four plain sentences: the question the video answers and what the viewer keeps. No citation, no link.",
  "chapters": [ { "title": "The puzzle", "segments": ["m09s1-01", "m09s1-02"] },
                { "title": "The test",   "segments": ["m09s1-03"] },
                { "title": "The fix",    "segments": ["m09s1-04", "m09s1-05"] } ] }
```
`publish.mjs` checks, and exits 2 listing every error: at least 3 chapters (YouTube ignores fewer); the first chapter starts at 0:00 (anchor it to the first segment); chapter starts strictly increase; every chapter is at least 10 s; a title is 1 to 40 characters and no two are the same; every key has a window; `youtubeTitle` is one line of at most 100 characters (a warning past 70, and for all capitals or stacked `!` and `?`). Pick the boundaries where a new question or idea begins (the script's paragraphs), and title each chapter by its idea in the viewer's words. A video with fewer than three segments cannot make three chapters: skip the chapters, say so, and still write the title and description by hand.

**Packaging for YouTube (D58).** The videos must be clicked, watched to the end and shared as well as teach; packaging is written from the locked script and the finished video, never from guesses, and it never promises what the video does not deliver.
- **Who:** the script agent proposes (its 20a report: three title candidates, a title per chapter, a blurb); you choose and finish them; the coverage auditor checks the draft in its packaging round (every promise delivered, cited by segment; each chapter title true to its time range) before you accept it.
- **Title (`youtubeTitle`):** at most 70 characters, one line; the searchable subject (the protocol, the algorithm, the named idea) in the first ~40 characters, which is what a phone shows; built on the video's real tension, a concrete question or surprise it answers; no all-capital words, no stacked `!` or `?`, no emoji; a series suffix only with a series name the user gave.
- **Description:** the first two lines (about 150 characters, shown above "...more") carry the hook and the searchable subject in plain words; then the blurb (2 to 4 sentences: the question answered, what the viewer can explain afterwards); then the chapter block the tool writes. After the tool runs, append to `description.md`: a series block (the other videos in watch order, each with a `<link>` placeholder for the user, never an invented URL) and at most three hashtags (YouTube shows the first three above the title; more is stuffing). No citation keys.
- **Chapters:** one per section of the source plus an opening chapter at 0:00 for the hook; a section longer than about 6 minutes may be split at one of its own sub-questions (the script agent proposes where). Chapter titles are in the viewer's words and carry the idea or a promise ("Why a database table chokes"), never a copied heading, "Part 3" or "Section 4".
- **Subtitles:** uploaded as a manual track (auto-captions mangle technical terms the script spells for the ear).

**Invalid `publish.json`.** The checks run first and the files after: on any error the tool prints the errors, exits 2 and writes NOTHING (no `title.txt`, `description.md`, `captions.srt`, `captions.cues.json`). A missing `publish.json` or `timeline.json` (or `--captions-words` file) exits 1. Fix the file and run again; there is nothing to clean up.

**Chapter start time.** A chapter starts at the WINDOW start of its first segment (`t0` in `beats-input.json`, `windows[key].start` in `timeline.json`), rounded to the nearest whole second; the window begins about 0.6 s before the first word, so the chapter begins just before the speech. The first chapter is 0:00. `publish.mjs` (the `description.md` block) and `make-chapters.mjs` (`chapters.json`) use this one rule, and a test compares them, so the two never disagree. A chapter ends where the next starts; the last at the track total. Timecodes read `m:ss`, or `h:mm:ss` from one hour.

**Chapters file.** `publish.mjs` does NOT write `chapters.json`. `make-chapters.mjs --work $W --titles <file>` does, into `W/final/chapters.json`: for each chapter `start` (seconds), `timecode`, `title`, `segments`, `end`, `duration`, plus the `description` chapter block. `--titles` takes the `publish.json` itself (or a plain list of `{title, segments}`). It checks the YouTube rules (at least 3 chapters, each at least 10 s, the first at 0:00) and that every segment sits in exactly one chapter, in order, prints every error and writes nothing when there is one (exit 2).

**Captions.** Always pass `--captions-words $W/audio/beats-input.json`: without it the tool makes ONE cue per segment (a 35 s cue is not a caption). With it, cues are cut from the aligned words: a cue ends at punctuation once it has 4 words, at 9 words, or past 3.5 s; a very short last cue of a sentence (fewer than 3 words) joins the one before it when the pair stays under 5.5 s. Global time is the segment's window start plus the scene time. A word with no aligned time takes its `startEst`/`endEst` when `beats-input.json` has them (`make_beats_input.py` writes them); any still untimed share the gap between the timed word before them (or the line start) and the timed word after them (or the line end). A cue is never shorter than 0.3 s: a shorter one borrows silence from the gap beside it, never past its segment window and never into a neighbouring cue (a warning counts them), so a zero-length cue cannot come out. The caption text is the script's own words, verbatim. The tool also writes `captions.cues.json` into the audio folder (cue, segment key, line, word numbers); `--dest` does not copy it.

**Validate the captions with `caption-check.mjs`, not by spot-checking.** `node $S/tools/publish/caption-check.mjs --work $W [--srt <file>]` (default `W/final/captions.srt`) fails (exit 2, every error listed) on: a malformed SRT or indices that are not 1, 2, 3 ...; a zero or negative length; an overlap; a cue outside the window of its segment, or more than 0.15 s outside that segment's speech; the cue texts of a segment, joined, differing from the script text of `audio/script.json` (it names the first differing word); a segment with no cue; a last cue ending past the track. It lists as warnings (exit stays 0) every cue over 22 characters per second: read them, and split or accept each one on purpose. Then LOOK at the video at the first, a middle and the last cue.

**Outputs.** Where each file ends up:

| file | written by | where |
|---|---|---|
| `title.txt`, `description.md` (the blurb, a blank line, then the `0:00 Title` lines: paste-ready), `captions.srt` | `publish.mjs` | `W/audio/`, and, with `--dest $W/final/publish`, copied to `W/final/publish/<videoIndex>-<slug>/` (slug of the script title, at most 64 characters) |
| `captions.cues.json` | `publish.mjs --captions-words` | `W/audio/` only |
| `chapters.json` | `make-chapters.mjs` | `W/final/` |
| `thumbnail.png` | `thumbnail.mjs` (25b) | `W/audio/`, plus `thumbnail.small.png` there; `thumbnail.png` copied to `W/final/publish/<videoIndex>-<slug>/` |

The deliverables to leave in `W/final/` are `chapters.json`, `captions.srt`, `title.txt`, `description.md`, `thumbnail.png` (copy the last one from the destination folder too: `cp $W/final/publish/<videoIndex>-<slug>/thumbnail.png $W/final/`). Warnings print with a warning sign and do not stop the run; read them.

## 25b Thumbnail

Needs `title.txt` in the destination folder first (run 25a), and a PNG still taken from this video's own scenes:
```
L begin --work $W --stage 25b --note thumbnail
node $S/tools/scene/shot.mjs <key> <t> $W/audio/thumb-still.png --work $W      # a still of that scene; t is SCENE seconds
echo '{"videos":[{"index":1}]}' > $W/plan.enriched.json                        # minimal plan: the video's own videoIndex (audio/script.json) as a number
# write $W/audio/thumbnail.json (below), then
node $T/thumbnail.mjs --work $W/audio --script $W/audio/script.json --plan $W/plan.enriched.json --dest $W/final/publish --standalone
L end --work $W --stage 25b --note "<hook>"
```
**`t` of `shot.mjs` is scene-local seconds, not film time:** 0 is the start of that segment's window (`t0` of the segment in `beats-input.json`), so a film second `F` is `t = F - t0`. Pick `t` from the scene's own stills, which are named by it (`W/scenes/<key>/review/t<seconds>.png`, and the contact sheet `review-contact-sheet.png` made from them), or from the finished-film sheet's times file `W/final/review/contact-<key>-<n>.times.txt`, which lists VIDEO seconds: subtract the segment's `t0`. Choose a moment where the mechanism is on screen and settled (a held frame at the end of a line), not a mostly empty frame.

**`W/audio/thumbnail.json`:**
```json
{ "hook": "Deeper got worse", "still": "thumb-still.png", "highlight": ["worse"],
  "focus": { "x": 0.5, "y": 0.5, "zoom": 1.0 }, "accent": "#FFD400" }
```
`hook` (required): 5 words or fewer, 32 characters or fewer, adds to the upload title and does not repeat it (an error when it does; a warning when most words are shared); `still` (required): a PNG path relative to the audio folder or absolute; `highlight`: hook words to colour; `focus`: `x`, `y` fractions 0 to 1 and `zoom` 1 to 4; `accent`: a hex colour; `badge` (optional, 1 to 16 characters, a sticker at the top right such as `"NEW"`): leave it out unless the user wants one, since a library video is rarely new. Exit 0 written, 1 a missing input, 2 the config or the PNG fails a check, 3 a series with no playlist decision.

**Framing.** The hook sits on the LEFT of the frame (about the left 60%, on a dark wedge), the badge at the top right. So choose the still (and `t`) so that what the viewer must see lies on the RIGHT, away from the hook, and keep `zoom` at 1.0 (the default: the whole still is shown, nothing is cropped, and `x`, `y` then change nothing). Never zoom in to "fill" the frame: a zoom crops around the focus point, and a centred or left focus cuts away the very content the hook is placed over. If a zoom is truly needed, put `focus.x` at 0.75 or more so that only the left edge, under the hook, is cut.

The series label reads `<playlist>-Part <X>, <title>`. The playlist name is only ever the user's: with more than one video in the plan and neither `--playlist "<name>"` nor `--standalone`, the tool exits 3 and you ask the user; never invent a name. For one video, `--standalone` (and the one-entry plan above). Output: `W/audio/thumbnail.png` (1280 x 720, under 2 MB, a real PNG), `thumbnail.small.png` (320 x 180, the phone size), copied to `W/final/publish/<videoIndex>-<slug>/thumbnail.png`. LOOK at both with an image-reading tool: the hook must read at the small size and the still must show the mechanism, with no content hidden behind the hook. Remove a stray `thumbnail.jpg` it warns about.

## Report

List the files with paths, the chapter table (time and title), the title, the caption-check result (cues, warnings), and anything the user must decide (the playlist name, the blurb's wording). Do not upload; the user does.
