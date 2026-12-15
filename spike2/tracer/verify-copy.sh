#!/usr/bin/env bash
# PROTOTYPE - throwaway. D15 proof: every file of the absorbed copy that differs from the installed original carries "CHANGED FOR EXPLAINERS:".
# Reads the original only for this comparison (the copy itself never refers to it).
set -u
ORIG="${ORIG:-$HOME/.agents/skills/motionmaxxing}"
COPY="$(cd "$(dirname "$0")" && pwd)/motionmaxed"
bad=0; same=0; changed=0; newf=0
cd "$COPY"
while IFS= read -r f; do
  f="${f#./}"
  if [ ! -f "$ORIG/$f" ]; then newf=$((newf+1)); printf 'NEW      %s %s\n' "$f" "$(grep -qs 'CHANGED FOR EXPLAINERS:' "$f" && echo '(marked)' || echo '(no mark: new file, no original)')"; continue; fi
  if cmp -s "$f" "$ORIG/$f"; then same=$((same+1)); continue; fi
  if grep -q 'CHANGED FOR EXPLAINERS:' "$f"; then changed=$((changed+1)); printf 'CHANGED  %s (marked)\n' "$f"; else bad=$((bad+1)); printf 'CHANGED  %s  ** NO MARK **\n' "$f"; fi
done < <(find . -type f | grep -v '\.DS_Store' | sort)
echo "verbatim: $same   changed and marked: $changed   changed WITHOUT mark: $bad   new files: $newf"
[ -f "$COPY/LICENSE" ] && cmp -s "$COPY/LICENSE" "$ORIG/LICENSE" && echo "LICENSE: identical to the original" || echo "LICENSE: DIFFERS OR MISSING"
[ -f "$COPY/NOTICE" ] && grep -q 'Tejas Makwana' "$COPY/NOTICE" && echo "NOTICE: present, names Tejas Makwana" || echo "NOTICE: MISSING"
[ "$bad" -eq 0 ] && echo "RESULT: PASS" || { echo "RESULT: FAIL"; exit 1; }
