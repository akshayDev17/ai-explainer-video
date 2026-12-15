#!/bin/sh
# PROTOTYPE - throwaway (spike/tracer-1). Build the trace table from the narration, evaluate it against the hand-written one, run the seeded faults.
# Run from anywhere. W = the spike's work folder (held-out script text is only READ).
set -e
R=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer
W=$R/work; T=$R/wt/spike2/tracer; O=$W/script/trace-build
mkdir -p $O
time python3 $T/trace_build.py --script $W/script/script.json --source $W/scratch/notes/08-classic-architectures.md --lines 237-372 \
  --numbers-log $W/numbers.log --numbers-json $W/numbers.json --added $W/added-claims.md --out $O || true   # exit 1 only if a number is UNTRACED
python3 $T/eval_trace_build.py $W/script $O/trace-build.json $O/eval.json | tee $O/eval-summary.txt
rm -rf $O/faults; python3 $T/trace_build_faults.py $W $O/faults $T > $O/faults-output.md
echo "faults written to $O/faults-output.md"
