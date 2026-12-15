#!/bin/sh
# PROTOTYPE - throwaway. Rebuild + check the script stage from narration.tpl.txt. Run from videos/spike2-tracer/work/script.
set -e
T=../../wt/spike2/tracer; SRC=../scratch/notes/08-classic-architectures.md
python3 -I $T/recompute_numbers.py .
python3 $T/script_tools.py build narration.tpl.txt .
python3 $T/script_tools.py trace narration.tpl.txt $SRC numbers.json .
python3 $T/script_tools.py split narration.txt segments 130
python3 $T/script_tools.py splitcheck narration.txt segments
python3 $T/coverage_audit.py $SRC sentences.json number-audit.tsv
python3 $T/make_ledgers.py . ..
