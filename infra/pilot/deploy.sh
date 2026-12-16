#!/usr/bin/env bash
# One-command upgrade of the pilot: pull -> backup -> clear old build cache -> build -> start -> show status.
# Usage on the server:  ./infra/pilot/deploy.sh
# It stops at the first failure, so a failed backup or a full disk never leads to a half-deployed app.
set -euo pipefail
cd "$(dirname "$0")"
root="$(cd ../.. && pwd)"
free_gb(){ df -BG --output=avail "$root" | tail -1 | tr -dc '0-9'; }
echo "== 1/6 Disk check"
docker builder prune -af >/dev/null 2>&1 || true
[ "$(free_gb)" -ge 6 ] || { echo "STOP: only $(free_gb) GB free. Free space first (docker image prune -a, old backups) and rerun."; exit 1; }
echo "$(free_gb) GB free."
echo "== 2/6 Pull latest code"
git -C "$root" pull --ff-only
echo "== 3/6 Backup"
./backup.sh
echo "== 4/6 Build images"
./build.sh
echo "== 5/6 Clear build cache"
docker builder prune -af >/dev/null 2>&1 || true
echo "== 6/6 Start"
./pilot.sh up -d
./pilot.sh ps
echo "== Tidy old images (keeps anything used in the last 3 days for a quick rollback)"
docker image prune -af --filter "until=72h" >/dev/null 2>&1 || true
echo "Deployed commit: $(git -C "$root" rev-parse --short HEAD). $(free_gb) GB free."
echo "Check the app: open https://<your-domain>/api/health and confirm the commit matches."
