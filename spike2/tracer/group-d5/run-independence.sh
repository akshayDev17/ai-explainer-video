#!/bin/bash
# PROTOTYPE - throwaway (stage 9d): INDEPENDENCE test. A whole segment render through the shared renderer with HOME pointing at an EMPTY scratch dir and a
# minimal PATH, so nothing under ~/.claude (the installed motionmaxxing skill) can be reached. (The real skill folder's permissions are not touched.)
R=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer
H=$(mktemp -d /tmp/empty-home-XXXX)      # empty: no .claude, no .config, no Library
cd $R/wt; T=skills/explainer-video-from-coursework/tools
key=m08s3-03
read t0 t1 n < <(node -e "const s=require('$R/render/film-render-config.json').segments['$key'];console.log(s.t0,s.t1,s.frames)")
echo "HOME=$H contents: [$(ls -A $H | wc -l) entries]; ~/.claude reachable? $(HOME=$H sh -c 'ls -d $HOME/.claude 2>&1 | head -1')"
env -i HOME=$H PATH=/opt/homebrew/bin:/usr/bin:/bin TMPDIR=$H /opt/homebrew/bin/node $T/render.mjs --scene "src/scene-html.html?scene=$key" --scene-key $key --work $R/work --range $t0,$t1 --frames $n \
  --name part-$key --outdir $R/render/independence/$key --frames-dir $R/render/independence/.frames --narration none --film-config $R/render/film-render-config.json --port 9480 \
  --renders-log $R/ledger/renders.jsonl --role independence-test --note "9d independence: HOME=$H, PATH=/opt/homebrew/bin:/usr/bin:/bin" 2>&1 | grep -E "chromium|guard|done|error|dedup\]" 
echo "exit ${PIPESTATUS[0]}"; ls -A $H | head
