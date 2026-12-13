#!/bin/bash
# Build-time steps that run before `hugo`:
#   1. compile projects/foot (footer widgets, umami client, s2t engine) into assets/js
#   2. mirror every index.md / _index.md to *.zh-SG.md so the zh-SG tree exists
#
# Both outputs are generated: assets/js is committed so plain `hugo` works, the
# zh-SG copies are gitignored and refreshed on every build.
set -euo pipefail

if command -v node >/dev/null 2>&1 && [ -f projects/foot/build.mjs ]; then
  (cd projects/foot && node build.mjs)
else
  echo "prebuild: node not found, using committed assets/js" >&2
fi

find content \( -name 'index.md' -o -name '_index.md' \) -print0 | while IFS= read -r -d '' f; do
  cp "$f" "${f%.md}.zh-SG.md"
done

echo "prebuild: done"
