#!/usr/bin/env bash
# Turns on signed offline workflows for the pilot. Adds the trusted PUBLIC signing key
# (the private key is never on the server) to pilot.env, then restart with: ./pilot.sh up -d
set -euo pipefail
cd "$(dirname "$0")"
[ -f pilot.env ] || { echo "pilot.env missing" >&2; exit 1; }
KEY_ID="medsol-pilot-dag-1"
PUBLIC_KEY="MCowBQYDK2VwAyEAwgrR9Tkal2v28bJG9lZ1WZCsb8czwWioIGzYd3Axd6g="
sed -i '/^MARKETING_DAG_OFFLINE_EXECUTION_ENABLED=/d;/^MARKETING_DAG_TRUSTED_KEY_ID=/d;/^MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=/d' pilot.env
{
 echo "MARKETING_DAG_OFFLINE_EXECUTION_ENABLED=true"
 echo "MARKETING_DAG_TRUSTED_KEY_ID=$KEY_ID"
 echo "MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=$PUBLIC_KEY"
} >> pilot.env
echo "Workflows enabled in pilot.env. Now run: ./infra/pilot/pilot.sh up -d"
