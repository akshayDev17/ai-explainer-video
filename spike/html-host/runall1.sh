#!/bin/bash
# PROTOTYPE - throwaway (generated run script)
cd /private/tmp/claude-501/-Users-aprabhak-Documents-my-github-My-Courseworks-CNN-Computer-Vision/b289625b-4c90-44f8-930e-7a375ffe1ba3/scratchpad/wt/spike/html-host
uptime
./bench.sh /tmp/hh/ledger 31 "3a motionmaxxing own full render s0 (jpeg q92, system Chrome 159 GPU)" node /Users/aprabhak/.claude/skills/motionmaxxing/scripts/render.mjs /Users/aprabhak/Documents/my_github/My-Courseworks/CNN-Computer-Vision/videos/m01/part1/scenes/s0/index.html /tmp/hh/mm_s0.mp4 2>&1 | tail -3
./bench.sh /tmp/hh/ledger 32 "3b window renderer html host + dedup (headless-shell 1248, PNG)" node render-html.mjs --film /Users/aprabhak/Documents/my_github/My-Courseworks/CNN-Computer-Vision/videos/m01/part1/scenes/s0/index.html --range 0,91.17 --outdir /tmp/hh/win --name s0 --keep-frames 2>&1 | grep -v "^.\[render\] [0-9]*/" | tail -5
cat /tmp/hh/ledger/timing.jsonl
