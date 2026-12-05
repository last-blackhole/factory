#!/bin/sh
# Validates every Terraform root module under infra/. Used by the pre-push
# hook (lefthook.yml) and by CI (.github/workflows/ci.yml).
#
# `init -backend=false` only downloads the providers pinned in each
# .terraform.lock.hcl. It needs no credentials and never touches state.
#
# The lock files must hold hashes for every platform that runs this (macOS
# locally, Linux in CI). After adding or upgrading a provider, run in its
# directory:
#   terraform providers lock -platform=linux_amd64 -platform=linux_arm64 \
#     -platform=darwin_arm64 -platform=darwin_amd64
set -eu
cd "$(dirname "$0")/.."

# Use a throwaway data directory, so that a module already initialized
# against the R2 backend (scripts/terraform.sh ... init) is left alone and
# its backend settings are not picked up here.
data_dir="$(mktemp -d)"
trap 'rm -rf "${data_dir}"' EXIT

for dir in infra/*/; do
  ls "${dir}"*.tf >/dev/null 2>&1 || continue
  echo "terraform validate: ${dir}"
  export TF_DATA_DIR="${data_dir}/$(basename "${dir}")"
  terraform -chdir="${dir}" init -backend=false -input=false -lockfile=readonly >/dev/null
  terraform -chdir="${dir}" validate
done
