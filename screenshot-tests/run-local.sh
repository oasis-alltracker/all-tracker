#!/usr/bin/env bash
# Runs the screenshot tests on your own computer.
#
#   screenshot-tests/run-local.sh                    # screens go in screenshot-tests/output/current
#   BASELINE=<folder> screenshot-tests/run-local.sh  # also compare with an earlier set
#   SEASONS=restoring screenshot-tests/run-local.sh  # just one season's onboarding
#
# It copies your working tree (uncommitted changes included, .env files left
# out) to a temporary folder and builds there, so your checkout is never
# changed. Needs Node 20 or newer and Yarn 1.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUTPUT="${OUTPUT:-$HERE/output}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
echo "Building in $WORK"

tar -C "$ROOT" --exclude node_modules --exclude '.env*' --exclude ios --exclude android \
  -cf - mobile-app | tar -C "$WORK" -xf -
"$HERE/build-web.sh" "$WORK/mobile-app" "$WORK/web"

cd "$HERE"
npm ci --no-audit --no-fund
npx playwright install chromium
node capture.mjs "$WORK/web" "$OUTPUT/current"
if [ -n "${BASELINE:-}" ]; then
  node compare.mjs "$BASELINE" "$OUTPUT/current" "$OUTPUT/report"
fi
echo "Screens in $OUTPUT/current"
