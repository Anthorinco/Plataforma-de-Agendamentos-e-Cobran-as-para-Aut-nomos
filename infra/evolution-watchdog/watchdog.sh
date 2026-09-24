#!/usr/bin/env bash
set -euo pipefail

if curl --fail --silent --show-error --output /dev/null --max-time 10 http://127.0.0.1:8080/; then
  exit 0
fi

logger -t evolution-watchdog "Evolution API sem resposta; reiniciando serviço evolution-api"
cd /home/ubuntu/evolution-api
docker compose restart evolution-api
