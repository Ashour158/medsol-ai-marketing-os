# Email registration and access (WF22, WF86, E47)

## Customer journey

An email-enabled workspace offers **Send a secure link** and **Sign in with password** alongside Microsoft sign-in. To start a new company, enter your email on the main sign-in screen. Open the private link within 15 minutes, enter a company name and choose **Create my company**. A password is optional. You land in Company setup as the first administrator. A later request for that mailbox opens the same workspace. The company name has no authority over any existing organization.

To join a company, its administrator first invites the exact address through Users and assigns its role. An existing member can copy the company sign-in link under Inbox → Sessions and share it with the invited colleague. The link identifies a workspace and grants no membership. Use that link for subsequent logins to this company. On a single-company installation the normal sign-in screen already selects that company. Expired or withdrawn invitations need a fresh invitation. The main multi-company sign-up screen always addresses a personal company, so use the company link to avoid creating a separate workspace.

To recover a password, request another private link and enter a new password on confirmation. Setting a password revokes prior sessions. A member with a fresh Microsoft session can also set a password in Sessions. If the company requires MFA, use the federated provider. Email access does not satisfy MFA. Keep a working federated administrator before enabling an MFA requirement.

## Activation by the deployment owner

Apply the Prisma migration and deploy matching API and web builds. This feature is off by default. Existing OIDC provider configuration remains installed. Email customers do not need a Microsoft account.

- Set `MARKETING_EMAIL_ACCESS=true` in both services. Configure the existing public HTTPS origin and trusted proxy. The pilot Caddy configuration overwrites X-Real-IP. Never expose the internal API directly.
- In the API only, supply a dedicated `MARKETING_EMAIL_ACCESS_SECRET` containing at least 32 random bytes encoded as hex or base64url. Rotation invalidates existing email links, workspace links and local sessions. Never reuse session or provider keys.
- Supply `MARKETING_AUTH_SENDGRID_KEY` with transactional send permission and a verified `MARKETING_AUTH_FROM` sender in the API secret store. Authorize this channel before enabling delivery. Test with a dedicated staging mailbox. Click tracking and open tracking are disabled. No marketing connector is activated.
- For existing companies set `MARKETING_EMAIL_TENANTS` to a comma-separated server-owned list of opted-in organization IDs. Keep federated-only tenants off this list. Fixed mode accepts only the configured organization. It cannot create new tenants.
- For new companies use an existing multi-tenant deployment with `MARKETING_TENANT_RESOLUTION_MODE=SIGNED_OIDC_CLAIM`, no bootstrap tenant or token, and both `MARKETING_SELF_SERVE_ONBOARDING_ENABLED=true` and `MARKETING_EMAIL_REGISTRATION=true`. This also enables the existing signed-provider onboarding policy. Configure a separate persistent random `MARKETING_EMAIL_DIRECTORY_KEY` in the API, backed up with the tenant database. It maps the normalized address to an isolated organization ID. Losing or changing it breaks that mapping. Migrate bindings before any directory key change.
- Registration currently supports one personal organization per normalized mailbox plus invited workspaces. Rate limits are per process. Review ingress limits and provision a shared limit before horizontal rollout.

## Acceptance and rollback

Test an empty workspace, an invited non-admin, wrong-tenant and expired links, session revocation, password recovery, MFA enforcement and a federated account. Verify restricted runtime RLS and no token exposure in responses or logs. To pause new registrations disable `MARKETING_EMAIL_REGISTRATION`. To disable all email access turn off `MARKETING_EMAIL_ACCESS` on both services and invalidate the proof signing key. Arrange alternate access for email-only members first. Keep the database migration and audit history.

## Pilot host activation helper

Run from the deployed repository on the Docker host using the account that manages the stack. The helper uses Python 3 and Docker Compose. Check the deployment without changing it first.

```sh
python3 infra/pilot/enable_email.py
```

The helper checks the running web endpoint, Compose secret isolation, the credential migration, forced row security and runtime grants. It reports the existing tenant mode without printing any secrets. It does not validate the sender with SendGrid or send mail.

Before activation, verify that the running images and local tags match the intended release, and that the organization permits email sign-in. Use a dedicated Mail Send API key and a verified sender. Allow a short service restart. Run the following in an interactive server terminal.

```sh
python3 infra/pilot/enable_email.py --apply
```

In fixed mode this opts in the configured company only. In signed multi-company mode it enables both email registration and signed first-administrator onboarding. It never changes tenant resolution or disables Microsoft sign-in. It reuses configured mail credentials or prompts for missing ones locally, generates missing signing material for initial activation, keeps a private rollback copy under `infra/pilot/backups/`, and restarts only the API and web services. It attempts to restore the previous configuration on failure. Protect the backup just like the active secrets. After success back up the **new** directory key separately. Verify delivery to an authorized test mailbox and confirm the existing Microsoft sign-in still works.
