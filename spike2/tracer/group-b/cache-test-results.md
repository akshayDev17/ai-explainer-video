# Audio cache seeded faults (decision D10 / spike matrix), PROTOTYPE - throwaway

Tool: `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/wt/skills/explainer-video-from-coursework/tools/build-audio.mjs`. Logic read in the source: a segment is "cached" iff `<key>.wav` and `<key>.src` exist and `<key>.src` equals the segment text byte for byte. Voice, TTS model and the segment `style` are NOT part of the key.

Run 1 (accepted audio, `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio/`, log `build-run1.log`): 3 segments, 1 batch job, voice Aoede, model gemini-3.8-flash-lite-tts. Durations (ffprobe, identical to the tool's): 39.34 s, 34.67 s, 34.42 s. Windows 0-40.09, 40.09-75.51, 75.51-112.13 (tile, last end = track total 112.13).

## Test A: change one word in one segment (copy `work/audio-faulttest-A/`, log `run-wordchange.log`)
Segment m08s3-02: "three by three" -> "five by five" (first occurrence). Result: m08s3-01 and m08s3-03 "reused (text unchanged)"; m08s3-02 re-synthesised in 1 new batch job (35.43 s, was 34.67 s); md5 of 01 and 03 unchanged, md5 of 02 changed (2ee5c30f... -> dfe402de...); `.src` holds the new text; the timeline shifted: window 02 36.18 s, segment 03 start 76.87 s (was 76.11). PASS: a text change is caught, only the changed segment is paid for.

## Test B: change only the voice flag (copy `work/audio-faulttest-B/`, log `run-voice-Kore.log`)
Original script, `--voice Kore`. Result: all 3 segments "reused (text unchanged)", 0 batch jobs, 0 API synthesis calls; md5 of all three wavs identical before and after (`md5-before.txt`, `md5-after.txt`). The output still prints `voice=Kore` and `timeline.json` records `"voice": "Kore"`, but the audio is Aoede. FAIL (gap confirmed): a voice change is silently ignored and the timeline is mislabelled, so a later reader trusts a wrong voice. The only escape is `--force`, which re-synthesises everything. Same gap for `--model` and the per-segment `style`. Suggested fix (not applied, skills/ not edited): store voice, model and style in the `.src` record and compare them.
