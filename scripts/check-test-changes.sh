#!/usr/bin/env bash
# Fails when a test file lost or changed lines between two commits. Only added lines
# are fine. --no-renames: a moved test counts as removed from its old place.
set -euo pipefail

# Assigned first, so a failing git stops the script instead of looking like "no changes".
diff=$(git diff --numstat --no-renames "$1...$2" -- \
  '*.spec.ts' '*.int-spec.ts' '*.test.ts' '*.test.tsx' \
  apps/frontend/e2e apps/backend/src/test)
# Column 2 is removed lines; "-" means a binary file, where lines can't be counted.
changed=$(awk '$2 != 0' <<<"$diff")

if [ -n "$changed" ]; then
  echo "Existing test files with removed or rewritten lines (added, removed, file):"
  echo "$changed"
  echo "Tests are the spec. If the change is intended, say which test and why in the PR."
  exit 1
fi
echo "No existing test lines were removed or rewritten."
