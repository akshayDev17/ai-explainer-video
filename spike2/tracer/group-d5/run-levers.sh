#!/bin/bash
# PROTOTYPE - throwaway (stage 9c). SIDE TESTS of the speed levers, outside final/. Nothing here is used in the final video.
R=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer
cd $R/wt; T=skills/explainer-video-from-coursework/tools; L=$R/render/levers
now() { perl -MTime::HiRes=time -e 'printf "%.3f", time'; }
one() { # key subdir port role note extra flags...
  key=$1; sub=$2; port=$3; role=$4; note=$5; shift 5
  read t0 t1 n < <(node -e "const s=require('$R/render/film-render-config.json').segments['$key'];console.log(s.t0,s.t1,s.frames)")
  node $T/render.mjs --scene "src/scene-html.html?scene=$key" --scene-key $key --work $R/work --range $t0,$t1 --frames $n --name part-$key \
    --outdir $L/$sub/$key --frames-dir $L/.frames-$sub-$key --narration none --film-config $R/render/film-render-config.json --port $port \
    --renders-log $R/ledger/renders.jsonl --role $role --note "$note" "$@" > $L/$sub-$key.log 2>&1
}
mkdir -p $L
S=$(now); for p in "m08s3-01 9461" "m08s3-02 9462" "m08s3-03 9463"; do set -- $p; one $1 serial $2 serial-control "9c serial control: one segment at a time, GPU PNG, no skipping"; done; E=$(now)
echo "serial sum wall (3 segments one after another): $(perl -e "printf '%.1f', $E-$S") s"
S=$(now); one m08s3-02 jpeg 9464 lever-test "9c lever: JPEG q92 transport, serial, GPU, no skipping" --format jpeg --quality 92; E=$(now); echo "jpeg seg2 wall: $(perl -e "printf '%.1f', $E-$S") s"
S=$(now); one m08s3-02 software 9465 lever-test "9c lever: software rasteriser (--disable-gpu), serial, PNG, no skipping" --mode software; E=$(now); echo "software seg2 wall: $(perl -e "printf '%.1f', $E-$S") s"
S=$(now); pids=""; i=0; for key in m08s3-01 m08s3-02 m08s3-03; do one $key dedup $((9470+i)) lever-test "9c lever: frame skipping on DOM state, PNG, GPU, 3 parallel" --dedup on & pids="$pids $!"; i=$((i+1)); done; wait $pids; E=$(now); echo "dedup 3 parallel wall: $(perl -e "printf '%.1f', $E-$S") s"
echo LEVERS-DONE
