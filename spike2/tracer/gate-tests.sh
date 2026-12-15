#!/usr/bin/env bash
# PROTOTYPE - throwaway. Evidence for the retuned gates: lint on fixtures (retuned vs original), look.py on synthetic videos (retuned vs original).
# Writes everything under $OUT (default: ../../work/d1/gates). Needs ffmpeg and Chrome. The original is read only to show what it said.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="${OUT:-$HERE/../../../work/d1/gates}"; mkdir -p "$OUT"
ORIGLINT="$HOME/.agents/skills/motionmaxxing/scripts/lint.mjs"; ORIGLOOK="${ORIGLOOK:-/private/tmp/claude-501/-Users-aprabhak-Documents-my-github-My-Courseworks-CNN-Computer-Vision/b289625b-4c90-44f8-930e-7a375ffe1ba3/scratchpad/look_nodrawtext.py}"
echo "### lint (G5), retuned vs original, 6 samples each"
for f in lint-clean lint-grid-pass lint-grid-noattr lint-stray-corner lint-stray-in-grid lint-stray-in-ui; do
  node "$HERE/motionmaxed/scripts/lint.mjs" "$HERE/fixtures/$f/index.html" --duration 6 --samples 6 > "$OUT/lint-$f.txt" 2>&1; rc=$?
  node "$ORIGLINT" "$HERE/fixtures/$f/index.html" --duration 6 --samples 6 > "$OUT/lint-orig-$f.txt" 2>&1; rco=$?
  printf '%-20s retuned exit=%s %-34s original exit=%s %s\n' "$f" "$rc" "$(grep 'GATE G5' "$OUT/lint-$f.txt" | cut -c1-34)" "$rco" "$(grep 'GATE G5' "$OUT/lint-orig-$f.txt" | cut -c1-34)"
done
echo "### look.py gates on synthetic videos (made from fixture screenshots with ffmpeg; see gates/README in the report)"
for v in hold hold-ease creep drift; do
  [ -f "$OUT/$v.mp4" ] || continue
  exp=6; [ $v = hold-ease ] && exp=5.5
  python3 "$HERE/motionmaxed/scripts/look.py" "$OUT/$v.mp4" --out "$OUT/look-$v" --expect $exp > "$OUT/look-$v.txt" 2>&1; rc=$?
  echo "-- $v (retuned, exit $rc)"; sed -n '/^GATES/,/^  G1/p' "$OUT/look-$v.txt" | grep -E "^  G[0-9]" | grep -v "G1 proof" | cut -c1-190
done
for v in creep drift; do
  [ -f "$OUT/$v.mp4" ] || continue
  python3 "$ORIGLOOK" "$OUT/$v.mp4" --out "$OUT/orig-$v" --expect 6 > "$OUT/orig-$v.txt" 2>&1
  echo "-- $v (ORIGINAL look.py, no-drawtext copy): gates $(grep -E '^  G[0-9]' "$OUT/orig-$v.txt" | grep -v 'G1 proof' | sed -E 's/^  (G[0-9]) .* (PASS|FAIL) .*/\1=\2/' | tr '\n' ' ')| $(grep '^static-ish' "$OUT/orig-$v.txt" | cut -c1-90)"
done
