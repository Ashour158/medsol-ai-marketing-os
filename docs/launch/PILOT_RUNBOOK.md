# Pilot runbook (K4) — deploy, operate, back up, roll back

**Scope:** one company per deployment (FIXED tenant mode) on any Linux server with Docker, behind automatic HTTPS. External effects (posting, sending, ad spend) stay disabled in the images. Rehearsal evidence is at the end of this document.

## Quick start (one command)
On a fresh Ubuntu server, after the Entra app registration (section 2):
```bash
git clone https://github.com/Ashour158/medsol-ai-marketing-os.git /opt/marketing-os
sudo bash /opt/marketing-os/infra/pilot/setup.sh          # asks six questions, builds, starts, provisions the first admin
sudo bash /opt/marketing-os/infra/pilot/setup-backups.sh  # daily backup + weekly restore check
```
The sections below explain each step for manual setups.

## 0. Constraints to know before you start
- **One Microsoft Entra directory per deployment.** Sign-in accepts users of the configured Entra tenant only (subject `entra:<tenant>:<object-id>`). People from another company can sign in only if you add them as **guests** in this directory, or if that company gets its own deployment.
- **Several companies in one deployment** needs `MARKETING_TENANT_RESOLUTION_MODE=SIGNED_OIDC_CLAIM` plus an Entra claims-mapping policy that puts a `marketing_org_id` claim in the access token. That is an Entra-admin task and is not part of the 5-day pilot.
- Users are **pre-provisioned** (step 4). Nobody can self-register.

## 1. Server
- Ubuntu 22.04/24.04, 2 vCPU, 4 GB RAM, 40 GB disk, Docker Engine + Compose plugin.
- DNS: an `A` record for the pilot domain pointing to the server. Open ports 80 and 443 only.

## 2. Microsoft Entra app registration (Entra admin, ~15 minutes)
1. **App registrations → New registration**:
   - name "Marketing OS (pilot)";
   - single tenant;
   - redirect URI (Web) `https://<PILOT_DOMAIN>/api/auth/callback`.
2. **Certificates & secrets → New client secret.** Copy the value into `MARKETING_ENTRA_CLIENT_SECRET`.
3. **Expose an API:**
   - set the Application ID URI to `api://<client-id>`;
   - add the scope `marketing.access` (admins and users can consent);
   - use the full scope string as `MARKETING_ENTRA_API_SCOPE`.
4. **API permissions:**
   - add the delegated permission for that scope (My APIs);
   - **Grant admin consent**.
5. **Manifest:** set `"accessTokenAcceptedVersion": 2`, so tokens use the `.../v2.0` issuer and the client ID as audience.
6. Note the **Directory (tenant) ID** and **Application (client) ID**.
7. **Token claims (needed for invited users to sign in):** under **Token configuration → Add optional claim**, add `email` and `xms_edov` to both the **ID** and **Access** tokens. Every user you invite must also have the **Email** property set in Entra (Users → user → Edit properties). Without both, sign-in for an invited person fails with "account not recognised".
8. For each pilot user, copy their **Object ID** (Entra → Users → user → Overview) into `pilot-tenants.json`.

Verify these screens in your own tenant: Microsoft occasionally renames them.

## 3. Configure and start
```bash
git clone <repo> && cd <repo>/infra/pilot
cp pilot.env.example pilot.env && chmod 600 pilot.env     # fill every REQUIRED value
cp pilot-tenants.example.json pilot-tenants.json          # companies, first users, AI budget
./build.sh                                                # builds hardened api/web images (~5-10 min)
./pilot.sh up -d                                          # postgres → migrate → runtime role → api → web → https proxy
./pilot.sh ps                                             # api and web must be "healthy"
curl -s https://<PILOT_DOMAIN>/api/health                 # {"status":"ready",...}
```
Persistent data: `pilot_pg` (database), `pilot_documents` (encrypted document vault and rendered media
at `/data/documents`, owned by the api user 65532; `setup.sh` re-applies that ownership on every run) and
`pilot_caddy` (certificates). `backup.sh` (section 6) saves both the database and a `documents-*.tar.gz` archive of `pilot_documents`; restoring documents also needs `MARKETING_DOC_STORAGE_KEY`.

What runs in the pilot:
- **Incident monitor: on** (`MARKETING_INCIDENT_MONITOR_ENABLED=true`). It opens internal incidents and in-app
  notifications only; external alert delivery (incident webhook) stays **off**.
- **Video rendering (Motion Studio): off.** The image ships no Chromium and the motion render worker is not
  enabled, so motion/video renders are unavailable in the pilot and fail with "No Chromium found on the
  server". Image renders and video trims (ffmpeg) work. Enabling it needs an operator-provided Chromium
  (`MARKETING_CHROMIUM_PATH`) and `MARKETING_MOTION_WORKER_ENABLED=true`; that decision is deferred.

Startup order is enforced by health checks:
- Migrations run as the database **owner**.
- Then `db/runtime-role.sql` (re)creates `marketing_runtime`: `NOSUPERUSER`, `NOBYPASSRLS`, table DML only.
- The API refuses to report ready if it connects with a privileged role.

## 4. Provision companies, first users and AI budget
```bash
./pilot.sh run --rm provision
```
- Idempotent.
- Never changes an existing user's role or Entra binding; it reports differences as `driftWarnings`.
- Every creation is audited (`PILOT_*` audit actions).
- Change roles afterwards in the app (Users & roles, audited).

## 5. Turn on real AI drafting (optional)
In `pilot.env`:
- set `MARKETING_MODEL_PROVIDER`;
- add the provider key and model;
- add the reviewed per-token prices (see `AI_DRAFTING_SETUP.md`).

Then run `./pilot.sh up -d api`. Each company's monthly cap is `aiMonthlyBudgetUsd` in `pilot-tenants.json` (re-run provisioning to change it).

## 6. Backups (daily) and restore check (weekly)
```bash
# crontab -e (as the deploy user)
15 2 * * *  /path/infra/pilot/backup.sh          >> /var/log/marketing-backup.log 2>&1
45 2 * * 0  /path/infra/pilot/restore-verify.sh  >> /var/log/marketing-backup.log 2>&1
```
Backups go to `infra/pilot/backups/`. The last 14 are kept, each with a SHA-256 checksum. **Copy them off the server** (object storage or another host), because a backup on the same disk is not a backup.

`restore-verify.sh` restores the newest dump into a scratch database and checks:
- the migration history matches live exactly;
- no table has more rows than live;
- the FORCE RLS table count.

It never touches the live database.

**Backups are encrypted at rest** (AES-256) with `/etc/marketing-backup.key`, created by `setup-backups.sh`. Keep a copy of that key in a password manager, never beside the backups: without it they cannot be restored, and `backup.sh` refuses to run without it or with the key inside `backups/`.

**Real restore (disaster):**
```bash
./pilot.sh stop api web
./pilot.sh exec -T postgres dropdb -U marketing_owner marketing_os
./pilot.sh exec -T postgres createdb -U marketing_owner marketing_os
./pilot.sh exec -T postgres pg_restore -U marketing_owner -d marketing_os --no-owner --exit-on-error < <(openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass file:/etc/marketing-backup.key < backups/<file>.dump.enc)
./pilot.sh up -d db-roles
./pilot.sh up -d
```

## 7. Upgrade and rollback
- **Upgrade:**
  1. `git pull`
  2. `./backup.sh`
  3. `./build.sh`
  4. `./pilot.sh up -d`

  Migrations are additive (expand/contract), so a new image runs on the migrated schema.
- **Roll back the app:**
  1. Retag the previous image: `docker tag marketing-os-pilot-api:<previous-sha> marketing-os-pilot-api:local` (same for web).
  2. `./pilot.sh up -d api web`.
- **Confirm what is running:** `curl -s https://<domain>/api/health | jq -r .commit` prints the full commit the web image was built from. `unknown` means the image was built without `GIT_SHA`, so the running code cannot be matched to a commit; rebuild with `./build.sh` rather than guessing.
- **Roll back the data** only by restoring the pre-upgrade backup (section 6). There are no down-migrations.
- **Emergency stop:** `./pilot.sh stop api web` stops all activity immediately. The data stays intact.

## 8. Daily operations checklist
- [ ] `./pilot.sh ps`: all services healthy.
- [ ] `curl -s https://<domain>/api/health`: `status` is `ready` and `commit` is the release you intended to deploy.
- [ ] Backup log shows today's dump; weekly restore check says `RESTORE VERIFIED`.
- [ ] Inbox: no unacknowledged CRITICAL incidents.
- [ ] AI usage report: spend within budget.

## 9. Go / no-go (Day 5)
| Gate | Evidence |
|---|---|
| Stack starts from scratch with health gates | Rehearsal below |
| App DB role cannot bypass tenant isolation | `restrictedRoleVerified:true`; `marketing_runtime` rolsuper=f, rolbypassrls=f |
| Provisioning idempotent, audited, never rebinds identities | Rehearsal below |
| Backup + verified restore | Rehearsal below |
| Data survives full restart | Rehearsal below |
| Named launch journeys (admin, manager, viewer, cross-tenant) on the integrated real stack | K5 acceptance: 4/4 passed on 29 Nov (production Next, compiled Nest, NON-BYPASSRLS PostgreSQL, signed disposable identities); now a CI step |
| Real Entra sign-in by a pilot admin | **Pending: needs your Entra app (section 2)** |
| C1 roles/rules, C2 dashboards, C3 settings merged and green in CI | Merged into PR #202 (29 Nov) and validated on a fresh database; CI on the merge pending; C4 hardening in progress |
| External effects disabled | Image env `MARKETING_EXTERNAL_EFFECTS_ENABLED=false` (checked) |

## Rehearsal evidence (28 Nov 2026, this repository at the K4 commit)
Docker 29.9.3 in the build container. Images were built from `infra/staging/Dockerfile`, with these rehearsal-only adjustments, needed because the build sandbox's proxy blocks Debian mirrors and plain HTTP:
- Ubuntu as the build base, with Node copied from the same pinned `node@sha256:be97…` image;
- HTTPS apt mirrors;
- the proxy CA.

The committed Dockerfile is unchanged and is built by CI. Results:
- **Images:** both run as user `65532:65532`; `MARKETING_EXTERNAL_EFFECTS_ENABLED=false`; `dist/pilot-provision.js` and the Prisma CLI present.
- **Startup:** `./pilot.sh up -d` → migrations "All migrations have been successfully applied" → `marketing_runtime` with rolsuper=f and rolbypassrls=f → API readyz `{"database":"reachable","restrictedRoleVerified":true}` → web healthy → Caddy HTTPS.
- **HTTP behaviour:**
  - `https://localhost/app/home` 200;
  - `http://` returns 308 to `https://`;
  - HSTS, `nosniff` and `X-Frame-Options: DENY` present;
  - unauthenticated `/api/marketing/me` 401;
  - API port not exposed on the host.
- **Provisioning:**
  - run 1 created 1 organization, 3 users (`entra:<tenant>:<oid>` subjects) and a $50 budget, with 5 audit events;
  - run 2 changed nothing;
  - run 3 (role changed in config) reported a drift warning and left the database unchanged.
- **Backup:** 440 KB dump with checksum. `restore-verify.sh`: 68/68 migrations; Organization, User, AuditEvent and other tables match; 55 FORCE RLS tables in the restored copy; `RESTORE VERIFIED`.
- **Restart:** full `down`/`up -d`; health ready again; 3 users intact.
- **Background work under the restricted role:** notification sweep ran as `marketing_runtime` (bypassRls=false) with no errors; brain dispatcher started.
- **Not rehearsed here:** real Entra sign-in (needs your app registration), real AI provider calls (needs a key), and off-server backup copy.
