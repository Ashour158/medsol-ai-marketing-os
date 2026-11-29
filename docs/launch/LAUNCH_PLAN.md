# 5-day pilot launch plan (Claude + Codex in parallel)

> **29 Nov 2026 — deployment postponed by the product owner.** The next 24 hours build every remaining blueprint capability first (see [Build-24 plan](../build24/PLAN.md)). The pilot package (K4), runbook and acceptance gates below stay valid and resume after Build-24.

**Start:** 28 Nov 2026 · **Launch target:** Day 5 (go/no-go), with Day 4 as the earliest possible launch.
**Engines approved:** E37 Marketing Work Management, E38 Marketing Planning & Budget, E39 Events & Field Marketing, WF42 Daily/weekly operating cadence, WF43 Creator partnerships (initial v2.2 scope: 39 engines / 43 workflows; later amendments expand post-pilot targets only).

The v2.4 department-operations and v2.5 application/AI workforce amendments are post-pilot planning only; they add no Day 1–5 implementation or launch gate and grant no external-effect authority.

## What "launch" means in 5 days
**v1.0-pilot:** real users from Medsol plus up to 2 design-partner tenants sign in with SSO on a persistent hosted environment and run marketing day to day. That covers:
- dashboards, the marketing calendar, campaigns and briefs;
- **real AI drafting** with a budget cap;
- creative and approvals under role-based rules;
- tasks, notifications and reports;
- settings and user management.

**Not in a 5-day launch:** automatic posting to social networks and bulk email to customers. Meta, LinkedIn, TikTok and similar platforms require app review, which takes weeks. At launch, approved content is **exported** (copy/download plus calendar) and posted by the team; the in-app record keeps the approval evidence. Live channels follow as R2 once provider access is granted.

## Ownership: who builds what
| Day | Claude (this session) | Codex (paste prompt) |
|---|---|---|
| 1 | **K0** contracts + engine approval (done) · **K1** app shell & managed tabs (`/app/[tab]` routes, permission-aware navigation, admin tab layout API/UI) | **C1** Users, roles & approval rules (permission resolution API, custom roles, user admin, brand scope, rules engine wired into ApprovalService) |
| 2 | **K2** Notifications & reporting (in-app inbox, email/webhook adapters off by default, preferences, report catalog, CSV/printable exports, scheduled reports) | **C2** Dashboards (executive, campaigns, approvals & workload, calendar/moments, AI usage & cost; saved per-user layouts) |
| 3 | **K3** Real AI drafting enabled behind budget + evals; WF42 daily brief; calendar moment → draft content plan | **C3** Settings & app management center (typed settings persistence, industry packs, brand settings, feature switches, integrations overview, audit viewer) |
| 4 | **K4** Integrate all branches, deploy to the chosen host, seed tenants, Playwright acceptance of named journeys, backup/restore rehearsal | **C4** Hardening: accessibility, empty/error states, E2E for admin/dashboards/settings, fixes from the acceptance list |
| 5 | Go/no-go, runbook, release tag, first-user onboarding | Standby fixes |

## Shared contracts (already on the branch; both sides must use them)
- `packages/contracts/src/access-catalog.ts`: 45 fine-grained permissions (`module:action`), each mapped to the legacy coarse permission; 8 role templates; `validateRolePermissions`; `legacyRoleTemplate`; lockout guard.
- `packages/contracts/src/workspace-tabs.ts`: 28 managed tabs; `visibleTabs()`; `validateTabLayout()` (locked tabs cannot be disabled).
- `packages/contracts/src/launch-settings.ts`: typed `SETTINGS_SCHEMA` (no secrets), `NOTIFICATION_EVENT_TYPES` (critical events cannot be muted), `requiredApprovalSteps()` with platform floors.
- `apps/web/src/lib/workspace-session.ts`: `WorkspaceSession`, `can()`, `apiJson()`.
- `AGENTS.md`: repository rules Codex reads automatically.

## API namespaces (prevents collisions)
| Owner | Routes |
|---|---|
| C1 | `/marketing/me/permissions`, `/marketing/admin/users*`, `/marketing/admin/roles*`, `/marketing/admin/rules*` |
| C2 | `/marketing/dashboards*` |
| C3 | `/marketing/admin/settings*`, `/marketing/admin/audit*`, `/marketing/admin/integrations-overview` |
| K1 | `/marketing/workspace/layout*` |
| K2 | `/marketing/notifications*`, `/marketing/reports*` |
| K3 | `/marketing/brief*`, `/marketing/calendar/plan-proposals*` |

Web: Codex features live in `apps/web/src/features/<name>/`; Claude mounts them into tabs in the shell. Codex does not edit `apps/web/src/app/page.tsx` or the shell files.

## Merge protocol
1. Merge PR #202 (calendar, industry packs, contracts) into `main` first. Every tranche branches from `main` after that, or from `claude/stoic-hawking-uj6x8o` if #202 is still open.
2. Each tranche gets its own PR. When two tranches touch the route-count tests, the second merges `main` and **adds** both route sets.
3. A tranche is done when `pnpm -r typecheck` and `pnpm -r test` pass, CI is green (including migrations + RLS census), and the PR lists exactly what was tested.

## Decisions needed from the product owner (by Day 3)
1. **Hosting**: options are (a) one VPS with Docker Compose + managed Postgres, (b) Render/Railway/Fly, or (c) Azure App Service + Azure Database for PostgreSQL (fits Entra ID SSO).
2. **AI provider key** for real drafting (Anthropic or OpenAI) and a monthly budget cap.
3. **SSO app registration** for production (Entra ID tenant/app) and the pilot user list with roles.
4. **Email sender** for notification emails (SMTP/SES/SendGrid), or in-app only at launch.

## Launch gates (Day 5 go/no-go)
- Two-tenant isolation and revoked-user tests pass on the deployed build.
- Every route is in the permission registry; role templates behave as specified; maker ≠ checker holds.
- Named journeys pass on the deployed build:
  - sign in → dashboard → calendar → brief → AI draft → review → approve → export → report → notification;
  - admin creates a role, invites a user, changes a setting, reorders tabs.
- Backup and restore rehearsed; runbook and rollback written; AI budget cap active; external-effects kill switch ON.
