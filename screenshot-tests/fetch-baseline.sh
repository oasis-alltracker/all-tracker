#!/usr/bin/env bash
# Downloads the newest screenshots saved from main into the given folder.
#
#   GH_TOKEN=... REPO=owner/name screenshot-tests/fetch-baseline.sh <folder>
#
# Only runs on this repository's own main branch count (a push, the weekly
# refresh or a manual run), never a pull request's run, so a PR can't supply
# its own baseline. If there is none yet, the folder stays empty and every
# screen shows as new.
set -euo pipefail
DEST="$1"
mkdir -p "$DEST"
runs=$(gh api "repos/$REPO/actions/workflows/screenshots.yml/runs?branch=main&status=success&per_page=30" \
  --jq ".workflow_runs[] | select(.event != \"pull_request\" and .head_repository.full_name == \"$REPO\") | \"\(.id) \(.head_sha)\"")
while read -r id sha; do
  [ -n "$id" ] || continue
  if gh run download "$id" -R "$REPO" -n screenshots-main -D "$DEST" 2>/dev/null; then
    echo "Baseline: run $id, main commit $sha"
    if [ -n "${GITHUB_ENV:-}" ]; then echo "BASELINE_SHA=$sha" >> "$GITHUB_ENV"; fi
    exit 0
  fi
done <<< "$runs"
echo "No screenshots from main yet. Every screen will show as new."
