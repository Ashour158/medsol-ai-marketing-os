#!/usr/bin/env bash
# Installs the daily backup (02:15) and weekly restore check (Sunday 02:45), then runs both once now.
#   sudo bash infra/pilot/setup-backups.sh
# Copy infra/pilot/backups/ off the server too (see docs/launch/PILOT_RUNBOOK.md section 6).
set -euo pipefail
cd "$(dirname "$0")"
[ "$(id -u)" = 0 ] || { echo "Run as root: sudo bash $0"; exit 1; }
dir="$(pwd)"; log=/var/log/marketing-backup.log
keyfile="${PILOT_BACKUP_KEY_FILE:-/etc/marketing-backup.key}"
if [ ! -s "$keyfile" ]; then ( umask 077; openssl rand -base64 48 >"$keyfile" ); echo "Created backup key $keyfile. Copy it to a password manager NOW, separately from the backups: without it they cannot be restored."; fi
chmod 600 "$keyfile"
( crontab -l 2>/dev/null | grep -v "$dir/backup.sh" | grep -v "$dir/restore-verify.sh"
  echo "15 2 * * * $dir/backup.sh >> $log 2>&1"
  echo "45 2 * * 0 $dir/restore-verify.sh >> $log 2>&1" ) | crontab -
echo "Scheduled. Running a backup and a restore check now..."
./backup.sh
./restore-verify.sh
echo "Keep the line above that says RESTORE VERIFIED: it is your restore-drill evidence."
