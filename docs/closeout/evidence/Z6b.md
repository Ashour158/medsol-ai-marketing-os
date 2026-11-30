# Z6b brand, planning and content

## Delivered

- E02/WF23 adds governed brand policies and independently reviewed claims pinned to exact policy and knowledge evidence. Collateral review, clean file rendering and content derivatives recheck the policy and current claim lineage.
- WF12 builds a portable gzip archive covering the explicitly listed tenant datasets and locally stored files. It includes a manifest with per-dataset and file digests. The existing encrypted file store holds the artifact. The archive excludes authentication state, provider credentials and other listed infrastructure records. Deletion remains disabled.
- WF25 records approved portfolio stages, investment priority and prioritized markets. Product retirement checks active launch approvals before changing the canonical product.
- WF55 and WF67 add reviewed market entitlements and stock/price evidence. Launch synchronization pins approved source versions and checks freshness and stock. Regional content checks the exact product, locale and market for products with a managed entitlement.
- WF56 applies independently reviewed order amendments under the existing procurement allocation and receipt checks. WF61 freezes eligible invoice links and amounts with the native co-funding review. WF65 preserves approved manual settlement evidence in the accepted closeout archive and prevents credits from contradicting that evidence.
- E12 captures exact source and target phrases from a reviewed localization. WF60 creates recurring internal planning entries from the approved derivative through the existing cadence and pauses if the source is stale.
- E43/WF48 records approved content, employee participation and human-attested sharing. WF81 records independently reviewed acquisitions against current owned or licensed rights and rechecks scope when displaying their usability.

## Entry points

| Method and path | Fine permission | Component and tab |
|---|---|---|
| `GET, POST /marketing/admin/subscription/portable-export` | `settings:manage` | Portable Tenant Archive in Settings |
| `GET /marketing/admin/subscription/portable-export/:id` | `settings:manage` | Portable Tenant Archive in Settings |
| `GET, POST /marketing/plans/purchases/:id/order-amendments` | Read `budget:view`; write `budget:manage`; decision also `approvals:decide` | Purchase Order Amendments in Plans and Budget |
| `GET, POST /marketing/plans/closeouts/:id/settlement-evidence` | Read `budget:view`; write `budget:manage`; decision also `approvals:decide` | Campaign Settlement Evidence in Plans and Budget |
| `GET, POST /marketing/field/cofund/:id/invoices` | Read `field:view` and `budget:view`; write `field:manage` and `budget:manage` | Supplier Invoice Links in Field |
| `GET /marketing/plans/portfolio` | `budget:view` | Product Portfolio in Plans and Budget |
| `POST /marketing/plans/portfolio/:id/revision` | `budget:manage` | Product Portfolio in Plans and Budget |
| `POST /marketing/plans/portfolio/:id/review` | `budget:manage` and `approvals:decide` | Product Portfolio in Plans and Budget |
| `POST /marketing/plans/portfolio/:id/entitlements` | `budget:manage` | Product Portfolio in Plans and Budget |
| `POST /marketing/plans/portfolio/:id/entitlement-review` | `budget:manage` and `approvals:decide` | Product Portfolio in Plans and Budget |
| `POST /marketing/launches/:id/source-sync` | `budget:manage` | Launch Readiness in Plans and Budget |
| `GET /marketing/brand/policies` | `brand:view`; claim and source metadata depend on current compliance and knowledge permissions | Brand Claim Policy in Brand |
| `POST /marketing/brand/policies/:id` | `brand:manage` | Brand Claim Policy in Brand |
| `POST /marketing/brand/policies/:id/review` | `brand:manage`; decision also `approvals:decide` | Brand Claim Policy in Brand |
| `POST /marketing/compliance/branded-claims/:id` | `compliance:manage` | Brand Claim Policy in Brand |
| `POST /marketing/compliance/branded-claims/:id/review` | `claims:review` and `approvals:decide` | Brand Claim Policy in Brand |
| `GET /marketing/localization/memory` | `creative:view` | Translation Memory in Localization |
| `POST /marketing/localization/memory/:id` | `creative:approve` | Translation Memory in Localization |
| `GET, POST /marketing/repurposing/series` | Read `creative:view`; write `creative:edit` | Content Series Plans in Repurposing |
| `POST /marketing/repurposing/series/:id` | `creative:edit` | Content Series Plans in Repurposing |
| `GET, POST /marketing/ugc/advocacy` | Read `ugc:view`; write `ugc:manage` | Advocacy Programmes in UGC and Rights |
| `POST /marketing/ugc/advocacy/:id/share` | `ugc:manage` | Advocacy Programmes in UGC and Rights |
| `GET, POST /marketing/ugc/acquisitions` | Read `ugc:view`; write `ugc:manage` | Rights Acquisition in UGC and Rights |
| `POST /marketing/ugc/acquisitions/:id/decide` | `ugc:manage` and `creative:approve` | Rights Acquisition in UGC and Rights |

The new tenant tables are `TenantPortableArchive`, `PurchaseOrderAmendment`, `CampaignSettlementEvidence`, `SupplierInvoiceLink`, `ProductPortfolioRevision`, `MarketProductEntitlement`, `TranslationMemoryEntry`, `ContentSeriesPlan`, `ContentSeriesOccurrence`, `AdvocacyProgramme`, `AdvocacyShareRecord` and `CreativeResourceAcquisition`. Each has FORCE RLS and a composite tenant identity. Existing collateral, claim and launch evidence tables hold the additional pins. No permissions or tabs are added.

The advisory hooks are `z6b-branded-claim-lineage`, `z6b-portable-tenant-archive`, `z6b-portfolio-launch-evidence`, `z6b-procurement-evidence`, `z6b-content-series-and-memory` and `z6b-rights-and-advocacy`.

## Checks

- Frozen-lockfile install, workspace library builds and workspace typechecks passed.
- The full workspace test run passed 1,535 tests with 295 database-gated cases skipped. The fresh PostgreSQL run enabled the database gate and passed 41 tests across six suites.
- All 104 migrations applied to a fresh PostgreSQL database. FORCE RLS was enabled and forced on all 143 public tenant tables.
- Native Prisma generation and migration diff both received HTTP 403 while fetching the pinned engine checksum. The successful local checks used the pinned Prisma JavaScript client and PostgreSQL adapter. Native schema drift still needs verification.

## Remaining

Independent acceptance remains. Live channels, external commercial settlement, ERP readback and stock-provider acquisition remain gated. Archive generation refuses datasets over the per-table limit or files over the size limit. External media and revoked vault bytes are excluded, and tenant deletion is disabled.
