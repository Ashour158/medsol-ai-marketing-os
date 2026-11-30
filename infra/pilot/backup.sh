#!/usr/bin/env bash
# Consistent logical backup of the pilot database (custom format) with checksum and retention.
set -euo pipefail
cd "$(dirname "$0")"
keep="${PILOT_BACKUP_KEEP:-14}"
mkdir -p backups && chmod 700 backups
file="backups/marketing_os-$(date -u +%Y%m%dT%H%M%SZ).dump"
./pilot.sh exec -T postgres pg_dump -U marketing_owner -d marketing_os --format=custom --no-owner >"$file"
test -s "$file"
sha256sum "$file" >"$file.sha256"
ls -1t backups/*.dump | tail -n +"$((keep+1))" | while read -r old; do rm -f "$old" "$old.sha256"; done
echo "Backup written: $file ($(du -h "$file" | cut -f1))"
