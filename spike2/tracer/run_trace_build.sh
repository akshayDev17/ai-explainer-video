#!/bin/sh
# PROTOTYPE - throwaway (spike/tracer-1). Build the trace table from the narration, evaluate it against the hand-written one, run the seeded faults.
# Run from anywhere. W = the spike's work folder (held-out script text is only READ).
# D53 (small numbers): the same run, plus the before/after evaluation of the small-number check, its seeded faults and a mutation test.
set -e
R=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer
W=$R/work; T=$R/wt/spike2/tracer; O=$W/script/trace-build
mkdir -p $O
time python3 $T/trace_build.py --script $W/script/script.json --source $W/scratch/notes/08-classic-architectures.md --lines 237-372 \
  --numbers-log $W/numbers.log --numbers-json $W/numbers.json --added $W/added-claims.md --out $O --list-ignored || true   # exit 1 only if a number is UNTRACED
python3 $T/eval_trace_build.py $W/script $O/trace-build.json $O/eval.json | tee $O/eval-summary.txt
rm -rf $O/faults; python3 $T/trace_build_faults.py $W $O/faults $T > $O/faults-output.md
echo "faults written to $O/faults-output.md"
# D53: the check as it was before D53 (--small-max -1) for the before/after comparison; results in RESULTS-small-numbers.md
python3 $T/trace_build.py --script $W/script/script.json --source $W/scratch/notes/08-classic-architectures.md --lines 237-372 \
  --numbers-log $W/numbers.log --numbers-json $W/numbers.json --added $W/added-claims.md --out $O/before-d53 --small-max -1 || true
python3 $T/eval_trace_build.py $W/script $O/before-d53/trace-build.json $O/before-d53/eval.json > /dev/null
python3 $T/eval_small_numbers.py $O/before-d53/trace-build.json $O/trace-build.json $O/before-d53/eval.json > $O/small-numbers-eval.md
rm -rf $O/faults-small; python3 $T/trace_build_faults_small.py $W $O/faults-small $T > $O/faults-small-output.md
for s in 1 2; do python3 $T/small_mutation_test.py $W $O/mutation$s $T $s | tee $O/mutation$s.txt; done
