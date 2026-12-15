#!/bin/bash
# PROTOTYPE - throwaway. Wrap one command in tools/stamp.mjs begin/end (stage 7). usage: bench.sh <ledgerDir> <videoId> <note> <cmd...>
L=$1; V=$2; N=$3; shift 3
ST="$(cd "$(dirname "$0")/../.." && pwd)/skills/explainer-video-from-coursework/tools/stamp.mjs"
node "$ST" begin --out "$L" --video "$V" --stage 7 >/dev/null
"$@"; rc=$?
node "$ST" end --out "$L" --video "$V" --stage 7 --note "$N" >/dev/null
exit $rc
