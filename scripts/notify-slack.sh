#!/usr/bin/env bash
# Posts a Slack message from GitHub Actions (ADR 0058).
#
#   scripts/notify-slack.sh <payload.json>
#
# The payload is a Slack Incoming Webhook body: {"text": "..."}.
# First it goes through the Worker (NOTIFICATIONS_URL), so that the send leaves an
# OpenTelemetry trace (ADR 0055). If the Worker is not set up, is down, or refuses
# the message, the script posts to Slack directly: a broken Worker is exactly when a
# failed deploy has to be reported.
#
# Environment (all optional; with none set, nothing is sent):
#   NOTIFICATIONS_URL    the Worker's /api/notifications/slack
#   NOTIFICATIONS_TOKEN  the bearer token the Worker expects
#   SLACK_WEBHOOK_URL    the Incoming Webhook, for the direct fallback
set -euo pipefail

payload="${1:?usage: notify-slack.sh <payload.json>}"

post() {
  curl --fail --silent --show-error --retry 2 \
    -H "Content-Type: application/json" \
    --data @"${payload}" \
    "$@"
}

if [ -n "${NOTIFICATIONS_URL:-}" ] && [ -n "${NOTIFICATIONS_TOKEN:-}" ]; then
  # The token goes in on stdin, not on the command line, where other processes
  # could read it.
  if printf 'Authorization: Bearer %s\n' "${NOTIFICATIONS_TOKEN}" | post -H @- "${NOTIFICATIONS_URL}"; then
    echo "Sent the Slack notification through the Worker."
    exit 0
  fi
  echo "::warning::The Worker did not take the Slack notification. Posting to Slack directly."
fi

if [ -z "${SLACK_WEBHOOK_URL:-}" ]; then
  echo "::notice::Skipping the Slack notification: SLACK_WEBHOOK_URL is not set."
  exit 0
fi
post "${SLACK_WEBHOOK_URL}"
echo "Sent the Slack notification directly."
