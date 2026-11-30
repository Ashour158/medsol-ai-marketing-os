#!/usr/bin/env bash
# Wrapper so every compose command uses pilot.env (e.g. ./pilot.sh up -d, ./pilot.sh logs api).
set -euo pipefail
cd "$(dirname "$0")"
[ -f pilot.env ] || { echo "pilot.env missing: copy pilot.env.example and fill it in" >&2; exit 1; }
exec docker compose --env-file pilot.env "$@"
