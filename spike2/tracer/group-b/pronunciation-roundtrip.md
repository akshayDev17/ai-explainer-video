# Pronunciation round-trip, 3-segment slice (PROTOTYPE - throwaway)

Method: the single whole-track transcription request of stage 4b (gemini-3.5-transcribe, one request, 285 words returned for 285 script words) IS the round-trip: no second request was spent. Script words and transcript words were aligned by longest common subsequence after lower-casing, stripping punctuation and mapping number words to digits (align.mjs `normWord`). Listening was not possible, so a mismatch is evidence of a possible mispronunciation OR a transcriber error; the transcript alone cannot tell which.

Raw data: `/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/work/audio/narration/m08s3-0N.words.json` (word, start, end, script index `si`; -1 = unmatched). Offsets there are after align.mjs's clamp (see alignment notes).

## Every spoken-term mismatch (4 of 286 script words)
| segment | script said | transcript heard | time in wav | class | verdict |
|---|---|---|---|---|---|
| m08s3-01 | "eleven by eleven pixels" | "11 by 1 pixels" (words 15-17) | 8.6-9.5 s | possible TTS fault or ASR truncation | UNRESOLVED, needs a listen: the second "eleven" got only 0.2 s (8.6 to 9.2 for the first, 9.3 to 9.5 for the second) |
| m08s3-01 | "here is the question" | "here's the question" | 29.6-30.0 s | contraction | harmless, but the narrator (or the transcriber) contracted; text-faithfulness only |
| m08s3-02 | "the output keeps the same size" | "the output meets the same size" | 25.31-25.61 s | possible mispronunciation or ASR error | UNRESOLVED; "keeps" was transcribed correctly twice in m08s3-03 (16.89 s, 33.29 s) which favours an ASR error here, not proof |
| m08s3-03 | "colour image" | "color image" | 7.34-7.69 s | spelling | transcriber writes US spelling; not a pronunciation fault (script uses British "colour") |

## Risk terms from the handoff (D-A15)
Present in the slice and heard correctly (aligned to their script word): "ZFNet", "VGG" (said as the letters, transcribed "VGG."), "AlexNet's", "ReLU", the single letter "m" (transcribed "M."), the single letter "C" twice. NOT in the slice, so not tested here: "VGG-sixteen", "w", "b", "x", "e i", "c i", "rho", "C prime", "NVIDIA".

## Alignment coverage (script words aligned to a transcript word)
| segment | words | aligned | coverage | lines | lines aligned |
|---|---|---|---|---|---|
| m08s3-01 | 99 | 96 | 97.0% | 6 | 6 |
| m08s3-02 | 99 | 98 | 99.0% | 6 | 6 |
| m08s3-03 | 88 | 87 | 98.9% | 4 | 4 |
Unaligned script words: m08s3-01 "eleven" (second), "here", "is"; m08s3-02 "keeps"; m08s3-03 "colour". Transcript words the tool left unmatched: "1", "here's", "meets", "color".
