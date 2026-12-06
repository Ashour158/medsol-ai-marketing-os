# Milestone M1 Scope & Strict File Ownership

## Owned Files (M1 MAY create/edit ONLY these)
1. **CSS & Theme Tokens:**
   - `apps/web/src/app/design-system.css`
   - `apps/web/src/lib/k6.ts` (and `apps/web/src/lib/k6.test.ts` if adding semantic helper tests without breaking existing assertions)
2. **New Shared Sanctuary Primitive Kit:**
   - `apps/web/src/components/sanctuary/index.ts`
   - `apps/web/src/components/sanctuary/PageHero.tsx`
   - `apps/web/src/components/sanctuary/MetricStrip.tsx`
   - `apps/web/src/components/sanctuary/SanctuaryCard.tsx`
   - `apps/web/src/components/sanctuary/SubTabPills.tsx`
   - `apps/web/src/components/sanctuary/FilterBar.tsx`
   - `apps/web/src/components/sanctuary/DataTable.tsx`
   - `apps/web/src/components/sanctuary/FeedbackStates.tsx`
   - `apps/web/src/components/sanctuary/ActionDrawer.tsx`
3. **Journey IA & Pure Unit Tests:**
   - `apps/web/src/lib/workspace-journey.ts`
   - `apps/web/src/lib/workspace-journey.test.ts`
4. **Shell, Home, Dashboards, Shared Feature Utilities & Routing Entrypoints:**
   - `apps/web/src/app/app/workspace-shell.tsx`
   - `apps/web/src/app/app/home-tab.tsx`
   - `apps/web/src/features/dashboards/DashboardsHome.tsx`
   - `apps/web/src/features/dashboards/charts.tsx`
   - `apps/web/src/app/app/tab-content.tsx`
   - `apps/web/src/app/app/feature-tabs.tsx`
   - `apps/web/src/features/shared/*` (`WorkspaceFields.tsx`, `ConfirmDialog.tsx`, `RecordSummary.tsx`, etc.)
5. **Thin Delegating Workspace Wrappers (NEW files only — so M2–M5 never edit `tab-content.tsx` or `feature-tabs.tsx`):**
   - For `tab-content.tsx` direct/composite tabs:
     - `apps/web/src/features/repurposing/CreativeWorkspace.tsx` (M3 entry)
     - `apps/web/src/features/education/EmailWorkspace.tsx` (M4 entry)
     - `apps/web/src/features/knowledge/KnowledgeWorkspace.tsx` (M4 entry)
     - `apps/web/src/features/integrations/IntegrationsWorkspace.tsx` (M5 entry)
     - `apps/web/src/features/approvals/ReadinessWorkspace.tsx` (M4 entry)
     - `apps/web/src/features/trends/MarketIntelligenceWorkspace.tsx` (M4 entry)
     - `apps/web/src/features/reports/PerformanceWorkspace.tsx` (M4 entry)
     - `apps/web/src/features/quality/OperationsWorkspace.tsx` (M5 entry)
   - For `feature-tabs.tsx` composite multi-module tabs (thin verbatim delegates; exact list confirmed by Explorer 3):
     - `apps/web/src/features/notifications/InboxWorkspace.tsx` (M2 entry)
     - `apps/web/src/features/support/SupportWorkspace.tsx` (M2 entry)
     - `apps/web/src/features/company/CompanyWorkspace.tsx` (M2 entry)
     - `apps/web/src/features/planning/GoalsWorkspace.tsx` (M2 entry)
     - `apps/web/src/features/content/ContentWorkspace.tsx` (M3 entry)
     - `apps/web/src/features/collateral/CollateralWorkspace.tsx` (M3 entry)
     - `apps/web/src/features/media/MediaWorkspace.tsx` (M3 entry)
     - `apps/web/src/features/ugc/UgcWorkspace.tsx` (M3 entry)
     - `apps/web/src/features/approvals/ApprovalsWorkspace.tsx` (M4 entry)
     - `apps/web/src/features/wiring/AgentsWorkspace.tsx` (M5 entry)
     - `apps/web/src/features/admin-access/UsersWorkspace.tsx` (M5 entry)
     - `apps/web/src/features/settings/SettingsWorkspace.tsx` (M5 entry)
     - `apps/web/src/features/configuration/ConfigurationWorkspace.tsx` (M5 entry)
6. **Contracts i18n Dictionary:**
   - `packages/contracts/src/pilot-messages.ts` (append-only new Sanctuary EN→AR keys; preserve all existing keys and 8 pilot guides)

## Strictly Forbidden Files (Owned by M2–M5, API, BFF, or E2E Track)
- NEVER edit `apps/web/src/app/*-studio.tsx`, `apps/web/src/app/page.tsx`, `apps/web/src/app/app/tab-management.tsx`, or any existing feature files outside `dashboards/` and `shared/`.
- NEVER edit `apps/api/**`, `apps/web/src/app/api/**`, `packages/contracts/src/workspace-tabs.ts`, `package.json`, or `pnpm-lock.yaml`.
- NEVER edit E2E test files (`apps/web/e2e/**`, `TEST_INFRA.md`, `TEST_READY.md`).

## Verification Requirements
All must pass independently after Worker's final edit:
1. `flock /tmp/medsol-web-build.lock pnpm --filter './packages/**' build`
2. `pnpm --filter @medsol/contracts test` (178+ tests)
3. `pnpm --filter @medsol/web typecheck`
4. `pnpm --filter @medsol/web test` (247+ tests + expanded `workspace-journey.test.ts`)
5. `flock /tmp/medsol-web-build.lock pnpm --filter @medsol/web build`
6. `pnpm --filter @medsol/web test:browser` (51 Chromium tests)
