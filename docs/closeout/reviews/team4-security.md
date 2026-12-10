# Team 4 security review: Medsol AI Marketing OS

Scope: owner-authorised security test of the owner's own application, local and disposable only.
Commit under test: `c952e8c6` (main, Round 11 / automation rules). Date: 2026-12-09.
Method: real stack stood up locally (PostgreSQL 16, NestJS API with the restricted non-BYPASSRLS `sec_runtime` role, production-built Next BFF, a local signed-JWKS identity provider on 127.0.0.1). All 698 mapped API routes were swept per role. Exploit probe scripts were run against the stack. No remote host was contacted and no product source was modified.
Status labels: **CONFIRMED** = reproduced on the running stack or the local database. **CODE-ONLY** = established by reading code, not executed. **SUSPECTED** = plausible but not proven here.
All identifiers, tokens and keys below are disposable local fixtures and are redacted or omitted.

## 1. Executive summary

The platform's core controls held up under active attack:
- Tenant isolation: 174 of 177 tables have `ENABLE` + `FORCE ROW LEVEL SECURITY` (the other three are listed in 3.3). Cross-tenant reads and writes by ID, body or header all failed.
- Authentication: forged, tampered and alg-confusion tokens were refused.
- Maker≠checker: held for every object type tested.
- BFF: Origin checks and the route allowlist held.
- External effects: unreachable by default.

Nothing here rates Critical or High. The weaknesses are mostly defence-in-depth:
- one confirmed authorization gap in the new automation-rules engine;
- a document-parser memory-amplification DoS;
- a detection and logging gap;
- an ungated `Organization` table;
- several infrastructure hardening items.

## 2. Threat model summary

| Asset | Threat actor | Primary attack paths considered | Result |
|---|---|---|---|
| Tenant data (177 tables) | Malicious tenant admin or user; compromised user token | ID or body or header tenant injection; RLS bypass; role escalation | Contained. RLS plus a server-side tenant id from the verified token. |
| Identity or sessions | External attacker; stolen token | JWT forgery; session replay; invitation takeover; onboarding hijack | Contained. |
| Approval integrity | Insider (maker) | Self-approval; `approverUserId` spoof; NULL-requester | Contained. One residual item (F-12). |
| Audit trail | Insider; compromised app | Edit, delete or forge; SYSTEM impersonation | App role cannot edit or delete. Forging needs app compromise. No tamper-evidence (F-11). |
| External effects (post, send, spend) | Any | Bypass of the 5-gate connector check | Contained. |
| Availability | Authenticated user; anonymous | Document bombs; floods | Weak (F-03, F-09). |
| Host or container | Attacker with RCE in the API | Container escape, key theft | Hardened containers; some gaps (F-08, F-10, F-13). |

Trust boundaries:
- Browser to Caddy to Next BFF to Nest API to Postgres.
- The IdP is trusted for the signed `marketing_org_id` claim (SIGNED_OIDC_CLAIM mode). A compromised or misconfigured IdP is therefore tenant-takeover capable by design. The onboarding path refuses already-existing tenant ids (tested).

## 3. Findings

### F-01 Automation rule output bypasses the source event's audience permission (Medium, CVSS 4.9, AV:N/AC:L/PR:H/UI:N/S:U/C:L/I:N/A:N). CWE-863 / CWE-200. **CONFIRMED**
- Location:
  - `apps/api/src/automation-rules.service.ts:17-22` (`checkRecipients` checks only "active user of this tenant")
  - `apps/api/src/automation-rules.service.ts:41-42` (copies the source event's title, body, link and sourceId into the output)
  - `apps/api/src/notification.service.ts:253` (`materialize` filters `userIds` audiences by tenant membership only, not by the event type's permission)
- Contrast: the cadence path at `notification.service.ts:196` filters `sig.userIds` by permission. The automation path lacks the same filter.
- PoC (local):
  1. Seed a pending `BUDGET` approval.
  2. As admin, create a rule `when:'approval.requested'`, `then:{kind:'NOTIFY',userIds:[<viewer>]}`.
  3. Submit it as admin; approve as a second admin.
  4. The viewer fails `GET /marketing/approvals/pending` (403).
  5. After the next sweep, `GET /marketing/notifications` as the viewer returns the `automation.rule_fired` notification with title "Approval needed: BUDGET", the body, the link and the source id.
- Impact: a rules manager plus a second admin can disclose the existence and metadata of events meant for restricted audiences to any tenant user. Restricted events include `safety.signal`, which is titled "Restricted safety review" and routed on purpose to safety specialists only. No cross-tenant exposure.
- Fix: in `materialize`, intersect automation recipients with holders of the source event's required permission.
- Rejected at creation:
  - cross-tenant recipients (400);
  - non-NOTIFY actions (400);
  - `automation.rule_fired` as a trigger (400).

Automation-rule controls, as tested:
- No cross-tenant notify. Recipient ids are validated inside the tenant transaction under RLS.
- Loop-safe. Rule output cannot trigger rules, and the firing key is unique per rule and event.
- Capped. `hourlyCap` is 1 to 100 per rule, per hour.
- Maker≠checker. Self-approval returns 403, and an orgB admin gets 404.
- Internal only. `externalEffectsAuthorized:false` on every response.
- Residual: no tenant-wide cap on active rules or fan-out (200 rules x 100/hr x (20 users + permission audience)). Rules above 200 ACTIVE are silently ignored (`take:200`). Low.

### F-02 `Organization` table has no RLS; the runtime role can read, update and delete every tenant's row (Medium, CVSS 5.3). CWE-284 / CWE-639. **CONFIRMED (DB level)**
- Location: `prisma/schema.prisma:48` (model `Organization`) and the migrations. `MarketingWorkerHeartbeat` is also ungated but holds no tenant data.
- PoC: connect as `sec_runtime` with `app.marketing_tenant_id=orgA` set: `UPDATE "Organization" SET name='x' WHERE id='orgB'` returns `UPDATE 1`. With no tenant set, `SELECT id,name FROM "Organization"` returns every tenant.
- Impact:
  - any SQL-level compromise (the app has no known SQLi) can enumerate all tenants;
  - it can also rename or delete other tenants' org rows (FK-restricted, but still a tamper and DoS vector).
- Fix: enable RLS on `Organization` with `id = current tenant`, and move the cross-tenant sweeps (`sweepAll`, erasure) to a dedicated narrow role or a SECURITY DEFINER function. Add `Organization` to the census with an explicit allowlist exception rather than silent exclusion.

### F-03 Document extraction memory amplification, DoS (Medium, CVSS 6.5, AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:H). CWE-409. **CONFIRMED (amplification), crash not forced**
- Location: `apps/api/src/media-render.ts:248` (mammoth `extractRawText` on an attacker-supplied buffer) and `:227` (pdfjs); invoked from `y2-admin-operations.ts:320`.
- Cause: no decompressed-size, page-count, timeout or worker isolation. The 10 MB upload cap bounds only the compressed size.
- PoC: upload a DOCX of 714 KB compressed that expands to 700 MB of XML, then call `POST /marketing/knowledge/documents/vault/:id/ingest`. The process RSS peaked at about 1.6 GB, with a 500 and a 2.2 s stall. A 205 KB file expanded to 200 MB gave about 1.0 GB RSS. The ratio is about 2,200x RSS per compressed byte.
- Impact: a user with `knowledge:manage` (ADMIN-level) can OOM-kill the API process. In the pilot compose the API also runs the brain worker and has no `mem_limit`.
- Fix:
  - Pre-scan the ZIP central directory for uncompressed size (<= 50 MB) and entry count.
  - Cap pdfjs page count.
  - Run extraction in a child process or worker with a memory limit and a timeout.
  - Set container `mem_limit`.

### F-04 Security-event detection gap (Medium, CVSS 4.0). CWE-778. **CONFIRMED**
- Location: `apps/api/src/request-telemetry.ts` and the `BootstrapAuthGuard`.
- Observed: `request_completed` logs only requestId, tenantId, method, status and duration. There is no route, user id, client address or failure reason.
- Observed: 401, 403 and 429 outcomes are not audited. `AuditEvent` has 0 denied-access rows after hundreds of denials.
- Impact: a token-replay, enumeration or privilege-probing campaign leaves no usable trail. Incident reconstruction is impossible for reads.
- Fix: log route template, user id, client IP (trusted header only), and a reason code for 401, 403 and 429. Emit a throttled AuditEvent for repeated denials. Alert on bursts.

### F-05 Detection or integrity: audit log is append-only for the app role but not tamper-evident (Low, CVSS 3.1). CWE-778 / CWE-345. **CONFIRMED (append-only), CODE-ONLY (no chain)**
- PoC: as `sec_runtime`, `UPDATE` and `DELETE` on `AuditEvent` affect 0 rows (no matching policy). `INSERT` with any `actorType` or `actorId` is accepted, so a compromised app role can forge SYSTEM events.
- API code derives all actor fields server-side. No API accepts `actorType` or `actorId` from input (reviewed; `approverUserId` is checked equal to the authenticated user). SYSTEM impersonation via HTTP was not possible.
- Impact: the owner or a DBA can alter history undetected.
- Fix: per-tenant hash chain (`prevHash`), periodic signed checkpoints exported off-host, and a `BEFORE INSERT` trigger that rejects `actorType='SYSTEM'` from the request role.

### F-06 Unauthenticated traffic is not rate-limited at the API or the proxy (Low, CVSS 3.7). CWE-770. **CONFIRMED**
- PoC: 400 anonymous requests to `/public/links/<code>/form` and 600 invalid-bearer requests to `/marketing/me` returned 404 and 401 with no 429. Authenticated limiting works (240/min per user, 429 observed).
- The Caddyfile has no rate limiting. The in-process limiter is per-process unless `SharedRequestRateLimiter` is wired.
- Fix: add `rate_limit` at Caddy for `/api/auth/*`, `/api/lead/*`, `/l/*`, `/webhooks/*`.
- Related, **SUSPECTED**: `apps/web/src/lib/tracking-links.ts:27` `clientKey` trusts the leftmost client-supplied `X-Forwarded-For` for the per-address lead-form key. Caddy overwrites it for untrusted clients by default, so this is safe in the pilot topology only. Prefer `x-real-ip`, as the BFF does elsewhere.

### F-07 Robustness: unsupported bodies return 500 (Low, CVSS 3.1). CWE-755 / CWE-209. **CONFIRMED**
- PoC: `Content-Type: text/plain` or `application/x-www-form-urlencoded` bodies, and deeply nested JSON (5000 levels), return 500 with a generic body.
- An oversize body returns 403 "Marketing request too large" rather than 413 (`apps/api/src/main.ts:41` throws a plain `Error`).
- Fix: global exception filter mapping body-parser errors to 400, 413 or 415.

### F-08 Chromium launched with `--no-sandbox` (Low, defence in depth). CWE-1188. **CODE-ONLY**
- Location: `apps/api/src/cdp-chromium.ts:34`.
- Mitigations seen: `--host-resolver-rules=MAP * ~NOTFOUND`, Fetch interception that allows only `data:` URLs, and offline rendering from escaped structured fields. Container `cap_drop ALL` and read-only root also apply.
- The pilot image ships no Chromium, so exposure applies only where an operator mounts one.
- Fix: run unprivileged with a seccomp profile or user namespaces instead of `--no-sandbox`.

### F-09 CSP allows `'unsafe-inline'` scripts (Low, CVSS 3.1). CWE-693. **CONFIRMED**
- Location: `apps/web/next.config.ts:10` and `infra/pilot/Caddyfile:10`.
- Impact: any future HTML-injection bug would become script execution. No such bug was found: React escaping holds, there is no `dangerouslySetInnerHTML` or `innerHTML` use, and `javascript:` href vectors were blocked by https-only URL validation.
- Fix: nonce-based CSP via Next middleware.

### F-10 Backups are unencrypted and co-located with their key (Low to Medium, CVSS 4.4). CWE-311 / CWE-312. **CODE-ONLY**
- Location: `infra/pilot/backup.sh` (plain `pg_dump` plus a tarball in `./backups`, mode 700, no offsite copy). `MARKETING_DOC_STORAGE_KEY` sits in `pilot.env` (mode 600) on the same host.
- Impact: host compromise yields the full tenant data set and the key together.
- Fix: encrypt dumps (age or gpg to an offline key), ship off-host, and keep the storage key in a secret manager rather than beside the data.

### F-11 Free-text fields accept bidi controls, zero-width characters and raw HTML (Low, CVSS 3.1). CWE-176 / CWE-451. **CONFIRMED**
- PoC: an objective `name` containing U+202E, `<img onerror>` and `=HYPERLINK(...)` is stored verbatim (201). Onboarding `companyName` also accepts `<script>` and RLO.
- `hasUnsafeTextCharacters` exists and is used for emails and role names (`tenant-role-policy.service.ts:220,310`) but is not applied to objective, campaign or company names. Localized layered designs reject bidi controls, but only when `locale` is set (`offline-layered-design.ts`).
- Impact: reviewer spoofing (Trojan-Source style) in approval screens. The UI escapes HTML, so there is no XSS. CSV exports neutralise `= + - @ tab CR` (`report-catalog.ts:57`), but not a leading newline.
- Fix: apply `hasUnsafeTextCharacters` to all display-name fields. Also neutralise `\n` plus formula characters in `csvCell`.

### F-12 Approvals with `requestedBy = NULL` have no maker to exclude (Info). CWE-841. **CONFIRMED**
- PoC: a pending approval with NULL `requestedBy` was approved by an admin (201). All non-null requesters were blocked from self-approval, and the `approverUserId` spoof was blocked.
- Impact: only if some code path creates a human-submitted approval without a requester. All reviewed paths set it.
- Fix: make `requestedBy` NOT NULL for non-AGENT authority, or refuse to decide a NULL-requester approval.

### F-13 Pilot compose hardening gaps (Low). CWE-250 / CWE-1188. **CODE-ONLY**
- Location: `infra/pilot/compose.yml`.
  - The `&hardening` anchor (`read_only`, `cap_drop ALL`, `no-new-privileges`) is applied to the `migrate`, `api`, `web` and `provision` services only. The `proxy` (Caddy) and `postgres` services lack it.
  - `web` and `api` get all of `pilot.env` and then blank selected secrets by name. A deny-list of blanked variables is fragile: any new secret added to `pilot.env` leaks into the web container by default.
  - No `mem_limit` or `pids_limit` on any service, which compounds F-03.
- Positives: non-root UID 65532, internal network for the DB, pinned image digests, `MARKETING_*_ENABLED=false` baked into the image.
- Fix: use per-service env files or explicit `environment` allowlists. Apply the hardening anchor to Caddy (cap `NET_BIND_SERVICE` only). Add resource limits.

### F-14 Dev `infra/docker-compose.yml` publishes Postgres, Redis and Kafka on all interfaces with default credentials (Low, dev only). CWE-1188. **CODE-ONLY**
- Location: `infra/docker-compose.yml:8,12,15`: `5432:5432` with `medsol/medsol`, Redis without auth, Kafka `PLAINTEXT`. Bind to `127.0.0.1`.

### F-15 CI supply chain and information-disclosure nits (Low / Info). **CONFIRMED / CODE-ONLY**
- `.github/workflows/ci.yml` pins actions to mutable tags (`@v4`; third-party `anchore/sbom-action@v0`, line 546). Pin to commit SHAs.
- The API sends `X-Powered-By: Express` and `/health` returns the service version anonymously. No HSTS is emitted by Next itself; Caddy supplies it.
- Entra mode additionally accepts `email_verified:true` for invitation binding (`oidc-identity.ts:58`). That claim is not normally issued by Entra, but accepting only `xms_edov` there would be stricter. **SUSPECTED** (depends on the IdP configuration).
- Dependency audit: `pnpm audit` needs the registry and was not run (network blocked). `dependency-audit-allowlist.json` is empty (good). The lockfile pins recent versions. `pdf-lib@1.17.1` is unmaintained. CI runs a real audit and SBOM job. Run it before release.

## 4. Control-by-control pass or fail

| # | Control | Result | Evidence |
|---|---|---|---|
| 1 | Tenant id only from verified identity | PASS | body `organizationId`, `x-organization-id` and sealed-cookie org mismatch all returned 403; guard overwrites the header after verification |
| 2 | FORCE RLS on all tenant tables (census) | PASS | 174 of 174 tables with `organizationId` are forced, with policies on `app.marketing_tenant_id` (3 intentional exceptions, see F-02) |
| 3 | RLS policies sound | PASS | no write policy lacks `WITH CHECK` except 1 UPDATE deny; no stray policy; delegated read only via `AgencyGrant` |
| 4 | Runtime role least privilege | PASS | NOSUPERUSER, NOBYPASSRLS, NOCREATEROLE, no DDL, no TRUNCATE |
| 5 | Organization table gated | **FAIL** | F-02 |
| 6 | Cross-tenant IDOR (GET by ID) | PASS | 3,660 requests with 439 harvested orgA ids from an orgB session: 0 leaks |
| 7 | Cross-tenant writes | PASS | approval decide, rule action, role change, invite brandIds all 404 or 403 |
| 8 | Every route in `permissionForMarketingRoute` | PASS | 688 routes swept; unknown or odd paths fail closed with 403 |
| 9 | Path normalisation bypass | PASS | case, trailing slash, `//`, `%2f`, `;`, `..` variants: no privilege gain |
| 10 | Role privilege escalation | PASS | creator or viewer self-escalation 403; admin self-demotion or disable blocked; role keys validated; mass-assignment fields ignored |
| 11 | Maker≠checker | PASS | self-approve blocked for BUDGET, CAMPAIGN, PUBLICATION, EMAIL_SEND, PRICE_OFFER; approverUserId spoof blocked; rules engine blocks submitter approving |
| 12 | Maker≠checker with NULL requester | PARTIAL | F-12 |
| 13 | JWT verification | PASS | none, HS256 confusion, tampered payload, wrong aud, iss or tid, expired, missing scope, `jku` header: all refused |
| 14 | Session binding and revocation | PASS | cross-user session id, revoked session, malformed id refused; session lifetime capped at 1 h |
| 15 | Invitation or onboarding takeover | PASS | existing-tenant claim 409; unverified email 403; second claimant 409 |
| 16 | BFF CSRF or origin | PASS | missing, foreign or `null` Origin gives 403 on POST; PUT and DELETE give 405 |
| 17 | BFF allowlist and traversal | PASS | unknown route 404; encoded or dotted segments rejected or normalised with no bypass |
| 18 | BFF header trust | PASS | client `authorization`, `x-organization-id` and `x-marketing-session-id` ignored |
| 19 | Cookies | PASS (CODE-ONLY) | `__Host-`, HttpOnly, Secure, SameSite=Lax, JWE A256GCM; Secure dropped only for http://localhost |
| 20 | OIDC redirect or `auth_error` handling | PASS | `returnTo` allowlist regex, `auth_error` `[a-z_]` only, fixed origin; PKCE, state and nonce present (CODE-ONLY) |
| 21 | SQL injection | PASS | parameterised Prisma, raw SQL parameterised; path and query probes inert |
| 22 | SSRF | PASS | 3 outbound `fetch` sites, exact-host HTTPS, `redirect:'error'`, no user-supplied URLs fetched |
| 23 | Path traversal in file stores | PASS | random UUID keys, `O_NOFOLLOW`, AES-GCM with AAD |
| 24 | XSS or HTML injection | PASS (with F-11, F-09) | no `dangerouslySetInnerHTML`; server renderers escape and allowlist attributes; `javascript:` blocked |
| 25 | CSV or formula injection | PASS (minor) | `csvCell` guards `= + - @ tab CR`; leading newline not covered |
| 26 | Prototype pollution | PASS | `__proto__` and `constructor` payloads: `Object.prototype` unpolluted |
| 27 | ReDoS | PASS | no user-controlled regex; rule conditions use `includes` |
| 28 | Oversize payload | PASS (F-07) | 1.5 MB cap enforced at BFF and API (status code wrong at the API) |
| 29 | Document-parser resource limits | **FAIL** | F-03 |
| 30 | Authenticated rate limit | PASS | 240/min per user, 429 plus `Retry-After` |
| 31 | Unauthenticated rate limit | **FAIL** | F-06 |
| 32 | Secrets in repo or history | PASS | 1,133 commits scanned: only documented disposable CI fixtures; no keys or tokens |
| 33 | Secrets in settings, logs, audit | PASS | settings are an allowlist of keys; no bearer or email in logs |
| 34 | Audit append-only | PASS | UPDATE and DELETE denied at RLS for the app role |
| 35 | Audit tamper-evidence or denial logging | **FAIL** | F-04, F-05 |
| 36 | Automation: cross-tenant notify, loop, cap | PASS | see F-01 |
| 37 | Automation: audience permission | **FAIL** | F-01 |
| 38 | No external effects | PASS | 5-gate `liveConnectorDecision` fails closed (env, operator list, credential, company stop, company allow). All outbound sites call it. Image bakes every effect flag to `false`. Onboarding refused unless enabled |
| 39 | Container hardening | PARTIAL | F-13 |
| 40 | Edge headers (CSP, HSTS, XFO, nosniff) | PARTIAL | present, but `'unsafe-inline'` scripts (F-09) |
| 41 | Dependencies or SBOM | NOT RUN | audit needs registry; pipeline exists |

## 5. Top 10 fixes (ranked)

1. **F-01** Intersect automation recipients with the source event's required permission in `materialize`.
2. **F-03** Bound decompressed size and page counts, and run extraction in a memory-limited worker. Add container `mem_limit`.
3. **F-02** Put RLS on `Organization`, and move cross-tenant sweeps to a dedicated role or SECURITY DEFINER function.
4. **F-04** Log route, user, IP and reason for 401, 403 and 429. Audit repeated denials. Alert.
5. **F-06** Add Caddy rate limits for unauthenticated routes. Use a trusted client-IP header for the lead key.
6. **F-10** Encrypt backups and ship them off-host. Move the doc-storage key into a secret manager.
7. **F-13** Apply container hardening to Caddy and Postgres. Replace the blank-list env pattern with allowlists. Add resource limits.
8. **F-05** Add a per-tenant audit hash chain with off-host checkpoints. Reject request-role SYSTEM inserts.
9. **F-11** Apply `hasUnsafeTextCharacters` to all display-name fields. Harden `csvCell` for newlines.
10. **F-09 / F-07 / F-15** Nonce-based CSP, a global exception filter (400, 413, 415), pin CI actions to SHAs, and restrict Entra `email_verified` to `xms_edov`.

## 6. Reproduction notes

- Environment: PG16 database `sec_team4`, owner role `sec_owner`, runtime role `sec_runtime` (NOSUPERUSER, NOBYPASSRLS), API on :3901, BFF on :3902, local JWKS on :3925. All run from the worktree.
- Probe scripts are in the session scratchpad `t4/` directory: `t02-matrix`, `t03` to `t14`, plus the SQL RLS checks.
- Product source was not modified.
- Process note: the API restarts were done with `pkill -f "node dist/main.js"`, which is not scoped to this review's process. Sibling reviews' API processes (other worktrees) may have been terminated as a side effect. Re-start them if they were mid-run.
