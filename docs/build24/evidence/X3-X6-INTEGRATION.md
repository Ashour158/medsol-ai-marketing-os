# Build-24 X3–X6 integration (Claude, 29 Nov 2026)

Codex pushed X3–X6 as `[UNVALIDATED]` draft PRs (#218–#221), because its environment had no pnpm or PostgreSQL. Claude merged them into `claude/stoic-hawking-uj6x8o` in order X3 → X4 → X5 → X6 and validated the result on a real PostgreSQL 16.

## Merge fixes
- **Shared files.** All four tranches edited the same shared files from the same base. Conflicts were resolved additively:
  - both permission blocks and both BFF allowlists were kept;
  - the route sets and the `@Module` controller lists were combined;
  - the route counts were summed;
  - the schema was rebuilt as ours plus each tranche's back-relations and models.
- **Allowlist syntax.** Three closing `);}` tokens dropped from the BFF allowlist functions during the merge were restored.
- **X6 test.** `x6-channel-operations.test.ts` used `import.meta`, which the CommonJS API build rejects (TS1470). It now reads the source with `process.cwd()`, the repo's pattern.
- **Screens.** Claude mounted them; the details are under Mounting below.

## Review
- **Authorization.** Fine permissions go through X1's `authorize` helper, which uses `holdsFine` plus a full brand scope. Unknown input keys are rejected by `exact`, so a body `organizationId` gets a 400.
- **Tenancy and audit.** Every mutation runs inside `withMarketingTenant` and writes an `AuditEvent` in the same transaction.
- **Approvals.** Approvals use `createGovernedApproval` / `decideGovernedApproval`, and the requester can never decide them.
- **No external effects.** There are no network calls. X6 has a source test that forbids `fetch` and HTTP imports in its simulation adapter.
- **Registry.** The registry blockers state what was delivered and what remains. Nothing claims rendering, live models, real providers or compliance.

## Results (merged head)
| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile`, `prisma generate`, package build | pass |
| `pnpm -r typecheck` | 0 errors |
| Fresh DB `prisma migrate deploy` + `migrate diff --exit-code` | all applied, no drift |
| RLS census | 96/96 FORCE RLS, 0 uncovered (+13 tables) |
| contracts / policy / domain / web unit tests | 138 / 46 / 9 / 135 passed |
| API suite with `MARKETING_DB_INTEGRATION=1` | 1,120 passed, 37 skipped; R3-X passes 37/37 with CI env (its guard refuses non-disposable DBs otherwise) |
| X3, X4, X5, X6 PostgreSQL integration tests | 4/4 passed |
| K5 browser journeys on the real stack, NON-BYPASSRLS runtime role, incl. the all-tabs smoke | 6/6 passed |
| Route inventory | 404 API / 400 BFF (+55) |

## Mounting
| Tab | Component |
|---|---|
| collateral | CollateralStudio |
| media | MediaEditor |
| ugc | UgcRights |
| configuration | ConfigurationCenter |
| support | SupportDesk |
| workforce | AiWorkforce |
| ads | AdvertisingMonitor |
| web | WebsiteMaintenance |
| leads | LeadsPipeline |
| knowledge | KnowledgeDocuments, placed above the existing knowledge studios |
| integrations | ConnectionsCenter, placed between the overview and the governance studio |
| email | EducationJourneys, below the email studio (there is no separate education tab) |

No placeholder tabs remain.

## Known limitations
- **Database tests.** Each tranche has one PostgreSQL integration test that covers several assertions: happy path, cross-tenant denial, version conflict and maker ≠ checker. There are no separate permission-denial cases.
- **Notifications.** Notification delivery for the new types is not raised yet. That is the remaining K7 cadence work.
- **Remaining IDs.** Some IDs are still not implemented; the per-ID gaps are in the registry blockers:
  - engines and workflows: WF28, WF60, WF67, WF75, WF82;
  - screens: S09, S10.
