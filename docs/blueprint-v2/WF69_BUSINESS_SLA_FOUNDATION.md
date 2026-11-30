# WF69 – business calendar and SLA clock foundation

## Canonical ownership and non-overlap

This branch is based on v2.5 candidate #208 at 39b6b8f87dadb2e975208e1d984f68490c3ba0fa. It extends the existing community case owner and its existing worker, audit and PostgreSQL test path. No additional worker, notification engine, task table, workflow service, settings schema, authorization route or UI shell is introduced. Claude's application management, role/approval, dashboards and calendar work and #209's output acceptance work are out of scope.

## Executable behavior

- Versioned elapsed and business-time policy; IANA timezone, weekly working windows, breaks, explicit local holiday dates, minute-aligned calendar and exact millisecond accounting.
- Deterministic due/warning calculation and event ledger projection with allowed pause reason, reviewed event reference, terminal states, accumulated paused/working time, original deadline, immutable historical breach and duplicate/event-order rejection.
- Warning and breach candidate keys for an existing future durable outbox integration. These are not dispatched by this helper. The helper does not confer authority or validate a human review record; callers must enforce and persist authorization.
- Existing community safety floors remain elapsed hours (urgent 1, high 4, normal 24, low 72), including weekends, with no pauses. The existing case service persists its deadline and existing worker remains the only case escalation authority.
- Existing community case reopen semantics represent a new review episode; the existing historic audit record survives reopening.

## Evidence and limitations

The exact committed clock source (Git blob dc95bdf5982b3e8f01616af6c1a2c8a81a6027c9) was copied into the local execution environment and matched by git hash-object. Standalone TypeScript strict compile with noUncheckedIndexedAccess and exactOptionalPropertyTypes passed. Six Node assertion smoke groups passed against the compiled source: weekend/holiday/break, exact milliseconds, DST, pause/warning/breach, terminal historical breach and invalid transitions. Vitest and PostgreSQL regression cases are added to the repository but full repository clone, pnpm, browser and database checks are unavailable locally. Exact-head CI and integration review remain necessary.

Bounds: calculations are limited to a 90-day search/replay horizon and 100 lifecycle events. Reaching a target is treated as breach (inclusive deadline convention). The IANA timezone database must be pinned/recorded by the eventual durable policy owner for replay across runtime upgrades. Explicit holidays are not an automatically verified national holiday feed. Generic policy activation, tenant configuration, persistent immutable policy/calendar snapshots, extensions, cross-domain clock ledger, recipient routing, UI and reporting remain required. WF69 is not fully accepted; registry state and existing release gates are unchanged. No external effects.
