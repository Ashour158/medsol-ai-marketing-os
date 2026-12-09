#!/usr/bin/env bash
# Restore a backup into a scratch database and prove it is complete: migration history must
# match live exactly; other tables may only lag live (writes after the backup are expected).
# Never touches the live database.
set -euo pipefail
cd "$(dirname "$0")"
file="${1:-$(ls -1t backups/*.dump | head -1)}"
sha256sum -c "$file.sha256"
psql_live(){ ./pilot.sh exec -T postgres psql -U marketing_owner -d "$1" -Atc "$2"; }
./pilot.sh exec -T postgres dropdb -U marketing_owner --if-exists marketing_restore_check
./pilot.sh exec -T postgres createdb -U marketing_owner marketing_restore_check
./pilot.sh exec -T postgres pg_restore -U marketing_owner -d marketing_restore_check --no-owner --exit-on-error <"$file"
fail=0
for t in _prisma_migrations Organization User Campaign Approval AuditEvent ContentDraft Notification; do
  live=$(psql_live marketing_os "SELECT count(*) FROM \"$t\"")
  restored=$(psql_live marketing_restore_check "SELECT count(*) FROM \"$t\"")
  status=OK
  if [ "$t" = _prisma_migrations ]; then [ "$live" = "$restored" ] || { status=MISMATCH; fail=1; }
  elif [ "$restored" -gt "$live" ]; then status=MORE_THAN_LIVE; fail=1
  elif [ "$restored" = 0 ] && [ "$live" -gt 0 ]; then status=EMPTY_RESTORE; fail=1  # Review R12 (eng F5): a schema-only dump must not verify
  elif [ "$restored" -lt "$live" ]; then status="OK (live has $((live-restored)) newer rows)"; fi
  printf '%-20s live=%-8s restored=%-8s %s\n' "$t" "$live" "$restored" "$status"
done
rls=$(psql_live marketing_restore_check "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relforcerowsecurity")
live_rls=$(psql_live marketing_os "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relforcerowsecurity")
echo "FORCE RLS tables: restored=$rls live=$live_rls"
[ "$rls" = "$live_rls" ] || { echo "FORCE RLS count differs from live"; fail=1; }
./pilot.sh exec -T postgres dropdb -U marketing_owner marketing_restore_check
[ "$fail" = 0 ] && echo "RESTORE VERIFIED from $file" || { echo "RESTORE VERIFICATION FAILED"; exit 1; }
