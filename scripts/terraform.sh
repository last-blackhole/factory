#!/bin/sh
# Runs Terraform in infra/<module> (ADR 0043).
#
#   scripts/terraform.sh cloudflare init
#   scripts/terraform.sh cloudflare plan
#
# No secret is written to a file, typed into the shell, or kept after the run.
# Each one is fetched here and passed only to this Terraform process:
#
#   State (R2)            short-lived S3 credentials, minted by the cf CLI with
#                         CLOUDFLARE_API_TOKEN if set (CI, ADR 0045), otherwise
#                         with your cf login (`bun run cf auth login` in
#                         apps/web). They can only touch infra/<module>'s
#                         prefix in the state bucket and expire after an hour.
#   Cloudflare provider   CLOUDFLARE_API_TOKEN if set, otherwise the API token
#                         from the macOS Keychain (see the README).
#   GitHub provider       `gh auth token`.
#
# Needs these environment variables. Neither is a secret:
#   CLOUDFLARE_ACCOUNT_ID    the Cloudflare account
#   R2_PARENT_ACCESS_KEY_ID  Access Key ID of the R2 API token that the
#                            short-lived credentials are derived from
set -eu
cd "$(dirname "$0")/.."

STATE_BUCKET="c0mpiled-kfc-terraform-state"
KEYCHAIN_SERVICE="c0mpiled-kfc/cloudflare-api-token"
TTL_SECONDS=3600

if [ "$#" -lt 2 ]; then
  echo "usage: scripts/terraform.sh <module> <terraform args...>" >&2
  exit 2
fi
module="$1"
shift
dir="infra/${module}"
if [ ! -f "${dir}/main.tf" ]; then
  echo "No Terraform module at ${dir}" >&2
  exit 1
fi

: "${CLOUDFLARE_ACCOUNT_ID:?Set CLOUDFLARE_ACCOUNT_ID (not a secret).}"
: "${R2_PARENT_ACCESS_KEY_ID:?Set R2_PARENT_ACCESS_KEY_ID (not a secret; see infra/README.md).}"

# Short-lived credentials for the state, scoped to this module's prefix.
creds="$(cd apps/web && bun run --silent cf r2 temporary-credentials create \
  --bucket "${STATE_BUCKET}" \
  --parent-access-key-id "${R2_PARENT_ACCESS_KEY_ID}" \
  --permission object-read-write \
  --prefixes "${module}/" \
  --ttl-seconds "${TTL_SECONDS}")"
field() {
  printf '%s' "${creds}" | jq -er "(.result // .).$1"
}
AWS_ACCESS_KEY_ID="$(field accessKeyId)"
AWS_SECRET_ACCESS_KEY="$(field secretAccessKey)"
AWS_SESSION_TOKEN="$(field sessionToken)"
unset creds
export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN
export AWS_ENDPOINT_URL_S3="https://${CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com"

# Provider credentials. A value already in the environment wins.
case "${module}" in
  cloudflare)
    if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then
      if ! CLOUDFLARE_API_TOKEN="$(security find-generic-password -s "${KEYCHAIN_SERVICE}" -w 2>/dev/null)"; then
        echo "No Cloudflare API token in the Keychain (service ${KEYCHAIN_SERVICE}). See infra/README.md." >&2
        exit 1
      fi
    fi
    export CLOUDFLARE_API_TOKEN
    export TF_VAR_account_id="${CLOUDFLARE_ACCOUNT_ID}"
    ;;
  github)
    if [ -z "${GITHUB_TOKEN:-}" ]; then
      GITHUB_TOKEN="$(gh auth token)"
    fi
    export GITHUB_TOKEN
    ;;
esac

exec terraform -chdir="${dir}" "$@"
