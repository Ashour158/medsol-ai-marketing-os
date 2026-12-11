# Medsol AI Marketing OS

A multi-tenant marketing operations system. Marketing work is planned, produced, reviewed, published and measured inside one application, and every change to authoritative business state goes through policy, an independent approval where the risk demands one, and an audit record.

This repository is an **internal Alpha**. It is not commercially accepted, not certified for production, and it performs no live external effects by default (see [Integrations and external effects](#integrations-and-external-effects)).

- **Release:** v0.2.0
- **Stack:** TypeScript monorepo on pnpm workspaces. Next.js App Router front end, NestJS API, Prisma over PostgreSQL, Zod schemas shared through a contracts package.
- **Shape:** one browser workspace (`apps/web`) over one governed HTTP API (`apps/api`), with governance rules in shared packages rather than in either app.

## Contents

- [Quick start](#quick-start)
- [Requirements](#requirements)
- [Install](#install)
- [Configure the API](#configure-the-api)
- [Run the workspace](#run-the-workspace)
- [Run the workers](#run-the-workers)
- [Repository map](#repository-map)
- [Request lifecycle](#request-lifecycle)
- [Governance invariants](#governance-invariants)
- [Agents, brain and workflows](#agents-brain-and-workflows)
- [Approvals](#approvals)
- [Model spend](#model-spend)
- [Integrations and external effects](#integrations-and-external-effects)
- [The workspace UI](#the-workspace-ui)
- [Data model](#data-model)
- [Tests](#tests)
- [Continuous integration](#continuous-integration)
- [Conventions](#conventions)
- [Where to read next](#where-to-read-next)
- [Known limits](#known-limits)

## Quick start

```bash
corepack enable
corepack prepare pnpm@10.12.4 --activate
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm -r test
```

That is the standard check sequence in `AGENTS.md`: build the workspace libraries, typecheck every workspace, run the test suites. The PostgreSQL integration suites switch on only when `MARKETING_DB_INTEGRATION=1` is set (see [Tests](#tests)). For a database, the API and the web workspace, continue with the next sections.

## Requirements

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 22 LTS | CI runs 22; nothing pins an older major. |
| pnpm | 10.12.4 | Declared in `package.json` under `packageManager`; enable with corepack. |
| PostgreSQL | 16 or newer | CI runs 16. `infra/docker-compose.yml` runs 17 for local use. |
| Docker (optional) | any recent | Only for the local PostgreSQL, Redis and Kafka containers in `infra/docker-compose.yml`. |
| ffmpeg (optional) | any recent | Needed by the video trim engine tests only; CI installs it. |

The API has no build step of its own beyond `tsc`; the web app is a normal Next.js build. Nothing in this repository requires a paid service to install, typecheck or run its test suites.

## Install

```bash
git clone https://github.com/Ashour158/medsol-ai-marketing-os.git
cd medsol-ai-marketing-os
corepack enable
corepack prepare pnpm@10.12.4 --activate
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
```

The workspace libraries in `packages/` must be built before `apps/api` or `apps/web` typecheck, because both consume their compiled output.

## Configure the API

Create a database and apply the migrations:

```bash
docker compose -f infra/docker-compose.yml up -d postgres
export DATABASE_URL='postgresql://medsol:medsol@localhost:5432/marketing_os?schema=public'
pnpm exec prisma migrate deploy --schema prisma/schema.prisma
```

The API reads its configuration from the environment and refuses to start on an inconsistent combination. `apps/api/src/runtime-auth-configuration.ts` holds the whole startup policy; `apps/api/src/main.ts` is the entry point. The smallest local configuration is bootstrap mode, which needs no identity provider:

```bash
export DATABASE_URL='postgresql://medsol:medsol@localhost:5432/marketing_os?schema=public'
export MARKETING_AUTH_MODE=bootstrap
export MARKETING_BOOTSTRAP_TOKEN="$(node -p "require('node:crypto').randomBytes(32).toString('base64url')")"
export MARKETING_BOOTSTRAP_ORGANIZATION_ID='local-org'   # an Organization row with this id must exist
export MARKETING_TENANT_RESOLUTION_MODE=FIXED
export PORT=3001
pnpm --filter @medsol/api dev
```

Bootstrap mode verifies a bearer token and pins the tenant to `MARKETING_BOOTSTRAP_ORGANIZATION_ID`. It exists for local work and for the fixture scripts; `MARKETING_AUTH_MODE=oidc` is required in production and is what the web workspace uses.

Two health endpoints are always unauthenticated:

```bash
curl -s localhost:3001/health/ready    # database reachability, runtime role, worker heartbeats
curl -s localhost:3001/health/metrics
```

`/health/ready` reports `productionCertified:false` and `realProviderOperationsVerified:false` on purpose. It answers "can this process serve traffic", not "is this release certified".

In production the API refuses a database role that is a superuser, `BYPASSRLS`, `CREATEROLE` or `CREATEDB` (`assertRuntimeDatabaseRole` in `apps/api/src/prisma.service.ts`, called from startup and from readiness). Migrations therefore need a separate, more privileged connection from the one the API runs as. CI creates both.

## Run the workspace

The web app is a Next.js app with a server-side proxy in front of the API. It needs its own configuration:

```bash
export MARKETING_API_INTERNAL_URL='http://localhost:3001'
export MARKETING_PUBLIC_ORIGIN='http://localhost:3000'
export MARKETING_SESSION_SECRET="$(node -p "require('node:crypto').randomBytes(32).toString('base64url')")"
export MARKETING_AUTH_MODE=oidc
export MARKETING_OIDC_ISSUER='https://<your issuer>'
export MARKETING_OIDC_AUDIENCE='<api audience>'
export MARKETING_OIDC_JWKS_URL='https://<your issuer>/.well-known/jwks.json'
export MARKETING_OIDC_CLIENT_ID='<client id>'
pnpm --filter @medsol/web dev
```

The session cookie is `__Host-medsol_session`, sealed with AES-256-GCM using `MARKETING_SESSION_SECRET` (or `MARKETING_SESSION_SECRETS`, up to three keys, for rotation). The secret must be 32 random bytes encoded as base64url, and the app throws at request time if it is not.

Sign-in is a full authorization-code flow with PKCE, state and nonce (`apps/web/src/app/api/auth/login/route.ts`, `.../callback/route.ts`). There is **no local authentication bypass**: the workspace needs a working OIDC issuer, HTTPS endpoints, and a confidential client secret. The CI harness runs the entire stack against a loopback issuer it generates itself; `apps/api/e2e/fixtures/r3y-local-oidc.mjs` and `apps/api/e2e/fixtures/r3y-seed.mjs` show the exact shape, and `MARKETING_IDENTITY_PROVIDER=STAGING_OIDC` with the `MARKETING_STAGING_OIDC_*` settings is the supported way to point at an issuer you run yourself. The client-secret variable names for each provider mode are in `apps/web/src/lib/marketing-auth.ts`.

To run the API and the web app together:

```bash
pnpm dev        # pnpm --parallel --filter @medsol/api --filter @medsol/web dev
```

Ports: API `3001` (`PORT`), web `3000` (Next.js default). The web app's browser code never talks to the API directly; it calls `/api/marketing/*` on its own origin.

## Run the workers

Two long-running workers exist and can run in the API process or in a separate one:

| Worker | Flag | Kind |
| --- | --- | --- |
| Brain dispatch | `MARKETING_BRAIN_WORKER_ENABLED=true` | `BRAIN_DISPATCH` |
| Motion render | `MARKETING_MOTION_WORKER_ENABLED=true` | `MOTION_RENDER` |

```bash
pnpm --filter @medsol/api build
node apps/api/dist/main.js workers     # requires at least one worker flag
```

A process started with `workers` serves no HTTP. A production API that runs no worker itself must declare what it depends on with `MARKETING_REQUIRED_WORKERS` (`BRAIN_DISPATCH,MOTION_RENDER`, or empty for none), and readiness then fails if those workers stop sending heartbeats (`apps/api/src/operations-readiness.ts`).

## Repository map

| Path | What lives there |
| --- | --- |
| `apps/api` | The NestJS API: 48 controllers exposing 721 route handlers, 11 Nest modules, the domain services, the connectors, the workers and the integration tests. |
| `apps/web` | The Next.js workspace: the shell, 56 workspace tabs across 8 hubs, feature components, the server-side API proxy, the auth routes, and the Playwright suites. |
| `packages/contracts` | Zod schemas and pure registries shared by both apps: commands and events, the permission catalog, the workspace tab registry, settings, the blueprint status register, rule packs. No I/O. |
| `packages/policy` | Risk evaluation and the release gates. `evaluateRisk` decides whether a capability may run, needs approval, or needs human authority; `social-publishing-release` holds the fail-closed publication requirements. |
| `packages/domain` | Domain rules that must be identical everywhere: the campaign state machine and its legal transitions, tenant-boundary assertions. |
| `packages/agent-runtime` | The agent runtime: the roster of canonical agents, the model gateway and provider adapters, the provider-neutral router, agent security boundaries, the brain, and the domain engine layer. |
| `prisma` | `schema.prisma` (187 models, 6 enums) and 140 migrations. Every tenant-owned table gets `organizationId`, a composite unique key and `FORCE ROW LEVEL SECURITY`. |
| `scripts` | `quality/` holds the evidence generators and their own tests that CI runs; `release/` holds the go/no-go script; `closeout/` builds acceptance packs. |
| `infra` | Local compose file, staging and pilot compose files, the staging Dockerfile and the packaging and restore-drill scripts. |
| `docs` | `architecture/` (13 documents on boundaries, state machines, the approval engine, the agent runtime), `blueprint-v2/` (the design and status corpus), plus launch, operations, security, legal and quality notes. |
| `.github/workflows/ci.yml` | The four CI jobs described below. |

## Request lifecycle

Every authenticated request takes the same path. Reading it in this order is the fastest way to understand the system.

1. **Guard.** `BootstrapAuthGuard` (`apps/api/src/bootstrap-auth.guard.ts`) is registered globally in `app.module.ts`. It exempts health checks, signed provider webhooks, public tracking links and tenant onboarding, then verifies either the bootstrap token or a signed OIDC identity, resolves the tenant, applies the per-tenant rate limit, and marks the session.
2. **Permission registry.** `permissionForMarketingRoute` (`apps/api/src/marketing-permissions.ts`) maps method and path to a coarse permission. A route that is not in the registry throws `Marketing route is not in the permission registry`; adding a route without classifying it breaks the API, by design. Fine-grained permissions are checked again inside the services.
3. **Controller.** Controllers validate input and dispatch. They own no business state (`apps/api/src/controllers/`).
4. **Service, inside a tenant transaction.** Services open `withMarketingTenant(db, organizationId, work)` (`apps/api/src/prisma.service.ts`), which sets `app.marketing_tenant_id` transaction-locally and retries serialization failures. Row-level security does the rest: the policy compares against that setting, and `FORCE ROW LEVEL SECURITY` applies it to the table owner too.
5. **Audit and outbox in the same transaction.** A state change writes an `AuditEvent` before the transaction commits; anything other domains must hear about goes into `OutboxEvent` (`apps/api/src/outbox.service.ts`) and is published by `outbox-publisher.service.ts`. Neither is written after the fact.
6. **Approval, where the risk level demands one.** See [Approvals](#approvals).
7. **Idempotency.** Commands carry a `commandId` and a correlation id; a duplicate command returns the stored `CommandReceipt` rather than acting twice.

## Governance invariants

These are the rules the code enforces, not aspirations. Each has tests.

1. **One business concept, one owner.** There is one approval engine, one workflow engine, one role system, one audit log, one outbox. New features extend those services; they do not add a second one.
2. **The tenant comes only from the verified identity.** Never from a body field or a query parameter. Every tenant-owned table has `organizationId`, a composite `@@unique([organizationId, id])`, and a migration that enables and forces row-level security against `current_setting('app.marketing_tenant_id', true)`. CI fails if any tenant table is missing `FORCE RLS`; `scripts/quality/rls-census-baseline.mjs` holds the 50-table floor.
3. **Authorization is server-side.** A hidden button is never authorization. Every route is in the permission registry, in the web proxy's allowlist (`apps/web/src/app/api/marketing/[...path]/route.ts`), and in the route-inventory tests on both sides.
4. **Mutations are audited.** Every state change writes an `AuditEvent` in the same transaction.
5. **Maker is not checker.** Nobody approves their own submission, and no configuration removes that (`apps/api/src/campaign-segregation.ts`).
6. **No external effects by default.** Every outbound call passes a gate that is off unless an operator unlocks it, for that connector, with a verified credential.
7. **Honest status.** Simulated work is labelled simulated in the API response and on screen (`externalEffectsAuthorized:false`, the tab maturity labels, the readiness payload).

## Agents, brain and workflows

**Agents.** Thirteen canonical agents are declared in `packages/agent-runtime/src/roster.ts`, each with an id, a mission, the authorities it owns and the capabilities it may invoke. The runtime (`AgentRuntime` in `packages/agent-runtime/src/index.ts`) enforces four things per execution: the agent cannot act outside its declared capabilities, the decision must come back from the agent that was asked, the payload is validated again, and `evaluateRisk` from `@medsol/policy` decides whether the decision may execute. Risk levels are `R0` to `R4`; `R2` and `R3` require human approval, `R4` requires human authority, and an ungranted capability is refused outright.

**Brain.** A brain run is a durable, stepwise execution with checkpoints, quarantine and recovery rather than a single call: `brain-run-executor.service.ts`, `brain-run-ledger.service.ts`, `brain-dispatch.worker.ts`, and the `BrainRun` / `BrainRunStep` tables. Model output that fails its contract is quarantined, not retried blind. Runs that lose their outcome are recorded as outcome-unknown and reconciled.

**Workflows.** `MarketingWorkflowService` owns workflow execution: steps, leases, resume, and the execution and step tables behind it. Workflow graphs can be authored and previewed in the Workflow Studio; the compiler in `packages/contracts/src/blueprint-v2-compiler.ts` is a graph lint, not a deployer.

**Domain engines.** `packages/agent-runtime/src/domain-engines.ts` wraps each agent in an engine that returns a decision with an explicit state (`DRAFT`, `REVIEW_REQUIRED`, `BLOCKED`, `INSUFFICIENT_EVIDENCE`) instead of a bare answer, so a caller can see when evidence was missing.

## Approvals

One approval engine serves every approvable object: `apps/api/src/approval.service.ts`.

- Approvals reference a generic object type and id. There are no polymorphic foreign keys.
- A submission snapshots its approval steps (`c1-approval-steps.ts`), so a later change to the routing rules does not rewrite a pending decision.
- Approvers are assigned and checked. A voter who is not the current assignee is refused, and reassignment is recorded (`y3-gate-reassignment.ts`).
- Approval scopes can be exact: a creative asset approval binds a specific revision and digest, and an approval whose scope digest no longer matches the object is not current.
- Expiry is enforced against the work it authorises, with a minimum execution margin, so an approval cannot lapse between scheduling and release.
- Decisions, deadlines and escalation run through `approval-deadlines.ts` and the approval inbox (`approval-inbox.ts`), which is a read model over the same records.

## Model spend

Model calls are priced, reserved and settled against a ledger (`model-budget.service.ts`, `model-budget-ledger` migration, `ModelBudget` and `ModelUsage` tables). The runtime never calls a model before it is priced, and never settles for more than it reserved. Spend is capped at several levels (job, campaign line, tenant day, plan month) and the refusal names the level that was hit. Costs are held in integer micros; the tenant currency cap is converted in one place.

Model access is provider-neutral: `packages/agent-runtime/src/provider-neutral-model-router.ts` chooses an adapter behind one contract (`provider-adapter-contract.ts`), and the adapters under `packages/agent-runtime/src/*-adapter.ts` are the only code that speaks a provider protocol. Reasoning is off unless `MARKETING_AI_REASONING_ENABLED` is set.

## Integrations and external effects

`apps/api/src/connectors/` holds one module per external surface: advertising, social publishing, social inbox, email delivery, analytics measurement, CRM sync and community listening. They are ordinary adapters with a shared transport.

The transport is the gate. `connectors/live-connector-transport.ts` is the only path by which a connector reaches a provider, and it refuses unless `liveConnectorDecision` allows that connector: the deployment must permit live calls, the operator must unlock it, a credential must be present in the server environment, and no company-level stop may be set. It allows HTTPS to the connector's exact hosts only, refuses redirects, times out at 10 seconds, and never logs request or response bodies.

When the gate refuses, the same flow still runs end to end as a **labelled simulation**: the intent, the approval, the audit record and the receipt are real, the provider references are synthetic and no network call is made. Publication has the strongest version of this: `CampaignPublicationService` writes a one-use attempt with an immutable audit record, and the 23 fail-closed release requirements in `packages/policy/src/social-publishing-release.ts` keep live release denied until verified evidence exists for each one. Live email additionally needs a verified sender domain and a source of real recipient addresses; this repository stores no real addresses, so live email stays blocked.

## The workspace UI

**Hubs and tabs.** One registry decides what exists: `WORKSPACE_TABS` in `packages/contracts/src/workspace-tabs.ts` declares 56 tabs with a group, a required permission, a maturity label, a default order and an Arabic label. `WORKSPACE_HUBS` declares 8 hubs (Home, Plan, Create, Review, Publish, Insights, Knowledge, Settings) and which sections each holds. An organisation's layout is a versioned settings document managed by a permission, so a tenant can enable, order and rename tabs but cannot invent one.

**Maturity labels** are part of the contract, and the shell renders them: `LIVE` (20 tabs) means a real persisted workflow; `BETA` (20) means it works but is still changing; `SIMULATION` (11) means offline or synthetic, labelled on screen; `INTERNAL` (5) means real records, but only this system's own data until an external source is connected. Two tabs are locked because losing them would lock an administrator out of alerts.

**Shell.** `apps/web/src/app/workspace-shell.tsx` is the client shell: it loads the session and the layout, filters tabs by permission, renders the hub navigation, the command palette, theme and the help and usage preferences. Routing is `apps/web/src/app/app/[hub]/page.tsx`, which resolves a hub and section and hands them to the shell. Feature components are mounted by `apps/web/src/app/app/feature-tabs.tsx`, one line per tab; each exports a default component taking `{session}` and calls the API through `apiJson()`.

**Session.** `apps/web/src/lib/workspace-session.ts` defines the one object a feature component receives: user, organisation, legacy role, effective fine-grained permissions and brand scope. Components never read cookies, tokens or tenant ids themselves.

**Proxy.** `apps/web/src/app/api/marketing/[...path]/route.ts` is a server-side proxy. It checks same origin, unseals the session, enforces an explicit allowlist of resource paths (some with per-method and per-shape rules), applies a rate limit, forwards the request with the sealed session's access token, and maps step-up denials back to the browser. The allowlist and the API's permission registry are two independent checks of the same route set.

**Language.** Two mechanisms, at two different layers:

- `apps/web/src/lib/workspace-language.ts` holds `SHELL_MESSAGES`, 19 keys in English and Arabic (workspace chrome: menu, inbox, sign out, find, help, loading, the maturity words, the hub names). It is read by the shell and by nothing else.
- `packages/contracts/src/pilot-messages.ts` holds `pilotMessage(language, english)`, a dictionary keyed by the English sentence, plus the per-tab help guides. Operator copy written in the components goes through it; a sentence with no entry renders as written.

Strings that a server composes from values cannot be keyed by a dictionary, so where copy is built in a service it reaches the screen in whatever language the service wrote it in. That boundary is where any future translation work has to start.

## Data model

`prisma/schema.prisma` is the single schema: 187 models, 6 enums, 140 migrations. Grouping by what they own:

| Group | Examples |
| --- | --- |
| Tenancy and identity | `Organization`, `User`, `AuthSession`, `TenantRoleDefinition`, `AgencyGrant`, `OrgUnit`, `TenantEntitlement` |
| Planning | `MarketingObjective`, `Campaign`, `MarketingPlanLine`, `MarketingKpiTarget`, `MarketingLaunchReadiness` |
| Work and workflow | `WorkflowExecution`, `WorkflowStepExecution`, `MarketingWorkRequest`, `MarketingWorkCapacity`, `CommandReceipt` |
| Governance | `Approval`, `AuditEvent`, `OutboxEvent`, `InboxEvent`, `ApprovalDelegation`, `RulePackVersion` |
| Creative | `CreativeAsset`, `CreativeAssetRevision`, `CreativeRightsRecord`, `CreativeEditProposal`, `MotionProject` |
| Publication | `CampaignPublication`, `PublicationAttempt`, `IntegrationConnection`, `VerifiedMediaEvidence`, `ProviderCredential` |
| Agents and models | `Agent`, `AgentExecution`, `BrainRun`, `BrainRunStep`, `ModelBudget`, `ModelUsage`, `AgentSkillProposal` |
| Customer plane | `Person`, `PersonIdentity`, `CustomerEvent`, `SegmentDefinition`, `SegmentSnapshot` |
| Knowledge | `KnowledgeDocument`, `KnowledgeChunk`, `KnowledgeRelation`, `AgentKnowledgeMemory` |

Rules for new models are in [Conventions](#conventions): append under a tranche header, add the tenant columns, and write the migration with `ENABLE` and `FORCE ROW LEVEL SECURITY` plus the three policies.

## Tests

```bash
pnpm -r test                 # every workspace
pnpm --filter @medsol/api test
pnpm --filter @medsol/web test
```

476 test files, of which 123 are PostgreSQL integration tests. The unit suites need nothing but Node. Integration tests need a migrated database and two connections:

```bash
export MARKETING_DB_INTEGRATION=1
export DATABASE_URL='postgresql://…'                                   # migration and fixture owner
export MARKETING_INTEGRATION_RUNTIME_DATABASE_URL='postgresql://…'     # restricted login on the same database
```

The integration suites refuse a superuser, a `BYPASSRLS` role or a `CREATEROLE` role, because a test that can bypass row-level security proves nothing. `TEST_INFRA.md` describes the fixture layers.

Browser tests are Playwright, one config per acceptance surface, in `apps/web/playwright*.config.ts` (11 configs): the default suite, the integrated real-stack suite, launch journeys, operator journeys, the signed offline DAG runs, the creative editor, the knowledge runs and the disposable-OIDC login. They run against a production build of the web app, a compiled API and a real PostgreSQL database.

## Continuous integration

`.github/workflows/ci.yml` runs four jobs on every push to `main` and every pull request:

| Job | What it proves |
| --- | --- |
| `alpha-lock` | The committed lockfile is the one every other job installs from; its hash is carried between jobs as an artifact. |
| `verify` | Install, generate the Prisma client, build the libraries, typecheck, apply every migration to a clean database and diff it against the schema, rehearse the upgrade from the historical baseline, run the unit and integration suites, check the `FORCE RLS` census, run the security and staging preflights, build both apps, and run every browser suite. |
| `security-evidence` | A software bill of materials, a recorded dependency audit with its exit code, and a gate that blocks on high or critical findings or on missing scanner evidence. |
| `alpha-packaging` | Builds both container images against pinned base images, runs them with no network and a read-only filesystem as a non-root user, rehearses startup with a durable volume, and scans the images. |

Several steps are evidence generators (`scripts/quality/*.mjs`) that write a manifest of what actually ran in that run and then verify their own output. They exist so a report cannot be assembled from stale or hand-written results. They are engineering evidence; they do not certify production readiness, and the artifacts say so.

Release decisions come from `scripts/release/go-no-go.mjs`.

## Conventions

`AGENTS.md` is the working agreement for anyone changing this repository, including coding agents, and it is the authoritative list. The parts that matter most:

- **Scope comes from the blueprint.** `docs/blueprint-v2/MASTER_BLUEPRINT.md` is the single document; the registry `packages/contracts/src/blueprint-v2.ts` records each engine and workflow with an explicit state. A tranche cites the engine and workflow ids it delivers and updates their state.
- **Add a route in four places.** The controller, `permissionForMarketingRoute`, the web proxy allowlist, and the two route-inventory tests. The route counts in those tests move with the change.
- **New tenant tables get row-level security.** `organizationId`, a composite unique key, and a migration with `ENABLE` and `FORCE ROW LEVEL SECURITY` and select, insert and update policies against `current_setting('app.marketing_tenant_id', true)`.
- **Migrations** are folders named `YYYYMMDDHHMMSS_<tranche>_<name>`; new models are appended to `schema.prisma` under a comment header naming the tranche.
- **Testable web logic goes in `apps/web/src/lib/*.ts`**, because the test runner does not parse JSX in tests. Components live in `apps/web/src/app/**` or `apps/web/src/features/<feature>/**`.
- **One branch and one pull request per tranche.** No force-push to shared branches. A pull request states the summary, the files, how it was tested, and the known limitations.

TypeScript is strict with `exactOptionalPropertyTypes`. The code style is deliberately compact; match the file you are editing.

## Where to read next

| If you want to know | Read |
| --- | --- |
| How the layers are meant to fit | `docs/architecture/16-executable-vertical-slice.md` and `08-module-boundaries.md` |
| The commands and events | `docs/architecture/07-commands-events.md` |
| The state machines | `docs/architecture/11-state-machines.md` |
| The approval engine in depth | `docs/architecture/14-approval-engine.md` |
| The agent runtime and roster | `docs/architecture/17-agent-runtime.md`, `18-agent-roster.md`, `10-agent-roster.md` |
| Data governance and audit | `docs/architecture/12-data-governance.md`, `15-audit.md` |
| Reliability and recovery | `docs/architecture/20-reliability-and-recovery.md` |
| The design and status corpus | `docs/blueprint-v2/` |
| How the tests are layered | `TEST_INFRA.md` |
| The rules for changing this repository | `AGENTS.md`, `SECURITY.md` |

`packages/contracts/src/blueprint-v2.ts` is a **status register, not a capability list**. It declares the target inventory (52 engines, 102 workflow families, 13 studios, 10 cognitive roles, 13 personas) and gives each entry a state: `NOT_IMPLEMENTED`, `DRAFT_ONLY`, `PARTIAL`, `VERIFIED_IMPLEMENTED` or `DEFERRED`. A name appearing there means the concept is registered. The state field, not the name, says whether it exists.

## Known limits

- **Alpha.** No production certification, no independent QA sign-off. The readiness payload says so, and the CI artifacts that look like reports are engineering evidence.
- **No live external effects by default.** Live publication, live email and live advertising are behind gates that are off. Where a gate refuses, the flow runs as a labelled simulation.
- **Publication is a sandbox.** Approved publication writes an immutable attempt and a synthetic receipt. It does not post anywhere.
- **Email has no real addresses.** The consent and suppression model is real; the recipient source is not connected, so live send stays blocked.
- **Media evidence needs a storage reader.** Byte-level verification of a creative revision is implemented against a reader interface; the production object-store reader is not connected.
- **Authentication needs an identity provider.** There is no local bypass, so the web workspace cannot be opened without one.
- **No license file.** The repository has none, so it is not open source by default; treat it as internal.
