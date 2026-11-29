# Codex prompt X4 — Administration & configuration (Build-24, round 2)

Copy everything below the line into Codex as its own task.

---

You are working in `Ashour158/medsol-ai-marketing-os`. You own Build-24 tranche **X4: administration & configuration**.

Read first:
- `docs/build24/COMMON.md` (mandatory rules);
- `docs/build24/PLAN.md`;
- `AGENTS.md`;
- blueprint Part X (application administration: WF70, WF72–WF76, S12, subscription WF12) and Part XI (acceptance specification: functional kits, industry packs, negative tests).

Branch: `codex/b24-x4-admin-config`. Draft PR "X4: administration & configuration", base `claude/stoic-hawking-uj6x8o`. Controller: `apps/api/src/controllers/x4-admin.controller.ts`. Route namespaces: `/marketing/admin/kits*`, `/marketing/admin/fields*`, `/marketing/admin/forms*`, `/marketing/admin/releases*`, `/marketing/admin/imports*`, `/marketing/admin/kpis*`, `/marketing/admin/subscription*`, `/marketing/support*`. Migration prefix `2026112915xxxx`.

Existing owners to extend, not duplicate:
- C3 `SettingsService` / `SettingsDocument` for settings;
- C1 roles and rules;
- C2 `DashboardService` and K2 `ReportingService` for dashboards and reports;
- `PlatformIntegrationHubService` for connectors.

## Deliver (registry IDs WF12, WF70, WF72, WF73, WF74, WF75, WF76, S12)

**WF70 Functional and industry management kits** (tab `configuration`; `config:view` / `config:manage`)
- **A kit is a versioned bundle**, defined as data in `packages/contracts`. You may add a new file `packages/contracts/src/management-kits.ts`; it is not on the "do not edit" list. A kit contains:
  - default settings values (C3 keys only);
  - task request types (for E37);
  - KPI definitions;
  - report schedules;
  - tab layout suggestions;
  - approval-rule templates (C1 rules format; never weakening platform floors);
  - custom field definitions;
  - observance/industry packs to enable.
- **Ship kits:**
  - one functional kit per department function: brand, content, social, events, field, digital, product marketing, analytics, CRM/email and compliance;
  - one industry kit per existing industry pack (all 22). Derive the industry kits from `INDUSTRY_PACKS`; do not hand-type 22 copies.
- **Lifecycle:** dry-run (a diff of what would change), install (applies through the owning services in one tenant transaction, audited), customize, upgrade (shows the diff) and uninstall (reverts only values still equal to the kit's).
- Installing never removes maker ≠ checker or platform floors. Test that.

**WF72 Custom fields, forms and bounded business rules** (`configuration`)
- **Custom field definitions** per object type (campaign, task, event, asset, lead, engagement): type (text, number, date, enum, multi-enum, boolean, user, money), required flag, validation (min, max, regex limited to a safe subset with a length cap) and help text. Versioned.
- **Forms:** an ordered layout of standard + custom fields per object type and role.
- **Business rules:** a **bounded expression language**. Write a small parser with tests. Do **not** use `eval`, `Function` or a third-party evaluator.
  - It supports field comparisons, AND/OR/NOT, `in`, `isEmpty` and date arithmetic in days.
  - Actions are limited to: require field, show/hide field, set default, add approval step (through C1 rules) and raise warning.
  - Rules are evaluated server-side on save.
- **Values:** stored in a tenant table keyed by (objectType, objectId, fieldId), with RLS.

**WF73 Cross-owner configuration release and rollback** (`configuration`)
- A change package groups pending changes to settings, rules, fields/forms and kits. It shows:
  - impact (which objects and users are affected);
  - simulation results (validation run against current data, without applying);
  - required owner approvals (maker ≠ checker).
- Then a staged release (apply), a monitoring note, and **rollback** to the exact previous versions, all audited.

**WF74 Master data import, validation and reconciliation** (`configuration`)
- CSV upload (size cap 5 MB, row cap 20,000) for products, contacts/accounts (no marketing consent inferred; import consent only if a consent column with source is present), vendors and price lists.
- Mapping UI, preview, validation errors per row, dedupe (exact and normalized keys), conflict choices, then commit in batches, audited.
- No external system calls.

**WF75 Custom KPI, dashboard and report lifecycle** (`configuration`; reuse C2/K2)
- Metric definitions (name, formula over approved existing metrics only, unit, direction), dimensions from an approved list, and saved report layouts.
- Register them with K2 `ReportingService` as tenant report definitions, and with C2 dashboards as widgets.
- Snapshot export and an access recheck at run time.

**WF76 Application support and administrative service** (tab `support`; `support:view` raise/follow, `support:manage` triage)
- Ticket: category, priority, description, screenshot reference and privacy-safe diagnostics (app version, tab, last error code; never tokens or personal data).
- SLA via the WF69 clock; assignment, status, resolution, acknowledgement and reopen.
- Add notification type `support.ticket_updated`.

**WF12 Subscription and offboarding** (`configuration`, admin only)
- Entitlements record: plan name, seat limit, AI budget cap (read from the existing model budget) and module flags.
- Seat usage view and limit enforcement warnings (do not block existing users).
- **Offboarding:**
  - a tenant data export job that produces a JSON+CSV bundle of tenant-owned tables;
  - a delete-request workflow that needs two different admins to approve, records a scheduled date and **never deletes automatically in this tranche** (status `DELETION_APPROVED_PENDING_OPERATOR`).

**S12 Administration & Settings studio:** one `configuration` tab with sections Kits, Fields & forms, Rules, Releases, Imports, KPIs & reports and Subscription. It links to the existing Users & roles, Approval rules, Settings and Audit tabs instead of duplicating them.

## Agent hooks (`apps/api/src/admin-config-agent-hooks.ts`, `X4_AGENT_HOOKS`)
At least:
- `x4-kit-recommendation` (MKT-OPS-001; B01; ON_REQUEST): from the marketing context, which kits to install;
- `x4-config-impact-summary` (MKT-OPS-001; B08; EVENT `CONFIG_RELEASE_PROPOSED`);
- `x4-import-quality-review` (MKT-ANA-001; B07; EVENT `IMPORT_VALIDATED`);
- `x4-support-triage-suggestion` (MKT-OPS-001; ON_REQUEST).

## Web
- `features/configuration/ConfigurationCenter.tsx` (tab `configuration`).
- `features/support/SupportDesk.tsx` (tab `support`).

## Tests (in addition to COMMON)
- Kit dry-run diff, install, uninstall only reverting untouched values; kits cannot weaken floors.
- Expression parser: precedence, a rejection fuzz list (no identifiers outside the field list, no function calls, length cap).
- Rules evaluation.
- Release and rollback restores exact versions.
- Import caps, dedupe and consent handling.
- Offboarding needs two distinct admins and never deletes.
- Support diagnostics redaction.
- Cross-tenant denial.
