#!/usr/bin/env bash
# Builds a static web version of the Oasis app with the screenshot harness as
# its entry point.
#
#   screenshot-tests/build-web.sh <mobile-app folder> <output folder>
#
# This CHANGES the mobile-app folder it is given (package.json, yarn.lock, and a
# new screenshot-harness/ folder), so only run it on a CI checkout or a
# throwaway copy. run-local.sh makes that copy for you.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$1" && pwd)"
OUT="$(mkdir -p "$2" && cd "$2" && pwd)"
cd "$APP"

# 1. The app's own dependencies, exactly as yarn.lock pins them.
yarn install --frozen-lockfile --ignore-scripts --network-timeout 600000
# 2. Expo's web packages, at the versions this Expo SDK pins.
EXPO_OFFLINE=1 npx expo install react-dom react-native-web @expo/metro-runtime
# 3. The harness becomes the entry point of this copy.
rm -rf screenshot-harness
cp -R "$HERE/harness" screenshot-harness
npm pkg set main=screenshot-harness/index.js
# 4. Static web build. The backend address points nowhere and the FatSecret
#    keys are left out, so the build can't reach any live service.
env -u EXPO_PUBLIC_FATSECRET_CLIENT_ID -u EXPO_PUBLIC_FATSECRET_CLIENT_SECRET \
  EXPO_PUBLIC_BASE_URL="http://127.0.0.1:9/no-backend/" EXPO_NO_DOTENV=1 EXPO_OFFLINE=1 \
  npx expo export --platform web --output-dir "$OUT" --clear
# 5. Guard: stop if the live backend's address made it into the build anyway.
if grep -rqs "execute-api" "$OUT"; then
  echo "The web build contains a live backend address. Stopping." >&2
  exit 1
fi
echo "Web build in $OUT"
