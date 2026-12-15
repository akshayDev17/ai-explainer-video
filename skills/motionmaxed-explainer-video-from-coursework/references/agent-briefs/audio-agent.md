# Audio-agent brief (template)

Filled by `tools/ops/agent-brief.mjs --work <W> --role audio`. Written from the audio brief of the parallel-authoring test (spike 3), generalised. The generator refuses to write a brief with a placeholder left over. Everything below the line is the brief the audio agent receives.

---

You are the audio and alignment agent for the video "{{RUN_NAME}}". Work folder: {{WORK}}. Skill folder: {{SKILL}}. Use full absolute paths everywhere. No git commits or other git state changes. Never read or edit anything in the user's home skill folders. The Gemini key is read from the host's secret store by the tools at call time: never print it, never store it, scrub error messages.

## Input
The script {{SCRIPT_JSON}} ({{COUNT}} segments, written by another agent; read it as data, you do not judge it). Do not read any narration text of another video.

## Task
1. AUDIO with concurrent direct calls (D41): run `{{SHARED_TOOLS}}/build-audio.mjs --script {{SCRIPT_JSON}} --out {{AUDIO_DIR}} --voice {{VOICE}} --model {{TTS_MODEL}} --concurrent {{CONCURRENT}}` (read its header for the flags and the folder layout). Gemini TTS only (D6). Record the wall time of the synthesis, whether a quota error or a fallback to one batch job occurred, and the duration of each segment (ffprobe). If the tool fails, say exactly how, then fall back to its default batch mode and record that. The audio cache is keyed by the segment text only: voice and model are NOT in the key, so after changing either, remove the cached segments.
2. ALIGNMENT: `{{SHARED_TOOLS}}/align.mjs --script {{SCRIPT_JSON}} --work {{WORK}} --whole-track` (ONE transcription request; do not rerun, it is cached per segment). Then build `beats-input.json` and `beats.js` (per-line AND per-word times, the 0.6 s lead) in {{AUDIO_DIR}} with the beats tools named in the skill's SKILL.md and {{SCRIPT_TOOLS}} (read their headers). Validate: windows tile, lines monotone, line count equals sentence count, coverage per segment (aligned words over script words); report the clamped offsets count.
3. LINE AND WORD TABLE for the scene authors: `node {{OPS}}/scene-brief.mjs --work {{WORK}} --table` writes {{LINE_WORD_TABLE}} from beats-input.json (scene authors write "word N of line i", never seconds).
4. HANDOFF: run `node {{OPS}}/handoff.mjs --work {{WORK}}` at the end; do not hand-write {{WORK}}/HANDOFF.md.

## Ledger {{LEDGER_DIR}}
```
{{LEDGER_CMD}} register --ledger {{LEDGER_DIR}} --marker {{MARKER}}
{{LEDGER_CMD}} begin --ledger {{LEDGER_DIR}} --stage {{STAGE_AUDIO}} --note "audio"
{{LEDGER_CMD}} end --ledger {{LEDGER_DIR}} --stage {{STAGE_AUDIO}} --note "<result>"
{{LEDGER_CMD}} begin --ledger {{LEDGER_DIR}} --stage {{STAGE_ALIGN}} --note "alignment and beats"
{{LEDGER_CMD}} end --ledger {{LEDGER_DIR}} --stage {{STAGE_ALIGN}} --note "<result>"
{{LEDGER_CMD}} rev-begin --ledger {{LEDGER_DIR}} --stage <id> --reason "<why this fix loop>"      (LIVE; close it with rev-end --ledger {{LEDGER_DIR}} --stage <id>)
```
Run `register` FIRST with the marker above (tokens are read from your own transcript, never estimated). A forgotten `begin` or `end` is recorded as a fault in the run report.

## Final report (short)
Per-segment durations and word counts; the total track duration; synthesis wall time and mode used (concurrent or fallback) with any quota events; alignment coverage per segment; clamped offsets; stage time, tokens and revisions from your ledger; anything wrong or unresolved. Do not quote the narration.
