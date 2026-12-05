#!/usr/bin/env bash
# Prints the commit that the last successful Deploy run on main shipped, or
# nothing if there is none. Used by deploy.yml to work out what changed since
# the last deploy.
#
# Usage: scripts/last-deployed-commit.sh <commit> [--include-same-commit]
#
# A successful run of <commit> itself is left out by default, so that a re-run
# still compares with an earlier commit (the docs job needs this to deploy
# again). --include-same-commit counts it too: the release notes use it to say
# that a re-run ships nothing new.
# Needs: GH_TOKEN, GITHUB_REPOSITORY, and the full history of <commit>.
set -euo pipefail

commit="${1:?usage: last-deployed-commit.sh <commit> [--include-same-commit]}"
same_commit=" and .head_sha != \"${commit}\""
if [ "${2:-}" = "--include-same-commit" ]; then
  same_commit=""
fi

# Filtered in jq: the API's branch and status filters return nothing.
# Newest first; take the newest one that is an ancestor of <commit>, so that
# re-running an older commit still works.
for sha in $(gh api "repos/${GITHUB_REPOSITORY}/actions/workflows/deploy.yml/runs?per_page=50" \
  --jq ".workflow_runs[] | select(.head_branch == \"main\" and .conclusion == \"success\"${same_commit}) | .head_sha" || true); do
  if git merge-base --is-ancestor "${sha}" "${commit}" 2>/dev/null; then
    echo "${sha}"
    exit 0
  fi
done
