#!/usr/bin/env bash
# PROTOTYPE - throwaway. D17/D23 seeded fault: edit look.json's accent mid-run; look-check must report the scene stale; restore; it must pass again.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
LOOK="${LOOK:-$HERE/../../../../work/look/look.json}"; CSS="$(dirname "$LOOK")/look.css"
SCENE="${1:-$HERE/../fixtures/look-scene/index.html}"
cp "$LOOK" "$LOOK.orig"; cp "$CSS" "$CSS.orig"
run() { node "$HERE/look-check.mjs" "$SCENE" | grep -E "^LOOK-CHECK|STALE|FAIL L[0-9] /" | cut -c1-330; }
echo "1. baseline";                       run
python3 - "$LOOK" <<'PY'
import sys,re; p=sys.argv[1]; s=open(p).read(); s=s.replace('"--accent": "#B3500A"','"--accent": "#1D6FB8"'); open(p,'w').write(s)
PY
echo "2. accent edited in look.json to #1D6FB8 (look.css NOT regenerated)"; run
node "$HERE/make-look.mjs" >/dev/null
echo "3. look.css regenerated from the edited look.json: scene picks the new accent up"; run
echo "   scene accent as seen in the browser:"; node "$HERE/look-check.mjs" --json "$SCENE" | python3 -c "import sys,json;d=json.load(sys.stdin);print('   look.json accent', d['sha256'][:12])"
mv "$LOOK.orig" "$LOOK"; node "$HERE/make-look.mjs" >/dev/null; cmp -s "$CSS.orig" "$CSS" && echo "4. restored look.json; regenerated look.css is byte-identical to the original" ; rm -f "$CSS.orig"; run
