#!/bin/sh
# Deletes local branches whose pull request was merged. GitHub deletes the
# remote branch on merge (delete_branch_on_merge in infra/github/main.tf);
# this removes the local copy. Run by the post-merge hook (lefthook.yml), so
# `git pull` cleans up, and can be run by hand.
#
# A branch is deleted only when its upstream is gone and its tip is the last
# commit of a merged pull request, so commits that were never pushed are
# kept. The current branch and branches checked out in a worktree are kept.
set -eu

command -v gh >/dev/null 2>&1 || exit 0
git fetch --prune --quiet origin || exit 0

current="$(git branch --show-current)"
in_worktrees="$(git worktree list --porcelain | sed -n 's|^branch refs/heads/||p')"

git for-each-ref --format='%(refname:short) %(upstream:track) %(objectname)' refs/heads |
  while read -r branch track sha; do
    [ "${track}" = "[gone]" ] || continue
    [ "${branch}" = "${current}" ] && continue
    printf '%s\n' "${in_worktrees}" | grep -qxF "${branch}" && continue

    merged="$(gh pr list --state merged --head "${branch}" --json headRefOid \
      --jq ".[] | select(.headRefOid == \"${sha}\") | .headRefOid" 2>/dev/null || true)"
    if [ -n "${merged}" ]; then
      git branch -D "${branch}"
    else
      echo "Kept ${branch}: its tip is not the head of a merged pull request."
    fi
  done
