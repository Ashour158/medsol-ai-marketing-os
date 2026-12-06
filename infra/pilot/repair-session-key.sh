#!/usr/bin/env bash
# Repair the pilot setup's legacy hex session key without changing its bytes.
set -euo pipefail
export LC_ALL=C
umask 077

env_file="${1:-pilot.env}"
mode="${2:-}"
[[ -f "$env_file" && ! -L "$env_file" ]] || { echo "Expected a regular pilot.env file." >&2; exit 1; }
if grep -q '^MARKETING_SESSION_SECRETS=' "$env_file"; then
  echo "Session key rotation is configured. Leaving the configured key list untouched."
  exit 0
fi

key="$(awk '
  /^MARKETING_SESSION_SECRET=/ {
    sub(/^[^=]*=/, "")
    sub(/[[:space:]]+#.*$/, "")
    sub(/^[[:space:]]+/, "")
    sub(/[[:space:]]+$/, "")
    value = $0
  }
  END { print value }
' "$env_file")"
base64url() { tr '+/' '-_' | tr -d '=\n'; }
# For 32 bytes, only these final characters have canonical zero pad bits.
if [[ "$key" =~ ^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$ ]]; then
  echo "The pilot session key already uses base64url."
  exit 0
elif [[ "$key" =~ ^[[:xdigit:]]{64}$ ]]; then
  escaped="$(printf '%s' "$key" | sed 's/../\\x&/g')"
  replacement="$(printf '%b' "$escaped" | openssl base64 -A | base64url)"
elif [[ -z "$key" && "$mode" == --initialize ]]; then
  replacement="$(openssl rand -base64 32 | base64url)"
else
  echo "The pilot session key is missing or uses an unexpected format. No settings were changed." >&2
  exit 1
fi

updated="$(mktemp -- "${env_file}.tmp-XXXXXX")"
trap 'rm -f -- "$updated"' EXIT
printf '%s\n' "$replacement" | awk '
  NR == 1 { replacement = $0; next }
  /^MARKETING_SESSION_SECRET=/ {
    if (!written) print "MARKETING_SESSION_SECRET=" replacement
    written = 1
    next
  }
  { print }
  END { if (!written) print "MARKETING_SESSION_SECRET=" replacement }
' - "$env_file" > "$updated"
if [[ -n "$key" ]]; then
  backup="$(mktemp -- "${env_file}.bak-XXXXXX")"
  cat -- "$env_file" > "$backup"
  echo "Saved a private settings backup to $backup."
fi
mv -- "$updated" "$env_file"
echo "The pilot session key is configured as base64url."
