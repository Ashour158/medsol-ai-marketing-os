"""WF22 / WF86 pilot activation. Run on the Docker host. No outbound email."""
import argparse
import fcntl
import getpass
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
ENV = ROOT / "pilot.env"
PRIVATE = ("MARKETING_EMAIL_ACCESS_SECRET", "MARKETING_EMAIL_DIRECTORY_KEY",
           "MARKETING_AUTH_SENDGRID_KEY")


def require(condition, explanation):
    if not condition:
        raise RuntimeError(explanation)


def compose(*args):
    proc = subprocess.run(["docker", "compose", "--env-file", "pilot.env", *args],
                          cwd=ROOT, capture_output=True, text=True, timeout=180)
    # Compose diagnostics can include interpolated secret values.
    require(proc.returncode == 0, "Compose failed during " + args[0] + ". Check service health on the host.")
    return proc.stdout.strip()


def config():
    services = json.loads(compose("config", "--format", "json"))["services"]
    api, web = (services[k]["environment"] for k in ("api", "web"))
    require(not any(web.get(k) for k in PRIVATE), "Update compose.yml to keep credentials out of web.")
    require(api.get("MARKETING_AUTH_MODE") == "oidc", "Expected the pilot OIDC deployment.")
    for k in ("MARKETING_PUBLIC_ORIGIN", "MARKETING_TENANT_RESOLUTION_MODE",
              "MARKETING_BOOTSTRAP_ORGANIZATION_ID"):
        require(web.get(k) == api.get(k), "API and web disagree on " + k)
    require(api.get("MARKETING_PUBLIC_ORIGIN") == "https://" + api["PILOT_DOMAIN"],
            "Check the HTTPS public origin.")
    return api


def plan(env):
    mode = env.get("MARKETING_TENANT_RESOLUTION_MODE") or "FIXED"
    org = env.get("MARKETING_BOOTSTRAP_ORGANIZATION_ID")
    updates = {"MARKETING_EMAIL_ACCESS": "true"}
    if mode == "FIXED":
        require(re.fullmatch(r"[A-Za-z0-9_-]{1,128}", org or ""), "Missing fixed pilot organization.")
        updates["MARKETING_EMAIL_TENANTS"] = org
        scope = "Single company. Existing members and current invitations only. Company registration stays off."
    else:
        require(mode == "SIGNED_OIDC_CLAIM" and not org and not env.get("MARKETING_BOOTSTRAP_TOKEN"),
                "Unexpected tenant mode. No tenant settings will be changed.")
        updates.update(MARKETING_SELF_SERVE_ONBOARDING_ENABLED="true", MARKETING_EMAIL_REGISTRATION="true")
        scope = "Multi-company. Enable new company registration and existing signed-provider onboarding."
    keys = PRIVATE[:1] if mode == "FIXED" else PRIVATE[:2]
    for k in keys:
        if not env.get(k):
            require(env.get("MARKETING_EMAIL_ACCESS") != "true", "Restore missing keys from backup before continuing.")
            updates[k] = secrets.token_hex(32)
        else:
            require(len(env[k]) >= 43, "Existing key is too short. Restore " + k)
    if len(keys) == 2:
        require(len({updates.get(k) or env[k] for k in keys}) == 2, "Directory and signing keys must differ.")
    return updates, scope


def credentials(env, updates):
    sender = env.get("MARKETING_AUTH_FROM") or input("Verified SendGrid sender email: ").strip()
    require(re.fullmatch(r"[A-Za-z0-9._+%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", sender), "Invalid sender.")
    key = env.get("MARKETING_AUTH_SENDGRID_KEY") or getpass.getpass("Dedicated SendGrid Mail Send key (hidden): ")
    require(re.fullmatch(r"SG\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{32,}", key), "Check the SendGrid key format.")
    updates.update(MARKETING_AUTH_FROM=sender, MARKETING_AUTH_SENDGRID_KEY=key)


def render(original, updates):
    lines = original.splitlines()
    for k, value in updates.items():
        hits = [i for i, line in enumerate(lines) if re.match(r"^\s*(?:export\s+)?" + k + r"\s*=", line)]
        require(len(hits) <= 1, "Duplicate setting " + k)
        if hits:
            lines[hits[0]] = k + "=" + value
        else:
            lines.append(k + "=" + value)
    return "\n".join(lines) + "\n"


def install(value):
    with tempfile.NamedTemporaryFile(dir=ROOT, mode="w", delete=False) as tmp:
        tmp.write(value)
        tmp.flush()
        os.fsync(tmp.fileno())
    os.replace(tmp.name, ENV)


def flags():
    script = """fetch('http://127.0.0.1:3000/api/auth/email',{signal:AbortSignal.timeout(5000)})
      .then(r=>r.json()).then(v=>console.log(JSON.stringify([v.enabled,v.registration])))"""
    result = json.loads(compose("exec", "-T", "web", "node", "-e", script))
    require(isinstance(result, list) and len(result) == 2 and all(type(b) is bool for b in result),
            "Deploy the email-enabled web build first.")
    return result


def restart():
    compose("up", "-d", "--no-deps", "--pull", "never", "--no-build", "--wait",
            "--wait-timeout", "120", "api", "web")


def activate(original, updates, registration):
    candidate = render(original, updates)
    require(ENV.read_text() == original, "Configuration changed. Retry.")
    backup = ROOT / "backups"
    backup.mkdir(mode=0o700, exist_ok=True)
    require(not backup.is_symlink(), "Use a private local backups directory.")
    with tempfile.NamedTemporaryFile(dir=backup, prefix="before-email-", mode="w", delete=False) as out:
        out.write(original)
    print("Private rollback copy:", out.name)
    attempted = False
    try:
        install(candidate)
        effective = config()
        require(all(effective.get(k) == v for k, v in updates.items()), "Compose settings did not resolve correctly.")
        attempted = True
        restart()
        require(flags() == [True, registration], "Web configuration did not take effect.")
    except BaseException:
        install(original)
        print("Restored the previous pilot.env.", file=sys.stderr)
        if attempted:
            restart()
        raise


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--apply", action="store_true", help="Activate and restart API and web after checks")
    apply = args.parse_args().apply
    require(ENV.is_file() and not ENV.is_symlink(), "Run from the deployed pilot directory with pilot.env.")
    os.umask(0o077)
    with open(ROOT / "pilot.sh", "rb") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        original = ENV.read_text()
        env = config()
        updates, scope = plan(env)
        print(scope)
        print("Current [email access, registration]:", flags())
        sql = """SELECT c.relrowsecurity AND c.relforcerowsecurity
         AND has_table_privilege('marketing_runtime', c.oid, 'SELECT')
         AND has_table_privilege('marketing_runtime', c.oid, 'INSERT')
         AND has_table_privilege('marketing_runtime', c.oid, 'UPDATE')
         AND EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid='public."AuthSession"'::regclass
                     AND attname='passwordTokenDigest' AND NOT attisdropped)
         FROM pg_class c WHERE c.oid=to_regclass('public."PasswordCredential"')"""
        require(compose("exec", "-T", "postgres", "psql", "-XAt", "-U", "marketing_owner",
                        "-d", "marketing_os", "-c", sql) == "t", "Check the WF22 migration and runtime grants.")
        if not apply:
            print("Read-only check complete. Sender and key configured:",
                  bool(env.get("MARKETING_AUTH_FROM") and env.get("MARKETING_AUTH_SENDGRID_KEY")))
            return
        require(sys.stdin.isatty() and sys.stderr.isatty(), "Use an interactive server terminal.")
        credentials(env, updates)
        activate(original, updates, updates.get("MARKETING_EMAIL_REGISTRATION") == "true")
        print("Service checks passed. Back up pilot.env securely. Mail delivery still needs a mailbox test.")


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as exc:
        sys.exit(str(exc))
    except (OSError, ValueError, KeyError, EOFError, subprocess.TimeoutExpired):
        sys.exit("Could not complete activation. Check the pilot configuration and Docker services locally.")
