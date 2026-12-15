#!/usr/bin/env bash
# Turns on signed offline workflows for the pilot. Adds the trusted PUBLIC signing key
# (the private key is never on the server) to pilot.env, then restart with: ./pilot.sh up -d
set -euo pipefail
cd "$(dirname "$0")"
[ -f pilot.env ] || { echo "pilot.env missing" >&2; exit 1; }
# Optional: ./enable-workflows.sh <public-key> [key-id] to replace the signer (key rotation). Public key only, never the private key.
PUBLIC_KEY="${1:-MCowBQYDK2VwAyEAwgrR9Tkal2v28bJG9lZ1WZCsb8czwWioIGzYd3Axd6g=}"
KEY_ID="${2:-medsol-pilot-dag-1}"
[[ "$PUBLIC_KEY" =~ ^[A-Za-z0-9+/]+=*$ ]] || { echo "That does not look like a public key" >&2; exit 1; }
[[ "$KEY_ID" =~ ^[A-Za-z0-9.-]{1,64}$ ]] || { echo "Key id may use letters, digits, dot and hyphen only" >&2; exit 1; }
sed -i '/^MARKETING_DAG_OFFLINE_EXECUTION_ENABLED=/d;/^MARKETING_DAG_TRUSTED_KEY_ID=/d;/^MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=/d' pilot.env
{
 echo "MARKETING_DAG_OFFLINE_EXECUTION_ENABLED=true"
 echo "MARKETING_DAG_TRUSTED_KEY_ID=$KEY_ID"
 echo "MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=$PUBLIC_KEY"
} >> pilot.env
echo "Workflows enabled in pilot.env. Now run: ./infra/pilot/pilot.sh up -d"
