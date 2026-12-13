#!/usr/bin/env bash
# Consistent logical backup of the pilot database (custom format) plus the uploaded-documents volume
# (files there are already encrypted with MARKETING_DOC_STORAGE_KEY), each encrypted at rest (AES-256, key file kept
# OUTSIDE the backups folder and outside the repo), with a checksum and retention. A backup with no key is refused.
set -euo pipefail
cd "$(dirname "$0")"
keep="${PILOT_BACKUP_KEEP:-14}"
keyfile="${PILOT_BACKUP_KEY_FILE:-/etc/marketing-backup.key}"
[ -s "$keyfile" ] || { echo "Backup key file $keyfile is missing or empty: run setup-backups.sh (never store it beside the backups)"; exit 1; }
case "$(cd "$(dirname "$keyfile")" && pwd)/" in "$(pwd)"/backups/*) echo "The backup key must not live inside the backups folder"; exit 1;; esac
encrypt(){ openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "file:$keyfile"; }
mkdir -p backups && chmod 700 backups
file="backups/marketing_os-$(date -u +%Y%m%dT%H%M%SZ).dump.enc"
# Review R12 (eng F6): write to a .partial file and publish it only after it is complete, so a failed dump never counts toward retention.
trap 'rm -f "$file.partial" "${docs:-}.partial"' EXIT
./pilot.sh exec -T postgres pg_dump -U marketing_owner -d marketing_os --format=custom --no-owner | encrypt >"$file.partial"
test -s "$file.partial"
mv "$file.partial" "$file"
sha256sum "$file" >"$file.sha256"
ls -1t backups/*.dump backups/*.dump.enc 2>/dev/null | tail -n +"$((keep+1))" | while read -r old; do rm -f "$old" "$old.sha256"; done
echo "Backup written: $file ($(du -h "$file" | cut -f1))"
# Uploaded documents, briefs and renders live in the pilot_documents volume, not in the database.
docs="backups/documents-$(date -u +%Y%m%dT%H%M%SZ).tar.gz.enc"
./pilot.sh run --rm --no-deps -T --user 0:0 --cap-add DAC_READ_SEARCH --entrypoint tar api -C /data/documents -czf - . | encrypt >"$docs.partial"
test -s "$docs.partial"
mv "$docs.partial" "$docs"
sha256sum "$docs" >"$docs.sha256"
ls -1t backups/documents-*.tar.gz backups/documents-*.tar.gz.enc 2>/dev/null | tail -n +"$((keep+1))" | while read -r old; do rm -f "$old" "$old.sha256"; done
echo "Documents written: $docs ($(du -h "$docs" | cut -f1)). Restoring them also needs MARKETING_DOC_STORAGE_KEY."
