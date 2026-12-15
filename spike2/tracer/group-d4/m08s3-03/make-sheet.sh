#!/bin/bash
# PROTOTYPE - throwaway. Contact sheet (no drawtext): make-sheet.sh <dir with a??.png> <cols> <thumb width> <out.png> [glob]
D="$1"; COLS="$2"; TW="$3"; OUT="$4"; G="${5:-*.png}"
N=$(ls $D/$G | wc -l | tr -d ' '); ROWS=$(( (N + COLS - 1) / COLS ))
ffmpeg -y -loglevel error -pattern_type glob -i "$D/$G" -vf "scale=$TW:-1,tile=${COLS}x${ROWS}:padding=6:color=0x808080" -frames:v 1 "$OUT" && echo "$OUT $N frames"
