#!/usr/bin/env bash
set -euo pipefail

curl --fail --silent --show-error --output /dev/null --max-time 30 \
  --header "Authorization: Bearer ${CRON_SECRET}" \
  "${APP_URL%/}/api/cron/lembretes"
