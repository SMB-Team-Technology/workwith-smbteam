#!/usr/bin/env bash
# find-push-trigger.sh — print the trigger file a push added or changed.
#
# Usage: scripts/find-push-trigger.sh <trigger-dir> <before-sha> <head-sha>
#   e.g. scripts/find-push-trigger.sh triggers/audit-write \
#          "${{ github.event.before }}" "${{ github.sha }}"
#
# Checks EVERY commit in the push (before..head), not just the head commit.
# A push can carry several commits — the Slack bot has pushed a trigger commit
# together with a later proposal_review.json commit — and reading only the head
# commit then finds no trigger and silently builds nothing (mcphail-sanchez,
# Dec 15 2026). Falls back to the head commit alone when <before-sha> is empty,
# all zeros (new branch) or not in the clone (shallow checkout).
#
# Prints the first added/modified <trigger-dir>/*.json (deleted files are
# ignored), or nothing. Always exits 0 — the caller decides what "none" means.
# Warns on stderr (as a GitHub Actions ::warning::) when the push has more than
# one trigger, since the workflows build only the first.
set -euo pipefail

DIR="${1:?trigger dir required}"; DIR="${DIR%/}"
BEFORE="${2:-}"
HEAD="${3:?head sha required}"

if [ -n "$BEFORE" ] && [ -z "${BEFORE//0/}" ]; then BEFORE=""; fi

if [ -n "$BEFORE" ] && git cat-file -e "${BEFORE}^{commit}" 2>/dev/null; then
  CHANGED=$(git diff --name-only --diff-filter=AM "$BEFORE" "$HEAD")
else
  CHANGED=$(git diff-tree --no-commit-id -r --name-only --diff-filter=AM --root "$HEAD")
fi

TRIGGERS=$(grep -E "^${DIR}/[^/]+\.json$" <<< "$CHANGED" || true)
[ -n "$TRIGGERS" ] || exit 0

FIRST=$(head -1 <<< "$TRIGGERS")
if [ "$(wc -l <<< "$TRIGGERS")" -gt 1 ]; then
  echo "::warning::This push has more than one ${DIR} trigger; only ${FIRST} is used. Push the others one per push:" >&2
  echo "$TRIGGERS" >&2
fi
echo "$FIRST"
