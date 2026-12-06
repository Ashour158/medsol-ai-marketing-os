#!/usr/bin/env bash
# One-command pilot setup for a fresh Ubuntu server.
#   sudo bash infra/pilot/setup.sh
# Asks five questions (the tenant ID is found automatically), generates every secret, builds, starts and provisions the first admin.
# Safe to re-run: an existing pilot.env / pilot-tenants.json is kept unless you choose to replace it; even then the
# database passwords, session secret and document key are carried over (never regenerated over existing data).
# External effects stay OFF (MARKETING_EXTERNAL_EFFECTS_ENABLED=false).
set -euo pipefail
cd "$(dirname "$0")"
[ "$(id -u)" = 0 ] || { echo "Run as root: sudo bash $0"; exit 1; }

say(){ printf '\n\033[1m%s\033[0m\n' "$*"; }
guid='^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
ask(){ # ask VAR "Question" [default] [regex]
 local v=""
 while :; do
  if [ -n "${3:-}" ]; then read -r -p "$2 [$3]: " v; v="${v:-$3}"; else read -r -p "$2: " v; fi
  v="$(printf '%s' "$v" | tr -d '[:space:]')"
  if [ -z "$v" ]; then echo "  Please enter a value."; continue; fi
  if [ -n "${4:-}" ] && ! [[ "$v" =~ $4 ]]; then echo "  That doesn't look right, try again."; continue; fi
  printf -v "$1" '%s' "$v"; return
 done
}
set_env(){ # set_env KEY VALUE (value may contain / + =)
 local esc; esc="$(printf '%s' "$2" | sed -e 's/[|&\\]/\\&/g')"
 if grep -q "^$1=" pilot.env; then sed -i "s|^$1=.*|$1=$esc|" pilot.env; else printf '%s=%s\n' "$1" "$2" >>pilot.env; fi
}

say "1/5  Installing Docker and tools (skipped if already installed)"
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1 || ! docker buildx version >/dev/null 2>&1; then
 apt-get update -qq
 DEBIAN_FRONTEND=noninteractive apt-get install -y -qq docker.io docker-compose-v2 docker-buildx git openssl curl >/dev/null
 systemctl enable --now docker
fi
docker compose version >/dev/null && echo "  Docker ready."

say "2/5  A few questions (answers are in entra.microsoft.com)"
ip="$(curl -4 -fsS --max-time 5 https://ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')"
default_domain="$(printf '%s' "$ip" | tr . -).sslip.io"
consumer_tenant='9188040d-6c67-4c5b-b112-36a304b66dad'   # personal Microsoft accounts (outlook.com, hotmail.com, live.com)
env_get(){ [ -f pilot.env ] && grep -E "^$1=" pilot.env | tail -1 | cut -d= -f2- | sed -e 's/[[:space:]]#.*$//' -e 's/[[:space:]]*$//' || true; }
# The database password lives inside the pilot_pg volume once Postgres first starts; a new password cannot open it.
pg_volume=marketing-os-pilot_pilot_pg
if docker volume inspect "$pg_volume" >/dev/null 2>&1; then have_pg=1; else have_pg=0; fi
if [ ! -f pilot.env ] && [ "$have_pg" = 1 ]; then
 cat <<EOF
STOP: pilot.env is missing, but the database volume ($pg_volume) from an earlier install still exists.
New passwords and a new document key would lock you out of that database and make uploaded files unreadable.
  - To keep the data: put the previous pilot.env back in $(pwd) (from your backup or password manager), then re-run.
  - To start over and DELETE all data (database and uploaded documents), run:
      docker rm -f \$(docker ps -aq --filter label=com.docker.compose.project=marketing-os-pilot)
      docker volume rm marketing-os-pilot_pilot_pg marketing-os-pilot_pilot_documents
    and then re-run this script.
EOF
 exit 1
fi
if [ "$have_pg" = 1 ] && [ -z "$(env_get PILOT_DB_OWNER_PASSWORD)" ]; then
 echo "STOP: the database volume ($pg_volume) exists but pilot.env has no PILOT_DB_OWNER_PASSWORD. Restore the previous value and re-run."; exit 1
fi
if [ -f pilot.env ] && [ -f pilot-tenants.json ]; then
 read -r -p "Settings already exist. Keep them? [Y/n]: " keep
 if [[ "${keep:-Y}" =~ ^[Nn] ]]; then
  # Only the sign-in answers are asked again; database passwords, the session secret and the document key are kept.
  ts="$(date +%Y%m%d%H%M%S)"
  cp -p pilot.env "pilot.env.bak-$ts" && mv pilot-tenants.json "pilot-tenants.json.bak-$ts"
  echo "  Previous files saved as pilot.env.bak-$ts and pilot-tenants.json.bak-$ts."
 fi
fi
if [ ! -f pilot.env ] || [ ! -f pilot-tenants.json ]; then
 [ -f pilot.env ] && echo "  Keeping the existing database passwords, session secret and document key from pilot.env."
 prev_domain="$(env_get PILOT_DOMAIN)"; [[ "$prev_domain" == *example.com ]] && prev_domain=""
 prev_client="$(env_get MARKETING_OIDC_CLIENT_ID)"
 ask DOMAIN    "Web address (keep the default if you have no domain yet)" "${prev_domain:-$default_domain}" '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
 while :; do
  ask EMAIL     "1) Your Microsoft work or school sign-in email" "" '^[^@]+@[^@]+\.[^@]+$'
  # The tenant ID is public: read it from Microsoft's sign-in discovery document for the email's domain.
  TENANT="$(curl -fsS --max-time 10 "https://login.microsoftonline.com/${EMAIL#*@}/v2.0/.well-known/openid-configuration" 2>/dev/null \
    | grep -oE '"issuer" *: *"https://login.microsoftonline.com/[0-9a-fA-F-]{36}/v2.0"' | grep -oE '[0-9a-fA-F-]{36}' || true)"
  if [[ "$TENANT" =~ $guid ]]; then
   echo "  Found the directory (tenant) ID for ${EMAIL#*@}: $TENANT"
   read -r -p "  Is this the directory where you registered the app? [Y/n]: " ok_tenant
   [[ "${ok_tenant:-Y}" =~ ^[Nn] ]] && TENANT=""
  else TENANT=""; fi
  [ -n "$TENANT" ] || ask TENANT "   Directory (tenant) ID  [Entra > Overview]" "" "$guid"
  TENANT="$(printf '%s' "$TENANT" | tr 'A-F' 'a-f')"
  if [ "$TENANT" = "$consumer_tenant" ]; then
   echo "  That is a personal Microsoft account (outlook.com / hotmail.com / live.com). Sign-in needs a work or school"
   echo "  (Microsoft Entra ID) account in the directory where you registered the app. Enter that email instead."
   continue
  fi
  break
 done
 ask CLIENT    "2) Application (client) ID  [Entra > App registrations > your app > Overview]" "${PILOT_CLIENT_ID:-$prev_client}" "$guid"
 while :; do
  read -r -s -p "3) Client secret VALUE  [Certificates & secrets] (hidden while typing): " SECRET; echo
  [ "${#SECRET}" -ge 10 ] && break; echo "  Too short, paste the secret Value (not the Secret ID)."
 done
 ask SCOPE     "4) Scope name  [Expose an API]" "${PILOT_SCOPE:-marketing.access}" '^[A-Za-z0-9._-]+$'
 ask OBJECT    "5) Your Object ID  [Entra > Users > click your name > Overview > Object ID]" "" "$guid"

 [ -f pilot.env ] || cp pilot.env.example pilot.env
 chmod 600 pilot.env
 set_env PILOT_DOMAIN "$DOMAIN"
 set_env MARKETING_PUBLIC_ORIGIN "https://$DOMAIN"
 # Generated once; never replaced on a re-run (the database and the encrypted files depend on them).
 gen(){ [ -n "$(env_get "$1")" ] || set_env "$1" "$2"; }
 gen PILOT_DB_OWNER_PASSWORD "$(openssl rand -hex 32)"
 gen PILOT_DB_RUNTIME_PASSWORD "$(openssl rand -hex 32)"
 # The web app requires exactly 32 random bytes as unpadded base64url (43 characters).
 gen MARKETING_SESSION_SECRET "$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=')"
 gen MARKETING_DOC_STORAGE_KEY "$(openssl rand -base64 32)"
 set_env MARKETING_ENTRA_TENANT_ID "$TENANT"
 set_env MARKETING_OIDC_CLIENT_ID "$CLIENT"
 set_env MARKETING_ENTRA_CLIENT_SECRET "$SECRET"
 set_env MARKETING_ENTRA_API_SCOPE "api://$CLIENT/$SCOPE"
 set_env MARKETING_OIDC_ISSUER "https://login.microsoftonline.com/$TENANT/v2.0"
 set_env MARKETING_OIDC_AUDIENCE "$CLIENT"
 set_env MARKETING_OIDC_JWKS_URL "https://login.microsoftonline.com/$TENANT/discovery/v2.0/keys"
 set_env MARKETING_EXTERNAL_EFFECTS_ENABLED "false"
 org="$(env_get MARKETING_BOOTSTRAP_ORGANIZATION_ID)"
 cat >pilot-tenants.json <<JSON
{
 "entraTenantId": "$TENANT",
 "organizations": [
  {"id": "${org:-medsol}", "name": "Medsol", "aiMonthlyBudgetUsd": 0,
   "users": [{"email": "$EMAIL", "name": "Administrator", "role": "ADMIN", "entraObjectId": "$OBJECT"}]}
 ]
}
JSON
 chmod 600 pilot-tenants.json && chown 65532:65532 pilot-tenants.json   # readable only by the provisioning container user
 unset SECRET
fi
DOMAIN="$(grep -E '^PILOT_DOMAIN=' pilot.env | cut -d= -f2 | awk '{print $1}')"
# Repair a session secret written by an earlier version of this script (hex); only sign-in cookies reset.
if ! [[ "$(env_get MARKETING_SESSION_SECRET)" =~ ^[A-Za-z0-9_-]{43}$ ]]; then
 set_env MARKETING_SESSION_SECRET "$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=')"; echo "  Session secret repaired (users sign in again)."
fi
echo "  Settings saved (secrets generated automatically)."

say "3/5  Building the app (10-15 minutes, please wait)"
./build.sh

say "4/5  Starting"
# The api runs as 65532 with a read-only root: make the documents volume writable (also repairs volumes
# created root-owned by earlier versions). Idempotent; needs only CHOWN/DAC_OVERRIDE/FOWNER for this one run.
./pilot.sh run --rm --no-deps --user 0:0 --cap-add CHOWN --cap-add DAC_OVERRIDE --cap-add FOWNER \
 --entrypoint chown api -R 65532:65532 /data/documents
./pilot.sh up -d
for i in $(seq 1 60); do
 if curl -fsS --max-time 5 "https://$DOMAIN/api/health" 2>/dev/null | grep -q ready; then ok=1; break; fi
 sleep 5
done
[ "${ok:-}" = 1 ] || { echo "Not ready after 5 minutes. Send the output of: ./pilot.sh ps ; ./pilot.sh logs --tail 40 api web proxy"; exit 1; }
echo "  Running and healthy."

say "5/5  Creating your company and admin user"
chown 65532:65532 pilot-tenants.json   # also fixes files created by earlier versions of this script
./pilot.sh run --rm provision

say "Done. Open https://$DOMAIN and sign in with $(grep -o '"email": "[^"]*"' pilot-tenants.json | head -1 | cut -d'"' -f4)"
cat <<EOF

IMPORTANT - save this key in your password manager (needed to read uploaded files after a restore):
  $(grep -E '^MARKETING_DOC_STORAGE_KEY=' pilot.env)

Daily backup + weekly restore check (run once):  sudo bash $(pwd)/setup-backups.sh
EOF
