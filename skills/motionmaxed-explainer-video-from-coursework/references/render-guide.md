# Render guide: render, gates, assembly, review

Stages 24a (render), 24b (gates), 24c (assemble and review), run by the conductor (or by a render agent from `agent-briefs/render-agent.md`). Notation as in `pipeline.md`: `S` the skill root, `T` the shared tools, `W` the work folder, `L` the stage ledger command. Every stage has `begin` and `end` in `W/ledger`, every fix loop a live `rev-begin --reason` and `rev-end`.

Do not start before `node $S/tools/scene/scene-status.mjs --work $W` exits 0 and `lsof -nP -iTCP:9451-9470 -sTCP:LISTEN` prints nothing.

## 24a Render

```
L begin --work $W --stage 24a --note "render, parallel"
node $T/film-config.mjs --work $W --film <name> --out $W/render/film-render-config.json [--mode gpu|software] [--fps 30]
bash $T/render-film.sh --work $W --config $W/render/film-render-config.json --out $W/render --renders-log $W/render/renders.jsonl --port0 9451 [--keys k1,k2] [--role final]
node $T/mode-pin-check.mjs --config $W/render/film-render-config.json --parts $W/render
L end --work $W --stage 24a --note "<film wall s, per-segment wall s and fps, mode-pin PASS>"
```
- `film-config.mjs` is the pin (D29): ONE Chrome mode, binary and flag set for the whole film. Default `--mode gpu`, `--fps 30`. It reads `audio/beats-input.json`, gives each segment its window and its frame count (cumulative-rounded, so the segments add up to the narration with no drift) and writes the options: `format: png`, `dedup: false` (frame skipping off), `parallel: true`, and a `consent` block. Mixing modes inside one film is forbidden: GPU and software rasterising differ by about 48 dB on every frame and the segments would differ at their seams. The mode is the same for every re-render of a segment.
- `render-film.sh` renders every segment of the config at once, segment `i` on port `port0 + i` (a `--keys` re-render keeps the port it had), reading each scene IN PLACE from `W/scenes/<key>/index.html` through the shared html host. Output `W/render/<key>/part-<key>.mp4` (silent) and `part-<key>.render.json` (the sidecar: segment, scene as reported by the page, mode, flags, format, dedup, frames, wall seconds, fps, port, sha256), a log `W/render/render-<key>.log`, and one row per render in `renders.jsonl`. Exit 0 only when every segment exited 0. Expect about 12 frames per second per segment on an M-class laptop with PNG capture, unchanged by running several at once (a 3,400-frame film took about 100 s parallel against about 290 s serial). The parallel wall time is about that of the longest segment.
- The wrong-video guard: each render must report the scene key it was given (`--scene-key`) and refuses a port that is already served. Two renders on one port silently encode the wrong video; this is why every segment has its own port.
- `settle-check.mjs --work $W --scene <key> [--mode gpu] [--from 2.5] [--frames 90] [--port 9390]` is the check for a stale first frame after a seek (exit 1 = stale frames). Run it on a scene whose first frames look wrong in the contact sheet.
- Summary for the stage note: `node -e "const r=require('fs').readFileSync('$W/render/renders.jsonl','utf8').trim().split('\n').map(JSON.parse).filter(x=>x.role==='final');for(const x of r)console.log(x.segment,x.frames,x.wall_s,x.render_fps,x.port)"`.
- Re-render one segment (after a scene fix): same `render-film.sh` with `--keys <key>` and the same config, then `mode-pin-check.mjs` again. Its parts are overwritten in place.

**Frame skipping (D38), only with the user's yes.** It copies frames whose page state did not change instead of capturing them: about 29 percent less render time in parallel on scenes authored with holds, but not pixel-guaranteed for HTML scenes (Chrome's pixels depend on which earlier frames were captured; a measured segment differed on 574 of 1,099 frames by 1 to 2 px of anti-aliasing, PSNR 61.8 dB or better, and the user judged it as good). A scene that draws a WebGL canvas switches it off by itself. To enable, after the user's yes, edit the config before rendering: `options.dedup` to `true` and the `consent.frame_skipping_on_page_state` text to the user's words and the date; `mode-pin-check.mjs` then expects every part to carry the same setting. For evidence, render one segment the other way into a side folder from a copy of the config with `options.dedup` flipped: `render-film.sh --work $W --config <the copy> --out $W/render-test --keys <key> --role test` (a non-final role is outside the film's pin check and the assembly), and compare the decoded frames. JPEG transport (`options.format: jpeg`) is never enabled: it changes every frame and has no consent.

## 24b Gates

```
L begin --work $W --stage 24b --note gates
python3 $S/tools/scene/gates.py $W/render/<key>/part-<key>.mp4 --work $W --key <key> --strict [--allow-creep 3.6-4.4,15.7-17.3]
node $S/tools/scene/min-text-scan.mjs <key> --work $W
L end --work $W --stage 24b --note "<flags real vs false>"
```
`gates.py` writes `W/render/gates/part-<key>/` (`sheet.jpg`, `gates.json`, `cuts.txt`, `still.txt`) and prints GATES and MOTION blocks. `--key` sets `--expect` from the segment's window in `beats-input.json`. Exit 0 ok, 1 failure, 2 bad usage, 3 a gate FAILed under `--strict`. Run the parts in parallel if you like; it needs only ffmpeg.

| gate | tests | when it flags |
|---|---|---|
| G0 | the file decodes, is not blank, moves (at least 1 percent of frames change), its length equals the window (tolerance 0.15 s) | a wrong window, a dead scene |
| G2 | no empty frame: a flat-field run longer than 3 frames at frame 0, or 5 frames anywhere else | a blank opening or a long blank between acts |
| G3 | end hold at most 2.4 s, measured by a pixel test (how long the picture equals the final frame) | a scene that has finished long before its narration |
| G6 | holds, not creep: a run of 0.8 s or more in which the picture moves a little every frame | a slow drift or scale, or many small landings smoothed into one run |
| G1, G4 | the proof is readable; one hero per frame | by eye, on the contact sheets |
| G5 | no page chrome | `lint.mjs`, already run by the scene checks |

Log every flag in the scene's `gate-flags.md` (or `W/render/gate-flags.md`) as REAL or FALSE with the reason. Never silence a flag by deleting a check or loosening a tool.

**G6 staged reveals (the common false alarm; 22 of 22 G6 flags on a six-segment film were this).** Many small landings 4 to 8 frames apart smooth, on the 96 x 54 analysis frame, into one "moves a little every frame" run. The gate annotates each run as "looks staged" (bursts separated by true holds) or "looks like a steady drift". Look before you accept: five stills across each flagged run A to B,
```
key=<key>; A=3.60; B=4.40            # one flagged run, in seconds, as printed by gates.py
P=$W/render/$key/part-$key.mp4; mkdir -p $W/render/creep
for i in 0 1 2 3 4; do t=$(node -e "console.log(($A+($B-$A)*$i/4).toFixed(2))"); ffmpeg -v error -y -ss $t -i $P -frames:v 1 $W/render/creep/$key-$A-$i.png; done
node $S/tools/scene/make-sheet.mjs $W/render/creep/$key-$A.png "$W/render/creep/$key-$A-*.png" --cols 5
```
Look at the strip. **The rule for accepting a run as staged** (use exactly this; it is what the conductor of the first full run used by eye): a run is STAGED when it is (a) distinct elements landing one after another with a still frame between them, or (b) ONE object or group moving ONCE to a place the narration names and then HELD still before the run ends (a single slide, a single scale-up, a single fade-in that finishes and rests). It is REAL creep when the same object keeps sliding, scaling or fading with no landing and no rest (a steady drift, an endless gentle scale), when it moves more than once without holding between the moves, when it does not come to rest before the run ends, or when its move is not tied to anything the narration says. Accept a staged run by re-running `gates.py` with `--allow-creep A-B[,A2-B2]` (the accepted ranges are printed and written to `gates.json`; an unlisted creep still fails; keep using the flag, never a looser threshold). Fix a real one in the scene (hold the picture still between beats, `scene-guide.md` section 4), re-run its checks, re-render that segment only, gate it again.

**List every accepted run in `W/render/gate-flags.md`** (create it with the first one): one line per run, `<key> A-B  ACCEPTED staged (a|b): <what moves, where it lands, the narrated words>`; the runs the gate labelled "looks like a steady drift" that you accepted as case (b), and every call you are not sure of, get the word `UNCERTAIN` on their line. The final report states how many runs were accepted and lists the `UNCERTAIN` ones for the user to look at (a single slide labelled "steady drift" is the least certain kind of call).

**G3 end hold.** The pixel test already removed the old false alarm (slow staged reveals counted as a hold). A real hold at the end of a segment under the narration's silent tail (a hold of 2.3 to 5.7 s was seen and accepted by the user) is logged REAL but accepted; do not re-author scenes for it; list the segments and seconds in the final report. A long still hold in the middle of a segment is a finding for the author's scene (hang a change on the line that is spoken then).

**G2 empty frame.** A fade through bare paper of 4 or 5 frames between two acts is not flagged (it is listed as ignored). A flat run over the limit is REAL: the first visible element must be on screen at frame 0 as static markup, or fade up within 3 frames (the runtime sets a tween's first value at frame 0 and the first line starts at 0.6 s, so an element entering "at the line start" is blank during the lead silence); a blank of up to 3 frames at frame 0 passes. This is the same rule as layout-check's EMPTY warning at 0.1 s and `scene-guide.md` section 5, class 3. Fix the scene and re-render. One blank frame at a hard cut between segments is accepted.

**G0.** A length mismatch is REAL: check `film-render-config.json` against `beats-input.json` and re-render; never trim the file.

**Minimum text.** `min-text-scan.mjs` lists text whose effective size (transforms included) is under 28 px. REAL unless the element is `data-decor` (a deliberate tiny annotation: list it for the user to judge). A value within 0.5 px of 28 (27.9 from a scale transform) is logged FALSE with the number, or fixed by raising the base size if the author is cheap to ask.

## 24c Assemble, duration check, review

```
L begin --work $W --stage 24c --note "assemble and review"
node $S/tools/script/assemble-prep.mjs --work $W --parts-dir $W/render --film-config $W/render/film-render-config.json --name <name> [--link]
node $T/assemble.mjs --script $W/audio/script.json --work $W/assemble --name <name> --parts-dir $W/render --film-config $W/render/film-render-config.json [--dest $W/final/publish] [--keep-parts]
cp $W/assemble/<name>.mp4 $W/final/<name>.mp4
for k in <keys>; do cp $W/render/$k/part-$k.mp4 $W/final/$k.mp4; done      # silent segment parts, for reference
```
- `assemble-prep.mjs` builds `W/assemble/{manifest.json,timeline.json,narration.wav}` from `beats-input.json` and refuses (exit 1) a missing part or sidecar, script and beats keys that differ, windows that do not tile, a sidecar of another segment, or a missing `narration.wav`. It prints the `assemble.mjs` command (the one above).
- `assemble.mjs --parts-dir` runs the WRONG-VIDEO GUARD (each part's recorded scene equals its segment, its sha256 equals the file, its role is `final`; exit 5), the MODE-PIN check (exit 6), concatenates the parts by stream copy, muxes the narration ONCE (never per part), and verifies the finished audio against `narration.wav` (residual under 0.25; a good run reads about 0.015; exit 2 means a part plays the wrong slice). With `--dest D` it also copies the mp4 into `D/<videoIndex>-<slug>/`, the same folder `publish.mjs` uses.
- **Duration check:** `ffprobe -v error -show_entries format=duration -of csv=p=0 $W/final/<name>.mp4` against the same on `$W/audio/narration.wav`: they must agree within one frame (0.034 s). Also `ffprobe -v error -select_streams v -show_entries stream=width,height,r_frame_rate,nb_frames -of csv=p=0` must read 1920,1080,30/1 and the sum of the segments' frame counts in the config. Otherwise it is REAL: find the segment that is off, do not trim.

### The review: sheets from the finished video, then look

```
node $S/tools/scene/review-sheets.mjs --work $W [--video $W/final/<name>.mp4] [--fps 30]
```
`review-sheets.mjs` cuts the sheets FROM THE FINISHED MP4, into `W/final/review/`: one contact sheet per scene (`contact-<key>.png`: a still at every beat onset, that is every narration line start and the start of each word a beat of the scene is hung on, plus 0.15 s, and the segment's last frame; 3 columns; more than 12 tiles make `-1`, `-2` sheets), one seam sheet (`seam-sheet.png`, each row the last frame of segment N beside the first frame of N+1), a `.times.txt` beside every sheet (frame index, video seconds and what each tile is), and the full-size stills in `review/stills/`. The frames are chosen by FRAME INDEX by sequential decodes of at most 40 frames per pass (`select=eq(n,N)`, one expression per pass: a single expression of a few hundred frames made ffmpeg 9 fail with "Cannot allocate memory"), never by `ffmpeg -ss` seeks, which returned wrong frames at the joins of the concatenated film; the frame numbers are the cumulative-rounded windows of `audio/beats-input.json` at 30 fps, as the render cut them. `--video` defaults to `W/final/<RUN name>.mp4`, else the only non-part mp4 in `W/final/`; `--all-words` takes every timed word as an onset. No timecode is drawn (this setup's ffmpeg may have no `drawtext`); the `.times.txt` names them. It exits 1 when the video is shorter than the windows or runs at another frame rate: that is a finding about the assembly, not about the sheets.

Then LOOK at every `contact-<key>*.png` and `seam-sheet*.png` with an image-reading tool, at reading size, next to the narration line each tile belongs to (`audio/line-word-table.md`). If you cannot see images, STOP: the review is never skipped (`harness-notes.md`). A gate PASS is not the verdict. Write `W/final/review/REVIEW.md` with:
- **per seam**: is the look continuous (palette, type scale, accent meaning, layout density, background) or does it drift; what a viewer sees at the cut (a blank frame, a hard cut, a mismatch); which differences are real inconsistencies. The scenes were authored independently, so this is where drift shows.
- **per scene**: any tile where a viewer would object (overlap, an empty frame, text under 28 px, a label painted under a panel, the picture not showing what the line says, an accent used for two meanings), with its video time.
- **the verdict** per scene: fine, or a fix list.
A real fault: fix it in the scene (a live revision with its reason), re-run `run-checks.mjs <key> --work $W`, re-render that segment (`--keys`), gate it again, re-assemble, re-make the sheets, look again. Do not edit another author's scene silently: say which scene you touched. Finish with `L end --work $W --stage 24c --note "<duration check, findings>"`.
