#!/usr/bin/env bash
# Runs tools/record.ts on a Mac satellite, which has the Apple GPU an Amp orb lacks. From the orb:
#   mac_sidecar start            (once per thread)
#   mac_shell "bash tools/record/mac.sh --suite --out /tmp/rec"
#   mac_download /tmp/rec        (video, screenshots and samples back into the orb)
# Setup is idempotent: dependencies, Chromium and the production build are redone only when stale.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then npm ci --no-audit --no-fund; fi
npx playwright install chromium >/dev/null

# The build is stale when anything it reads is newer than it
if [ ! -f dist/index.html ] || [ -n "$(find src public tools index.html package.json -newer dist/index.html -type f -print -quit)" ]; then
  echo "== vite build"
  npx vite build >/tmp/vite-build.log 2>&1 || { tail -20 /tmp/vite-build.log; exit 1; }
fi

npx tsx tools/record.ts --doctor
exec npx tsx tools/record.ts --built "$@"
