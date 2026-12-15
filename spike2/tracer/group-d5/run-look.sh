#!/bin/bash
R=/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer
cd $R; H=$(mktemp -d /tmp/empty-home-XXXX)
for spec in "m08s3-01 40.10" "m08s3-02 35.40" "m08s3-03 36.6333"; do set -- $spec
  env -i HOME=$H PATH=/opt/homebrew/bin:/usr/bin:/bin /opt/homebrew/bin/python3 wt/spike2/tracer/motionmaxed/scripts/look.py render/$1/part-$1.mp4 --out render/look/$1 --expect $2 --strict > render/look-$1.txt 2>&1
  echo "$1 exit $?"
done
