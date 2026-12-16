#!/usr/bin/env bash
# Read-only: shows the most recent sign-in sessions (no tokens, no secrets) to diagnose step-up re-auth.
set -euo pipefail
cd "$(dirname "$0")"
./pilot.sh exec -T postgres psql -U marketing_owner -d marketing_os -c 'SELECT "createdAt","signInAt","revokedAt" FROM "AuthSession" ORDER BY "createdAt" DESC LIMIT 6;'
