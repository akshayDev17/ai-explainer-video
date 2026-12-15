#!/bin/sh
# PROTOTYPE - throwaway. Re-runs the seeded faults. Run from videos/spike2-tracer/work/script; writes ../seeded-fault-results.md
T=$(cd ../../wt/spike2/tracer && pwd); S=$T/script_tools.py; SRC=$(cd ../scratch/notes && pwd)/08-classic-architectures.md; NJ=$(pwd)/numbers.json
rm -rf seeded-faults; mkdir -p seeded-faults; cd seeded-faults
{
echo "# Seeded faults (spike-coverage rows D32/D33 trace check and D18 split check). One known defect each; the check must fail on it and pass on the unmodified file."
echo; echo "## Trace check, fault 1: an untraceable claim (a sentence with no trace tag and no ADDED tag) appended to paragraph 12"
python3 - <<'E'
t=open('../narration.tpl.txt').read(); pars=t.split('\n\n')
pars[11]+=" VGG was also the first network ever to be trained on more than a billion images."
open('fault1.tpl.txt','w').write('\n\n'.join(pars))
E
python3 $S build fault1.tpl.txt f1 | head -1; python3 $S trace fault1.tpl.txt $SRC $NJ f1; echo "exit=$?"
echo; echo "## Trace check, fault 2: a number not in the cited source lines or the number log (tag present, wrong number): VGG-16/19 parameters stated as 150 million (T19 says 138)"
python3 - <<'E'
t=open('../narration.tpl.txt').read(); a="[[138]] million and [[144]] million parameters. {T19}"; assert a in t
open('fault2.tpl.txt','w').write(t.replace(a,"[[150]] million and [[144]] million parameters. {T19}"))
E
python3 $S build fault2.tpl.txt f2 | head -1; python3 $S trace fault2.tpl.txt $SRC $NJ f2; echo "exit=$?"
echo; echo "## Trace check, fault 3: a trace row whose quote is not in its cited source lines (T26 lines shifted to 299-300)"
mkdir -p f3 && cp $T/script_tools.py $T/numwords.py f3/ && sed 's/("T26", 269, 270,/("T26", 299, 300,/' $T/trace_rows.py > f3/trace_rows.py && cp ../narration.tpl.txt ../sentences.json f3/
(cd f3 && python3 script_tools.py trace narration.tpl.txt $SRC $NJ . ; echo "exit=$?")
echo; echo "## Trace check control: the unmodified template passes"
python3 $S trace ../narration.tpl.txt $SRC $NJ ctrl_dir 2>/dev/null || { mkdir -p ctrl_dir && cp ../sentences.json ctrl_dir/ && python3 $S trace ../narration.tpl.txt $SRC $NJ ctrl_dir; }; echo "exit=$?"
echo; echo "## Split-equality check, fault: the 7th word of segment 14 deleted from the segments, narration unchanged"
cp -R ../segments segf && python3 - <<'E'
p='segf/seg-14.txt'; parts=open(p).read().split(' '); removed=parts.pop(6); open(p,'w').write(' '.join(parts)); print('removed word:',removed)
E
python3 $S splitcheck ../narration.txt segf; echo "exit=$?"
echo; echo "## Split-equality check control: the real segments pass"
python3 $S splitcheck ../narration.txt ../segments; echo "exit=$?"
echo
echo "## Limits of these checks (stated, not hidden)"
echo "- The trace check proves: every sentence carries a trace or ADDED tag; every tag exists; every quote is literally in its cited source lines; every number spoken through a placeholder is in the cited lines or in the recomputed number log. It does NOT prove a wrongly tagged sentence without numbers is faithful, and number words typed by hand (ordinals, 'two parts') bypass it. That residue is covered only by the human read recorded in decisions-local.md and by the ADDED list; an open issue for the skill."
echo "- The split check proves word-for-word equality of the concatenated segments with the narration (difflib on word lists, split-diff.txt); it does not judge the break points."
} > ../../seeded-fault-results.md 2>&1
cat ../../seeded-fault-results.md
