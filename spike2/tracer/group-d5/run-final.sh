#!/bin/bash
# PROTOTYPE - throwaway (stage 9c). The final renders: GPU (pinned), PNG, no frame skipping, the three segments IN PARALLEL on three separate ports,
# each into its own named folder. Options come from render/film-render-config.json (render.mjs --film-config).
R=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer
cd $R/wt; T=skills/explainer-video-from-coursework/tools
OUTROOT=${1:-$R/render}; ROLE=${2:-final}; PORT0=${3:-9451}
now() { perl -MTime::HiRes=time -e 'printf "%.3f", time'; }
S=$(now); i=0; pids=""
for key in ${KEYS:-m08s3-01 m08s3-02 m08s3-03}; do
  read t0 t1 n < <(node -e "const s=require('$R/render/film-render-config.json').segments['$key'];console.log(s.t0,s.t1,s.frames)")
  node $T/render.mjs --scene "src/scene-html.html?scene=$key" --scene-key $key --work $R/work --range $t0,$t1 --frames $n --name part-$key \
    --outdir $OUTROOT/$key --frames-dir $OUTROOT/.frames-$key --narration none --film-config $R/render/film-render-config.json \
    --port $((PORT0+i)) --renders-log $R/ledger/renders.jsonl --role $ROLE --note "9c $ROLE, parallel on ports $PORT0..$((PORT0+2))" > $OUTROOT/render-$key.log 2>&1 &
  pids="$pids $!"; i=$((i+1))
done
wait $pids; E=$(now)
echo "parallel wall: $(perl -e "printf '%.1f', $E-$S") s"
