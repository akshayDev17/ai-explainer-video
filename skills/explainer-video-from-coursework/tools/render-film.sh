#!/bin/bash
# html host adapter (D34/D35/D39): render every segment of a film IN PARALLEL on separate ports (D22), with the mode and options pinned in the film's render config (tools/film-config.mjs).
# Nothing film-specific is typed in: segment keys, windows and frame counts come from the config.
#   render-film.sh --work <workDir> --config <film-render-config.json> --out <outDir> [--renders-log <jsonl>] [--role final] [--port0 9451] [--keys k1,k2]
#   Each segment renders to <outDir>/<key>/part-<key>.mp4 (with its part-<key>.render.json sidecar) on port <port0>+index; a log per segment is <outDir>/render-<key>.log.
#   Exit 0 only when every segment's render exited 0. Then: assemble.mjs --parts-dir <outDir> --film-config <config> checks the parts and joins them.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK=""; CONFIG=""; OUT=""; ROLE=final; PORT0=9451; RLOG=""; ONLY=""
while [ $# -gt 0 ]; do case "$1" in
  --work) WORK="$2"; shift 2;; --config) CONFIG="$2"; shift 2;; --out) OUT="$2"; shift 2;;
  --role) ROLE="$2"; shift 2;; --port0) PORT0="$2"; shift 2;; --renders-log) RLOG="$2"; shift 2;; --keys) ONLY="$2"; shift 2;;
  *) echo "unknown option $1" >&2; exit 2;; esac; done
[ -n "$WORK" ] && [ -n "$CONFIG" ] && [ -n "$OUT" ] || { echo "usage: render-film.sh --work <workDir> --config <config.json> --out <outDir> [--renders-log <jsonl>] [--role r] [--port0 N] [--keys a,b]" >&2; exit 2; }
CONFIG="$(cd "$(dirname "$CONFIG")" && pwd)/$(basename "$CONFIG")"
mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
now() { perl -MTime::HiRes=time -e 'printf "%.3f", time'; }
KEYS_LIST=$(node -e "console.log(Object.keys(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).segments).join(' '))" "$CONFIG")
[ -n "$ONLY" ] && KEYS_LIST="${ONLY//,/ }"
S=$(now); i=0; pids=(); keys=()
for key in $KEYS_LIST; do
  # a segment's port is its index in the config, so a partial run (--keys) keeps the ports the full run would use
  idx=$(node -e "console.log(Object.keys(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).segments).indexOf(process.argv[2]))" "$CONFIG" "$key")
  [ "$idx" -ge 0 ] || { echo "segment $key is not in $CONFIG" >&2; exit 2; }
  read t0 t1 n < <(node -e "const s=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).segments[process.argv[2]];console.log(s.t0,s.t1,s.frames)" "$CONFIG" "$key")
  mkdir -p "$OUT/$key"
  node "$HERE/render.mjs" --scene "src/scene-html.html?scene=$key" --scene-key "$key" --work "$WORK" --range "$t0,$t1" --frames "$n" --name "part-$key" \
    --outdir "$OUT/$key" --frames-dir "$OUT/.frames-$key" --narration none --film-config "$CONFIG" \
    --port $((PORT0+idx)) ${RLOG:+--renders-log "$RLOG"} --role "$ROLE" --note "$ROLE, parallel on ports $PORT0.." > "$OUT/render-$key.log" 2>&1 &
  pids+=($!); keys+=("$key"); i=$((i+1))
done
fail=0
for j in "${!pids[@]}"; do
  wait "${pids[$j]}" || { echo "segment ${keys[$j]} FAILED (see $OUT/render-${keys[$j]}.log)" >&2; fail=1; }
done
E=$(now)
echo "parallel wall: $(perl -e "printf '%.1f', $E-$S") s"
exit $fail
