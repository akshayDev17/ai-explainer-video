#!/bin/bash
# PROTOTYPE - throwaway (generated run script)
cd /private/tmp/claude-501/-Users-aprabhak-Documents-my-github-My-Courseworks-CNN-Computer-Vision/b289625b-4c90-44f8-930e-7a375ffe1ba3/scratchpad/wt/spike/html-host
./bench.sh /tmp/hh/ledger 34 "2a window renderer html host + dedup (settled frames), s0 as built" node render-html.mjs --film /Users/aprabhak/Documents/my_github/My-Courseworks/CNN-Computer-Vision/videos/m01/part1/scenes/s0/index.html --range 0,91.17 --outdir /tmp/hh/win3 --name s0 > /tmp/hh/run3.log 2>&1
./bench.sh /tmp/hh/ledger 35 "2b window renderer html host + dedup (settled frames), s0 with creep drifts held" node render-html.mjs --film /private/tmp/claude-501/-Users-aprabhak-Documents-my-github-My-Courseworks-CNN-Computer-Vision/b289625b-4c90-44f8-930e-7a375ffe1ba3/scratchpad/wt/spike/html-host/s0-holds/index.html --range 0,91.17 --outdir /tmp/hh/win4 --name s0h > /tmp/hh/run4.log 2>&1
for f in run3 run4; do grep -a "dedup\]" /tmp/hh/$f.log | tail -3; done > /tmp/hh/run34.out
