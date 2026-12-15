#!/usr/bin/env bash
# PROTOTYPE - throwaway. D3 / D15 / D16 independence proof: the absorbed copy must not mention the installed skill, its provider script,
# ElevenLabs, brand capture, generated image plates, the phone UI kit or the scripts that were left out.
set -u
DIR="${1:-$(cd "$(dirname "$0")" && pwd)/motionmaxed}"
PAT='\$SKILL|\$\{SKILL|~/\.claude/skills|\.claude/skills|\.agents/skills|providers\.sh|elevenlabs|11labs|brand capture|brand\.mjs|fetch_logo|imagegen|image plate|generated plate|image-plate|native-ui|NativeUI|voice\.py|mix\.py|sync\.mjs|blind_review|precedent\.py|SKILL\.md|brand\.md'
echo "pattern: $PAT"
echo "dir: $DIR"
HITS=$(grep -rniE "$PAT" -I "$DIR" --exclude-dir=vendor 2>/dev/null )
if [ -n "$HITS" ]; then echo "$HITS" | cut -c1-200; echo "RESULT: FAIL ($(echo "$HITS" | wc -l | tr -d ' ') lines)"; exit 1; fi
# vendored third-party code is checked too, with the same pattern, but listed separately
VH=$(grep -rliE "$PAT" -I "$DIR" 2>/dev/null | grep vendor)
if [ -n "$VH" ]; then echo "vendor files with a hit:"; echo "$VH"; echo "RESULT: FAIL (vendor)"; exit 1; fi
echo "files scanned: $(find "$DIR" -type f | wc -l | tr -d ' ')   (text files grep -I; binaries skipped)"
echo "RESULT: PASS (no reference)"
