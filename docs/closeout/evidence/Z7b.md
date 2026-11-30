# Z7b agent learning and Studio

## Delivered

- E23 and WF31 stage a code-approved canonical skill per tenant. The existing approval owner binds the proposal version, rollout scope and predecessor. Independent review starts the canary, which uses a deterministic traffic cohort. Promotion requires recorded passing runtime evidence. A safety failure rolls back an affected rollout and restores a still-current predecessor when one is eligible.
- WF27 checks the tenant capability allowlist at the canonical dispatch boundary and rechecks it before any existing governed model dispatch. Tenant-restricted executions use the local deterministic runtime. The policy and rollout add no provider access.
- WF78 evaluates actual outcomes against current, independently reviewed held-out examples. Teaching managers can expire or retire examples while preserving their original evidence and prior evaluation records. No automatic fine-tuning is available.
- WF85 records the score and outcome against the existing execution ID. The Workforce screen shows these records alongside execution volume and cost from the existing model-budget ledger. Teaching coverage is visible to teaching managers.
- S08 adds the Agent Studio runtime panel for dispatch policies, canary decisions, runtime results and teaching retention.
- WF30 and S10 compile kit, canonical agent and reviewed reference dependencies into a portable manifest. The import verifies the signature and exact current pins. The isolated deterministic sandbox records safety and contract results. A passing package can create a new draft through the existing Workflow Studio.

## Routes and web surfaces

| Method and path | Fine permission | Component and tab |
|---|---|---|
| `GET /marketing/agents/runtime-studio` | `workforce:view` | Agent Studio runtime in AI Workforce |
| `POST /marketing/agents/runtime-studio/:id/policy` | `agents:manage` | Agent Studio runtime in AI Workforce |
| `POST /marketing/agents/runtime-studio/rollouts` | `agents:manage` | Agent Studio runtime in AI Workforce |
| `POST /marketing/agents/runtime-studio/rollouts/:id` | `agents:manage` and `approvals:decide` | Agent Studio runtime in AI Workforce |
| `POST /marketing/agents/runtime-studio/teaching/:id` | `workforce:manage` | Agent Studio runtime in AI Workforce |
| `GET /marketing/studio/kit-packages` | `workflow:view` | Signed workflow kits in Blueprint Studio |
| `POST /marketing/studio/kit-packages` | `workflow:manage` | Signed workflow kits in Blueprint Studio |
| `POST /marketing/studio/kit-packages/compile/:id` | `workflow:manage` | Signed workflow kits in Blueprint Studio |
| `POST /marketing/studio/kit-packages/:id/sandbox` | `workflow:manage` | Signed workflow kits in Blueprint Studio |
| `POST /marketing/studio/kit-packages/:id/draft` | `workflow:manage` | Signed workflow kits in Blueprint Studio |

Kit operations also check `config:view` for installed kits, `knowledge:view` for references and `knowledge:manage` for restricted references. The routes bring the inventories to 564 API endpoints and 560 authenticated BFF endpoints. Existing tabs and permissions cover all routes.

The migration adds `AgentDispatchPolicy`, `AgentSkillRollout`, `AgentRuntimeEvaluation` and `BlueprintKitPackage`. Each has a composite tenant identity and FORCE RLS. Teaching retention and the composite execution and proposal references extend the existing owners.

The advisory hooks are `z7b-skill-rollout`, `z7b-runtime-teaching`, `z7b-runtime-dispatch` and `z7b-signed-blueprint-kits`.

## Checks

- Frozen-lockfile install, library builds and workspace typechecks passed.
- The full workspace run passed 1,538 tests with 293 database-gated cases skipped. The final PostgreSQL run enabled that gate and passed 24 cases across eight suites.
- All 100 migrations applied to a fresh PostgreSQL database. FORCE RLS was enabled on all 135 public tenant tables.
- All 10 Z7b PostgreSQL tests passed as a non-superuser without `BYPASSRLS`. A direct SQL check returned zero unscoped and foreign policy rows and the one correctly scoped row.
- Native Prisma generation and migration diff both received HTTP 403 while fetching the pinned engine checksum. The local checks used the pinned Prisma JavaScript client and PostgreSQL adapter. Native schema drift still needs verification.

## Remaining

Independent acceptance remains. Signed import uses the existing trusted Ed25519 signer configuration. The signature and tenant sandbox carry no release or activation authority. Live tools and providers, provider-generated authoring and deployment require separate authorization.
