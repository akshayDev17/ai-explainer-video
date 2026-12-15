#!/usr/bin/env bash
# PROTOTYPE - throwaway. Runs every pre-render check and the lint on every fixture and compares with the expectation (pass / FAIL).
# A seeded fault is only counted as caught when the named check exits non-zero; a clean fixture is only counted when all checks exit 0.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; FX="$HERE/../fixtures"; OUT="${OUT:-$HERE/../../../../work/d1/checks}"; mkdir -p "$OUT"
# name | beat | layout | text | lint   (p = must pass, F = must fail, - = not run)
read -r -d '' TABLE <<'T'
scene-clean|p|p|p|p
beat-bare-second|F|-|-|-
beat-line-9|F|-|-|-
beat-out-of-order|F|-|-|-
beat-uncovered|F|-|-|-
beat-hardcoded-time|F|-|-|-
beat-unused|F|-|-|-
beat-word-ok|p|-|-|-
beat-word-out-of-range|F|-|-|-
beat-word-negative|F|-|-|-
beat-word-untimed|F|-|-|-
beat-word-out-of-order|F|-|-|-
layout-overlap|p|F|p|-
layout-offframe|p|F|p|-
layout-small|p|F|p|-
layout-clipped|p|F|p|-
layout-occluded|p|F|p|-
layout-occluded-fixed|p|p|p|-
text-wrong-number|p|p|F|-
text-wrong-stride|p|p|F|-
text-unlisted-number|p|p|F|-
text-allow-ok|p|p|p|-
text-allow-bad-source|p|p|F|-
text-allow-no-source|p|p|F|-
text-derived-ok|p|p|p|-
text-derived-wrong-digit|p|p|F|-
text-formula-unlisted|p|p|F|-
text-formula-listed|p|p|p|-
text-seg2-clean|p|p|p|-
text-seg2-wrong|p|p|F|-
T
pass=0; bad=0
printf '%-26s %-7s %-7s %-7s %-7s\n' fixture beat layout text lint
while IFS='|' read -r name eb el et ei; do
  d="$FX/$name/index.html"; line=""
  for c in beat layout text lint; do
    case $c in beat) e=$eb; cmd="node $HERE/beat-check.mjs";; layout) e=$el; cmd="node $HERE/layout-check.mjs";; text) e=$et; cmd="node $HERE/text-check.mjs";; lint) e=$ei; cmd="node $HERE/../motionmaxed/scripts/lint.mjs";; esac
    if [ "$e" = "-" ]; then line="$line$(printf '%-8s' '.')"; continue; fi
    extra=""; [ $c = lint ] && extra="--duration 40 --samples 8"
    $cmd "$d" $extra > "$OUT/$name.$c.txt" 2>&1; rc=$?
    got=p; [ $rc -ne 0 ] && got=F
    if [ "$got" = "$e" ]; then mark="ok($got)"; pass=$((pass+1)); else mark="WRONG($got)"; bad=$((bad+1)); fi
    line="$line$(printf '%-8s' "$mark")"
  done
  printf '%-26s %s\n' "$name" "$line"
done <<< "$TABLE"
echo "expectations met: $pass   not met: $bad"
[ $bad -eq 0 ]
