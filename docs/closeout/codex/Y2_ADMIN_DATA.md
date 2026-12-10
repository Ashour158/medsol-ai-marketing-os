# Y2 — Administration and data depth (Codex)

Follow `docs/closeout/codex/CODEX_MASTER.md` and `docs/build24/COMMON.md`.

| Field | Value |
|---|---|
| Branch | `codex/co-y2-admin-data` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113012xxxx` |
| Route namespace | `/marketing/admin/kits*`, `/marketing/admin/imports*`, `/marketing/admin/subscription*`, `/marketing/admin/sla*`, `/marketing/knowledge/documents*`, `/marketing/support*` |
| Blueprint | Part X §3 (S12, WF69, WF72–WF76), §4 (WF70), §5 (WF71); Annex E |

## IDs (all stay PARTIAL, deepened)
WF70, WF74, WF12, WF69, WF71 (storage only; extraction of PDF/DOCX is Y6), WF76.

## Owners to extend
- Your X4 code: kits, imports, support, `MarketingConfigPackage`.
- Your X5 code: knowledge documents, plus `MarketingLearningService` for ingestion.
- `SettingsService`: settings stay authoritative.
- `wf69-sla-clock.ts`.
- The existing seat/budget reads.
- C1 users and roles: offboarding uses the existing user-disable path.

## Scope
1. **WF70 Management kit lifecycle**
   - **Install:** a transactional install of an approved kit.
     - It creates only owner-native records through owner services: tabs layout defaults, settings within `validateSettingsPatch`, approval rule templates, task templates.
     - It records an install manifest listing every created id.
   - **Upgrade:** diff the manifest against the new kit version, then apply the diff.
   - **Uninstall:** remove only records the kit created that are unchanged since install; changed records are reported, not deleted.
   - Install, upgrade and uninstall are each governed (requester ≠ approver) and audited.
2. **WF74 Master data import**
   - **Upload:** a CSV upload as text in the request body, at most 5 MB and 5,000 rows. Parse it yourself; **no new dependency**.
   - **Mapping:** a column-mapping step against the owner's import contract. Start with contacts (synthetic/consent owner), products (catalog owner) and events (X2).
   - **Validation:** a report of row errors, duplicates (normalized keys) and missing consent evidence.
   - **Commit:** an approved, batched commit (100 rows per transaction) through the owner service, idempotent on the batch id.
   - **Reconciliation:** created / updated / skipped / failed counts, plus row-level errors.
3. **WF12 Subscription and offboarding**
   - **Entitlement and seats:** a per-tenant entitlement record (plan name, seat limit, feature flags, all internal; no billing). Seat checks run when users are invited or enabled, and return a clear 409 when the limit is reached.
   - **Offboarding:**
     - a tenant data export: a JSON bundle of the tenant's own rows across the main owners, generated in the request and audited;
     - a deletion request that needs a second administrator's approval plus a waiting period;
     - **no actual deletion in this tranche**: record the approved request and the scheduled date.
4. **WF69 SLA working time**
   - **Business calendar:** working days, hours, holidays from the observance calendar, and time zone.
   - **Clock:** DST-correct elapsed working time.
   - **History:** historical deadlines are kept when the calendar changes.
   - **Exceptions:** authorized exceptions (pause or extend, with a reason, audited).
   - **Escalation:** an idempotent escalation key per object and threshold.
5. **WF71 Secure document storage**
   - **Storage:** store uploaded document bytes (at most 10 MB) with:
     - AES-256-GCM encryption using a key from env `MARKETING_DOC_STORAGE_KEY` (Node `crypto`; never logged, never in the DB);
     - a SHA-256 hash;
     - the MIME type checked against an allowlist (txt, md, csv, html, pdf, docx);
     - the `MARKETING_DOC_STORAGE_DIR` directory.
   - **Download:** an authorized, audited download.
   - **Text extraction:** for txt, md, csv and html only. PDF/DOCX extraction is Y6.
   - **Ingestion:** extracted text goes into the existing learning ingestion and review path.
6. **WF76 Support operator depth**
   - **Diagnostics bundle:** request id, recent audit actions for the object, worker health (from existing owners), and **no secrets**.
   - **SLA coverage:** the SLA clock applies to tickets.
   - **Notification state** for `support.updated` (Claude's K8 raises it).

## Web (Claude mounts)
| Component | Target tab |
|---|---|
| `KitLifecycle` | `configuration` |
| `ImportWizard` | `configuration` |
| `SubscriptionSeats` | `settings`, as a section |
| `BusinessCalendar` | `settings` |
| `DocumentVault` | `knowledge` |
| support depth | `support` |

## Permissions to use
- `config:view`, `config:manage`;
- `settings:view`, `settings:manage`;
- `users:manage`;
- `knowledge:view`, `knowledge:manage`;
- `support:view`, `support:manage`.

## Hooks (`admin-data-agent-hooks.ts`)
| Hook | Trigger | IDs |
|---|---|---|
| Import quality review | on request | WF74 |
| Kit drift check | weekly | WF70 |
| Seat usage warning | daily | WF12 |
| SLA breach forecast | daily | WF69 |

## PostgreSQL test
`postgres-co-y2.integration.test.ts`, with the six separate cases. Also cover:
- uninstall keeps changed records;
- an import batch is idempotent;
- a seat-limit 409;
- the encrypted file round-trips and its hash matches;
- the DST boundary is correct.
