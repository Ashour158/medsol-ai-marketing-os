# Full review and blueprint gap analysis — 2026-12-12

Baseline: `main` at `5a4d9036` (after Part XVII phases 1–8, #266–#273, plus 43 later commits). Method: a throwaway integration branch (origin/main + #274 #281 #294 #297 #298 #315, conflicts resolved) was typechecked, migrated on a fresh database, drift-checked and fully tested. Nothing on it was pushed.

## 1. Health of `main`

| Check | Result |
|---|---|
| Typecheck | clean |
| Migrate + schema drift | "No difference detected" |
| Tenant tables / FORCE RLS | 186 / 186, none without |
| contracts tests | 231 passed |
| web tests | 576 passed (+1 expected fail) |
| API tests | 1,888 passed, 37 skipped; only the R3-X staging test fails locally (needs `CI=true`) |

## 2. Open PRs — verdict

| PR | Verdict | Why |
|---|---|---|
| #274 health reports build SHA | **Merge** | Clean, `verify` green, regex-validated value, falls back to "unknown". |
| #281 register defects D01–D12 | **Merge after rebase** | Content sound. Conflicts on `packages/contracts/tsconfig.json`: keep main's `exclude` of test files. |
| #294 record-shell UI (40 files) | **Fix first** | Money regression, two failing tests, conflicts (below). |
| #297 source authority (E09/E20) | **Fix first** | Required `sourceId` breaks 5 integration tests (below). Good service otherwise. |
| #298 video readback (E14) + hosted intake (WF32) | **Rebase, then merge** | Design sound (consent first, digests, honeypot, size cap, same-origin, rate limits, tenant from link code only, audit + outbox). CI failed only on the stale Arabic-labels build error fixed by #303. Gap: erasure coverage of `MarketingLeadCapture`. |
| #315 tenant provider credential resolver | **Fix first** | Same defects as the attestation service (below). |
| #265 old combined Part XVII draft | **Close** | Superseded by #266–#273; merging would duplicate everything. |

### #294 defects
1. `offline-revenue-scenario-studio.tsx`: replaces the major-unit formatter with `money(Number(major))`. `useMoney()` takes **minor** units and defaults to EGP, so amounts show 100× too small and in the wrong currency. Keep the local major-unit formatter.
2. `pilot-messages.test.ts`: `CATALOGUE_SIZE` must be updated 4271 → 4299 (28 new entries, intentional).
3. `jsx-text-adjacency.test.ts`: `components/record-shell/ActionsRegion.tsx` glues `{tr(a.label)}` to the following `<span>`; separate them.
4. Arabic keys must go through `apps/web/src/lib/arabic-keys/<lane>.json` and the fold script, not a hand-edited catalogue.

### #297 defect
`MarketingPerformanceService.ingest` now requires a verified `sourceId` (`BadRequestException: A provider or finance source id is required`). The existing integration tests T13-001/002/003, T15-022 and T08-031/T09-002/T10-002/T15-023 were never run in its CI (the build failed first) and fail on the combined tree. Requiring a verified source for all manual ingest is a public-contract change: update callers and tests, or make it a deliberate, documented decision.

### #315 and the attestation service (already on main)
- `provider-attestation.service.ts` and #315 read/update `ProviderCredential` through raw `this.db` with no tenant transaction. The table is FORCE RLS, so under the restricted role the lookup finds nothing. Use `withMarketingTenant`.
- Both import `PrismaClient` as a type only, which erases the Nest injection token; the app fails to boot when wired. Value-import `PrismaService`.
- No `AuditEvent` on credential status change (AGENTS rule 5).
- #315 decrypts the key before checking it is usable, contradicting its own docstring.
- Attestation stores up to 500 characters of the provider's raw error text; it can echo key fragments. Store a code, not the text.

### Other findings on `main`
- `generation.service.ts`: no `AuditEvent` on any GenerationJob mutation (rule 5); type-only `PrismaClient` import.
- `governed-web-acquisition.ts`: well built; DNS-rebinding window acknowledged; no importers, so D09's two ungoverned fetch sites remain.
- All of these are unwired libraries with unit tests only; none is mounted in a module or route, so they cannot yet be exercised end to end.

## 3. Gap analysis against the blueprint

Registry: 52 engines + 102 workflows = 154 rows (counts match `TARGET_COUNTS`).

| State | Rows |
|---|---|
| PARTIAL | 129 |
| BUILT_AWAITING_ACCEPTANCE | 25 |
| VERIFIED_IMPLEMENTED | **0** |
| NOT_IMPLEMENTED / DRAFT_ONLY / DEFERRED | 0 |

PARTIAL + BUILT by release: R0 1, R1 33, R2 59, R3 26, R4 28, R5 2, R7 5.

**No row is verified.** The dominant blocker on nearly every row is independent acceptance: a process gap, not missing code. The code is largely present; the evidence is not.

### Blocker categories
1. **External accounts and review** (cannot be done in code): Meta, Google, TikTok, GA4, HubSpot app review and live credentials.
2. **Consent and legal authority:** E29, WF16, E04.
3. **Real recipients and domain authentication:** E30, E31, WF17, WF18, WF35 (email, WhatsApp/SMS).
4. **Owner decisions:** SSO/SCIM (WF22), further IdPs (E47), source authority (E01/D10), billing (WF12), accounting (E38/WF56), licensed data (E44, WF77, E36).
5. **Technical gaps:** OCR (WF71/E32), TTS and background removal (E42), MCP/A2A remote execution (E24/E28/WF14), CRM sync (E09/WF33/WF57), persistent video readback E14 (#298), hosted intake WF32 (#298), source authority (#297), E51/E53 consent linkage, export and object-store erasure paths, 100k-profile load measurement (WF101), managed key service (E53/WF106).
6. **R0 E26:** on-call rota and monitoring integration.

### Weak signal: rows never named in a test
E03 E04 E05 E11 E18 E19 E22 E27 E28 E29 E47 E48 E49 E50, WF03–WF10, WF13–WF16, WF18–WF20, WF24, WF29, WF32, WF34, WF35, WF37–WF39, WF57–WF59, WF79, WF87–WF90. This is an ID-mention heuristic only; a row can be tested without being named.

### Structural gap
Several recent libraries are not wired (generation, attestation, governed fetch, Meta webhook root per `deferred-runtimes.ts`). Until mounted behind routes with permissions, BFF allowlist and route tests, they deliver no user-visible capability and cannot be accepted.

## 4. Recommended merge order
1. #274, #281 (rebase onto main keeping main's tsconfig).
2. #298 (merge main; re-run CI).
3. #294 after the four fixes above.
4. #297 after the ingest contract decision and test updates.
5. #315 after the RLS/DI/audit/decrypt-order fixes.
6. Close #265.

Route counts: each of #297 and #298 adds routes to the matrix; resolve by adding both sides (combined API matrix = 726 on the integration tree).
