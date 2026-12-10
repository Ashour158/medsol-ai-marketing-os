# Part XVII Reuse Map — E51 Customer & Event Plane and E53 Pack Substrate

**Status: document only.** This file changes no code, no migration, no registry row and no test. It exists so that XVII.2 (E51) and XVII.7 (E53) can be approved or rejected on facts. Every recommendation in it is a recommendation, not a decision.

**Sources.** Part XVII text: `docs/blueprint-v2/MASTER_BLUEPRINT.md` XVII.2 and XVII.7 as carried on the phase-zero branch. Code facts below were read from `main` at the commit named in the phase 6 patch header.

**Shape.** Follows the mandatory Reuse Map shape of `docs/blueprint-v2/R2F_C_ONE_USE_DISPATCH_FENCE.md`: business concept, existing authoritative owner, what the new work implements. Each E51 and E53 row adds a fourth column, what it must never do, because both phases create records that would be easy to duplicate.

---

## 1. E51 Customer & Event Plane — Reuse Map (mandatory)

| Business concept | Existing authoritative owner | E51 implementation | Must never do |
|---|---|---|---|
| `Person` | `MarketingLeadRecord` (`prisma/schema.prisma:2344`), written by `LeadCaptureOperations.submit` in `apps/api/src/lead-capture.service.ts` (WF94) | A tenant-scoped, brand-linked person with a canonical id that never changes and a lifecycle stage. A WF94 capture creates or links a person in the same transaction it writes the lead record | Never a second lead owner. `MarketingLeadRecord` keeps its unique `(organizationId, email)` key, its stage, owner, `dueAt` and `handoff`; E51 stores no lead pipeline state |
| `Identity` | `MarketingLeadRecord.email` plus `MarketingLeadCapture.dedupeKey` (the phone hash written by WF94) | (type, value_hash, verified_at, source) rows. Email and phone are hashed, never stored in clear in the event plane | Never store a clear email or phone in the event plane, and never re-derive a suppression decision from a hash it holds |
| `ProfileTrait` | None. Traits are read today from `MarketingLeadRecord` fields and from `business-profile` settings | Derived traits per person with provenance | Never become the interpretation layer: E04 keeps personas and journey maps |
| `Event` | None. Activity today lives in per-feature tables (`MarketingLeadCapture`, publication attempts, audit) | Append-only, immutable, idempotency key unique per tenant, schema version, retention class | Never accept a raw email, phone or free-text identifier in an event payload |
| `SegmentDefinition` | `MarketingSyntheticContact` (`prisma/schema.prisma:873`) and `MarketingSyntheticConsent` (`:890`) cover simulation only | A bounded expression over traits and events, compiled to SQL | Never evaluate row by row in application code, and never be presented as an audience that consented |
| `SegmentSnapshot` | `Approval.scope` / `scopeDigest` carry the exact approved content today | An immutable snapshot that an approval's audience hash points at | Never be mutated after approval; a new snapshot is a new hash and a new approval |
| `IdentityMerge` | None | A reversible merge with an audit record on both operations | Never destroy the losing identity's original state; unmerge must restore it exactly |
| Ingestion API | `LeadCaptureOperations` public route path (link-scoped, rate limited, honeypot, consent digest) | A new authenticated ingestion surface for events and profiles | Never bypass the WF94 consent digest or the E29 suppression check for a capture |
| Segment compiler | None | Compiles a `SegmentDefinition` to SQL inside the tenant transaction | Never a second rule evaluator: claim and policy checks stay with E40 (see 2.1) |

### 1.1 Ownership boundaries, verbatim from XVII.2

- **E29 Audience & Consent** keeps the canonical consent ledger and permanent suppression. E51 links to it and never duplicates it.
- **E04 Audience Intelligence** keeps personas, journey maps and interpretation. It reads E51 and never writes it.
- `MarketingSyntheticContact` stays for simulations and is labelled as such (XVII.2, Supersedes).

### 1.2 What is genuinely new, and why the existing owner cannot hold it

| Capability | Why nothing existing can hold it |
|---|---|
| `Person` as a stable canonical id | `MarketingLeadRecord` is a sales pipeline row keyed by email; it has no lifecycle identity, no brand link and no id that survives an email change |
| `Identity` with hashes | WF94 hashes a phone only for dedupe (`leadDedupeKey`); it keeps the clear email in the lead row by design, so it cannot be the identity store |
| `Event` append-only plane | No existing table is an immutable, versioned, retention-classed event log with a per-tenant idempotency key |
| `SegmentSnapshot` | Approvals digest content, not audiences; there is no audience object for a digest to name |
| `IdentityMerge` | No merge concept exists anywhere in the repo today |
| Segment compiler | There is no segment expression language and no compile-to-SQL path |

---

## 2. E53 Pack Substrate — Reuse Map (mandatory)

| Business concept | Existing authoritative owner | E53 implementation | Must never do |
|---|---|---|---|
| Pack document and registry | `packages/contracts/src/industry-packs.ts`: `INDUSTRY_PACKS` (`:37`), `industryPack()` (`:150`), `isIndustryId()` (`:155`), `IndustryPack` (`:17`), `IndustryId` (`:14`) | A versioned, signed pack document in a new registry; the current constants become seed data | Never keep two live sources of industry truth: after E53 ships, `INDUSTRY_PACKS` is seed input, not the runtime authority |
| `rules[].check` | E40 rulebook engine in `apps/api/src/k6.service.ts`: `approvedRulebookFor` (`:99`), `evaluateRegulatedContent` (`:104`), `runRulebookChecks`; rule types `Rulebook`, `RuleCheck`, `CheckType` in `apps/api/src/k6-compliance.ts:16-19` | Pack `check` expressions compile into the same E40 evaluation, as additional checks with a pack id and version attached | Never a second rule evaluator. No pack may relax a platform floor: consent, exact approval, tenant scope, maker not equal to checker |
| `required_reviewer_role` | `requiredClaimsReview()` (`packages/contracts/src/industry-packs.ts:159`), which returns a level and reviewer roles, consumed at `apps/api/src/x3-creative-operations.ts:47`, `apps/api/src/k6.service.ts:403` and `apps/api/src/content-lifecycle-operations.ts:16` | The pack's per-rule reviewer role feeds the approval's required roles | Never both at once: see finding 2.1 for which wins |
| Pack version bound to the approval | `Approval` (`prisma/schema.prisma:374`) has `scope Json?`, `scopeDigest String?`, `requiredSteps Json?` and no policy version or required-roles column | A policy version and required roles on the approval request | Never let an approval claim a version it was not decided under |
| `vocabulary[]`, `disclaimers[]` | Medical vocabulary inside the E40 rulebook content | Pack data | Never let a pack's vocabulary weaken a rulebook check |
| `kpi_defaults[]` | `toCampaignStrategy` in `apps/api/src/copilot-skills.ts` and `validateCampaignStrategy` in `apps/api/src/campaign-strategy.ts` | Pack defaults offered at strategy creation | Never overwrite a strategy the user already set |
| `channels[]` | Channel inventory in the publishing and connector owners | Pack-declared channels | Never grant a channel that is not certified for that tenant |
| `sources[]` with dates | None | Dated citations per rule | Never ship a pack without a dated source per rule |
| `signature` | None | Signed pack, unsigned rejected | Never load an unsigned pack, including in tests that are not explicitly about rejection |
| Version activation and staleness | None | Activating a new version re-evaluates approvals made under the old one and marks stale anything it now fails | Never auto-approve, and never silently downgrade an approval's recorded version |
| Regional packs (Egypt EDA, Saudi SFDA, UAE licence) | None | Three data files with dated sources | Never encode a jurisdiction's rule as code |
| Third-party validation CLI | None | A published schema plus a validation command | Never require reading platform source to author a pack |

### 2.1 Finding one: `required_reviewer_role` overlaps `requiredClaimsReview` directly

`requiredClaimsReview()` already derives a review level and a set of reviewer roles from the organisation's industry packs, and three call sites already branch on it. E53's per-rule `required_reviewer_role` is finer grained (per rule, not per organisation) and comes from a signed, versioned document rather than a constant.

**Which one wins.** The pack wins for anything a pack states. `requiredClaimsReview()` keeps its job as the fallback for an organisation with no active pack, and as the floor: a pack may raise the reviewer role, never lower it below what `requiredClaimsReview()` returns for that organisation's industries.

**What happens to the other.** `requiredClaimsReview()` is not deleted. Its signature and three call sites stay, and its constant table becomes seed data for E53. If E53 is rejected, nothing changes and the function keeps working as it does today.

### 2.2 Finding two: the E40 rulebook is the only rule evaluator

E40 checks live in `apps/api/src/k6.service.ts` (`approvedRulebookFor`, `evaluateRegulatedContent`, `runRulebookChecks`) with their types in `apps/api/src/k6-compliance.ts`, and the rulebook itself is a governed profile (`GovernedProfileService.approvedIn(tx, org, 'RULEBOOK', ...)`). A pack's `check` must arrive there as extra checks carrying a pack id and version, so that one code path evaluates claims for every release route. A separate evaluator inside E53 would let two answers exist for the same asset.

### 2.3 Finding three: the approval record cannot carry a policy version today

`model Approval` (`prisma/schema.prisma:374`) has `requiredSteps Json?`, `scope Json?`, `scopeDigest String?`, `requiredAuthority String` and `stepVotes Json?`. It has no `policy_version` and no `required_roles` column. XVII.7 requires a pack's reviewer role to populate `ApprovalRequest.required_roles` and its version to populate `policy_version`. Two options:

**Option A — bind both inside `scope` and `scopeDigest`, through `createGovernedApproval` (`apps/api/src/approval.service.ts:467`).** The governed scope object gains `policyVersion` and `requiredRoles`; the digest covers them, so changing either invalidates the approval and forces a new request. No migration, no schema change, no change to the approval table's guarantees.

**Option B — add `policy_version` and `required_roles` columns with a migration.** Queryable and indexable, and a stale-version sweep can find approvals by version in one index scan.

**Recommendation: Option A, for three reasons.**

1. Precedent already in the code. Creative approvals already carry a policy version inside the governed scope: `apps/api/src/approval.service.ts:374` compares `scope.policyVersion` against the brand master's current version and throws a conflict when they differ. Option A extends a mechanism that is in production rather than introducing a second one.
2. The digest is the guarantee. Exact-content approval is enforced by `scopeDigest`. A separate column can drift from the digested scope, while a value inside the scope cannot: changing the pack version changes the digest, so an approval decided under v1 can never be read as covering v2. Staleness on activation then follows from the existing digest comparison rather than a new sweep.
3. It keeps phase 8 smaller. XVII.12 lets the registry change only in the tranche that delivers the code, so phase 8 already carries new engine, workflow and count rows; adding a migration on top makes the riskiest part of the phase the schema change rather than the pack logic. Option A needs no migration at all.

**What Option A gives up, stated plainly.** Approvals cannot be listed by policy version with an index. If that query becomes load-bearing (for example, "show every approval made under SFDA pack v3"), the answer is a PostgreSQL expression index on `scope->>'policyVersion'`, added later as its own reviewed change. That is the trade this recommendation accepts.

**This is a recommendation. Ahmed's approval decides it, and phase 8 must implement whichever he names.**

---

## 3. Supersessions that touch these two phases

| Superseded item | Superseded by | What it means in practice |
|---|---|---|
| `packages/contracts/src/industry-packs.ts` constants (`INDUSTRY_PACKS`, `industryPack()`, `isIndustryId()`, `requiredClaimsReview()`) | E53 pack registry, as seed data | The constants stop being the runtime authority for industry rules and become the seed a pack version is built from. They are not deleted in the same change that introduces the registry |
| E04 blocker line "real contact and segmentation authority remains gated" | E51 customer and event plane | The gate is lifted only for E51's own records. E04 keeps personas, journey maps and interpretation, reads E51, and never writes it |

---

## 4. What this document does not do

- It does not enable E51 or E53, create a registry row, or move any registry state. Phase 3's `DEFERRED` state and its transition rules govern that, and phases 7 and 8 each need an explicit yes.
- It does not pick the approval binding on Ahmed's behalf. Section 2.3 recommends and stops.
- It does not name a regulatory owner for the three regional packs, which phase 8 also needs before it starts.
