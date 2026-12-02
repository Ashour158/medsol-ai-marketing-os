# Live connectors — operator runbook (E16)

Real provider adapters exist behind the simulation and are **switched off** by default. Nothing in this
repository, its tests or CI makes a real provider call. This runbook is for the server operator and the
company administrator who decide to turn one on.

## The five conditions

A connector calls its provider only when **all** of these hold (`liveConnectorDecision` in
`packages/contracts/src/live-connectors.ts`; enforced by `connectorRequest` in
`apps/api/src/connectors/live-connector-transport.ts`):

| # | Condition | Who controls it | Where |
|---|-----------|-----------------|-------|
| 1 | Deployment allows external effects | Server operator | `MARKETING_EXTERNAL_EFFECTS_ENABLED=true` |
| 2 | Operator enabled this connector | Server operator | `MARKETING_LIVE_CONNECTORS` lists its id |
| 3 | Credential configured on the server (16+ chars) | Server operator | the connector's credential env var |
| 4 | Company global stop is off | Company administrator | Settings → Safety → `features.killSwitchExternalEffects` = off |
| 5 | Company allowed this connector | Company administrator | Settings → Safety → `integrations.liveConnectors` |

Status for every connector (Off / Ready / Live, with plain reasons) is shown in the workspace
(Connections center and Settings → Integration inventory → "Live connectors"), served by
`GET /marketing/integrations/live-connectors`. It never returns a credential, only whether one is set.

Live write effects still pass every existing gate: approval, maker ≠ checker, consent and suppression,
idempotency and audit. A provider "accepted" response is not verified delivery.

## Environment variables (api container only)

Set in `infra/pilot/pilot.env`; `compose.yml` blanks them for every other service.

| Connector id | Effect | Credential env | Hosts |
|---|---|---|---|
| `analytics.ga4` | Read | `MARKETING_CONNECTOR_GA4_TOKEN` | analyticsdata.googleapis.com |
| `crm.hubspot` | Read | `MARKETING_CONNECTOR_HUBSPOT_TOKEN` | api.hubapi.com |
| `ads.google` | Read | `MARKETING_CONNECTOR_GOOGLE_ADS_TOKEN` | googleads.googleapis.com |
| `ads.meta` | Read | `MARKETING_CONNECTOR_META_ADS_TOKEN` | graph.facebook.com |
| `listening.meta` | Read | `MARKETING_CONNECTOR_META_TOKEN` | graph.facebook.com |
| `email.sendgrid` | Write | `MARKETING_CONNECTOR_SENDGRID_KEY` | api.sendgrid.com |
| `email.mailgun` | Write | `MARKETING_CONNECTOR_MAILGUN_KEY` | api.mailgun.net, api.eu.mailgun.net |
| `social.meta` | Write | `MARKETING_CONNECTOR_META_TOKEN` | graph.facebook.com |
| `social.linkedin` | Write | `MARKETING_CONNECTOR_LINKEDIN_TOKEN` | api.linkedin.com |

Plus `MARKETING_EXTERNAL_EFFECTS_ENABLED` (`true`/`false`) and `MARKETING_LIVE_CONNECTORS`
(comma-separated ids). Credentials live only in server env: never in settings, the database, logs or git.
`social.meta` and `listening.meta` share one page token. Egress must reach only the hosts listed.

## Provider steps before enabling

Do these with the company's own provider accounts; this repository does not do them.

- **Google (GA4, Google Ads):** Cloud project with the Analytics Data API / Google Ads API enabled; OAuth
  consent screen verified for the requested scopes (`analytics.readonly`, `adwords`); Google Ads developer
  token approved at Basic access or higher. Grant the account read-only (Viewer) access to the property.
- **HubSpot:** private app with read-only CRM scopes (contacts, companies, deals). No write scopes.
- **Meta (ads, listening, publishing):** Business-verified Meta app; App Review approval for the
  permissions used (`ads_read`; `pages_read_engagement`, `pages_read_user_content`; for publishing
  `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`). Use a system-user page token.
- **LinkedIn:** developer app verified by the company page; Community Management API access approved
  (`w_organization_social`).
- **SendGrid:** sender authentication (domain SPF/DKIM) complete; API key restricted to Mail Send.
- **Mailgun:** sending domain verified (SPF/DKIM/DMARC); domain-scoped sending key; choose the EU host
  if the domain is in the EU region.

## Staged enablement order

Enable one connector at a time; watch the audit log and the "Live connectors" card after each step.

1. **Read connectors first:** `analytics.ga4`, `crm.hubspot`, `ads.google`, `ads.meta`, `listening.meta`.
   No external effects reach customers. Confirm data matches the provider's own console.
2. **Email to an internal seed list:** `email.sendgrid` or `email.mailgun`, with an audience containing
   only internal staff addresses. Confirm consent/suppression gates, approvals and delivery verification.
3. **Social to a test page:** `social.meta` or `social.linkedin`, publishing only to a private/test page
   or unpublished test account before any real company page.

Per step: operator sets the credential, adds the id to `MARKETING_LIVE_CONNECTORS`, sets
`MARKETING_EXTERNAL_EFFECTS_ENABLED=true`, restarts the api (`docker compose up -d api`); then the
company administrator turns the global stop off and adds the id to `integrations.liveConnectors`.

## Switching off instantly

- **Company (no restart):** turn the company global stop (`features.killSwitchExternalEffects`) back on,
  or remove the id from `integrations.liveConnectors`. Takes effect on the next call.
- **Operator:** remove the id from `MARKETING_LIVE_CONNECTORS` (or set
  `MARKETING_EXTERNAL_EFFECTS_ENABLED=false`) and restart the api. Revoke the credential at the
  provider if it may be exposed.
