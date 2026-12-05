#!/usr/bin/env bash
# Adds images to the assets/e2e-screenshots branch (never merged) and prints,
# for each image, a URL pinned to the new commit, ready for a PR body.
#
# Usage: scripts/pr-screenshots.sh [--dry-run] <name> <image>...
#
# The images land in e2e-screenshots/<name>/ under their own file names. An
# image that is already there with the same name is replaced.
# --dry-run checks the arguments and prints the paths that would be added. It
# prints no URL: a URL only works once its commit is on GitHub.
#
# The commit is built with a temporary index, so the working tree, the current
# branch, and any worktree that has the assets branch checked out stay as they
# are.
# Needs: gh (signed in), and push access to origin.
set -euo pipefail

branch="assets/e2e-screenshots"
usage="usage: pr-screenshots.sh [--dry-run] <name> <image>..."

dry_run=""
if [ "${1:-}" = "--dry-run" ]; then
  dry_run="yes"
  shift
fi
name="${1:?${usage}}"
shift
if [ "$#" -eq 0 ]; then
  echo "${usage}" >&2
  exit 2
fi
if ! [[ "${name}" =~ ^[a-z0-9][a-z0-9-]*$ ]]; then
  echo "<name> must be lowercase letters, digits, and hyphens: ${name}" >&2
  exit 2
fi
for image in "$@"; do
  if [ ! -f "${image}" ]; then
    echo "No such file: ${image}" >&2
    exit 2
  fi
done

if [ -n "${dry_run}" ]; then
  echo "Dry run: nothing was pushed. These paths would be added to ${branch}:" >&2
  for image in "$@"; do
    echo "e2e-screenshots/${name}/$(basename "${image}")"
  done
  exit 0
fi

git fetch --quiet origin "${branch}"
base="$(git rev-parse FETCH_HEAD)"

index="$(mktemp)"
trap 'rm -f "${index}"' EXIT
export GIT_INDEX_FILE="${index}"
git read-tree "${base}"
for image in "$@"; do
  blob="$(git hash-object -w "${image}")"
  git update-index --add --cacheinfo "100644,${blob},e2e-screenshots/${name}/$(basename "${image}")"
done
tree="$(git write-tree)"
unset GIT_INDEX_FILE

commit="${base}"
if [ "${tree}" != "$(git rev-parse "${base}^{tree}")" ]; then
  commit="$(git commit-tree "${tree}" -p "${base}" -m "chore: Add screenshots for ${name} (not for merging)")"
  git push --quiet origin "${commit}:refs/heads/${branch}"
fi

repo="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"
for image in "$@"; do
  echo "https://github.com/${repo}/blob/${commit}/e2e-screenshots/${name}/$(basename "${image}")?raw=true"
done
