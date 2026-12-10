#!/usr/bin/env bash
# Consistent logical backup of the pilot database (custom format) plus the uploaded-documents volume
# (files there are already encrypted with MARKETING_DOC_STORAGE_KEY), each with a checksum and retention.
set -euo pipefail
cd "$(dirname "$0")"
keep="${PILOT_BACKUP_KEEP:-14}"
mkdir -p backups && chmod 700 backups
file="backups/marketing_os-$(date -u +%Y%m%dT%H%M%SZ).dump"
# Review R12 (eng F6): write to a .partial file and publish it only after it is complete, so a failed dump never counts toward retention.
trap 'rm -f "$file.partial" "${docs:-}.partial"' EXIT
./pilot.sh exec -T postgres pg_dump -U marketing_owner -d marketing_os --format=custom --no-owner >"$file.partial"
test -s "$file.partial"
mv "$file.partial" "$file"
sha256sum "$file" >"$file.sha256"
ls -1t backups/*.dump | tail -n +"$((keep+1))" | while read -r old; do rm -f "$old" "$old.sha256"; done
echo "Backup written: $file ($(du -h "$file" | cut -f1))"
# Uploaded documents, briefs and renders live in the pilot_documents volume, not in the database.
docs="backups/documents-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
./pilot.sh run --rm --no-deps -T --user 0:0 --cap-add DAC_READ_SEARCH --entrypoint tar api -C /data/documents -czf - . >"$docs.partial"
test -s "$docs.partial"
mv "$docs.partial" "$docs"
sha256sum "$docs" >"$docs.sha256"
ls -1t backups/documents-*.tar.gz 2>/dev/null | tail -n +"$((keep+1))" | while read -r old; do rm -f "$old" "$old.sha256"; done
echo "Documents written: $docs ($(du -h "$docs" | cut -f1)). Restoring them also needs MARKETING_DOC_STORAGE_KEY."
