#!/bin/bash
# PROTOTYPE - throwaway. Q4: ms per frame + GL renderer + determinism, hero3d vs flat DOM, two Chromium modes. Run alone.
cd "$(dirname "$0")"; H=${H:-/tmp/hh}; PW="--headless --disable-gpu --no-sandbox --hide-scrollbars --force-device-scale-factor=1 --allow-file-access-from-files --disable-lcd-text --font-render-hinting=none"
MM="--headless=new --hide-scrollbars --mute-audio --force-color-profile=srgb --enable-unsafe-swiftshader --ignore-gpu-blocklist --allow-file-access-from-files"
for mode in "playwright|$PW|coursework(headless-shell,--disable-gpu)" "system|$MM|motionmaxxing(system Chrome,GPU)"; do
  IFS='|' read chrome flags label <<<"$mode"
  for film in hero3d flat; do
    echo "== $label $film"
    HH_FLAGS="$flags" node render-html.mjs --film hero/$film.html --range 0,4 --outdir $H/hb-$film --name $film --no-dedup --chrome $chrome 2>&1 | grep -a "\[gl\]\|dedup\]\|error"
    for run in a b; do HH_FLAGS="$flags" node render-html.mjs --film hero/$film.html --shots $([ $run = a ] && echo 2.5,1.0 || echo 1.0,2.5) --shot-dir $H/hd-$film-$run --chrome $chrome >/dev/null 2>&1; done
    echo -n "determinism (fresh session, other order): "; node cmp.mjs $H/hd-$film-a $H/hd-$film-b | head -1
  done
done
