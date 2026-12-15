#!/usr/bin/env bash
# PROTOTYPE - throwaway. Seeded faults for absorb-proof.sh and verify-copy.sh: each must FAIL on a damaged scratch copy and PASS on the real copy.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
TMP="${TMPDIR:-/tmp}/absorb-test.$$"; mkdir -p "$TMP"
echo "== real copy"; "$HERE/absorb-proof.sh" | tail -1; "$HERE/verify-copy.sh" | tail -1
for ref in 'bash "$SKILL/scripts/providers.sh"' 'ELEVENLABS_API_KEY' '~/.claude/skills/motionmaxxing/runtime' 'node brand.mjs https://x.test' 'imagegen plate'; do
  rm -rf "$TMP/c"; mkdir -p "$TMP/c"; cp -R "$HERE/motionmaxed" "$TMP/c/motionmaxed"
  echo "<!-- $ref -->" >> "$TMP/c/motionmaxed/templates/scene.html"
  printf '== seeded reference: %s\n   ' "$ref"; "$HERE/absorb-proof.sh" "$TMP/c/motionmaxed" | tail -1
done
rm -rf "$TMP/c"; mkdir -p "$TMP/c"; cp -R "$HERE/motionmaxed" "$TMP/c/motionmaxed"; echo "// edit with no mark" >> "$TMP/c/motionmaxed/runtime/motion.js"
printf '== seeded unmarked change to runtime/motion.js\n   '; ( cp "$HERE/verify-copy.sh" "$TMP/c/"; "$TMP/c/verify-copy.sh" | tail -2 )
rm -rf "$TMP"
