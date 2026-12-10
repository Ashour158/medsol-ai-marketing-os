# R3g planned media buying

## Summary

Campaign strategy tactics now contain dated flights and placements. The same draft and independent approval own the breakdown. The approved Strategy view shows each budget, a linear daily pace, simulated cost and variance, and projected or simulated cost per KPI. Missing denominators are shown as unavailable. The API marks all media results as planned and simulated with external effects disabled.

## Files

- `apps/api/src/campaign-strategy.ts` and `media-flight-planning.ts` validate and project the existing approved strategy document.
- `apps/web/src/features/planning/MediaFlights.tsx` supplies the flight editor and report in the Strategy tab.
- The advertising persona AG-ADS and registry entries E06, WF34 and WF59 describe the planning scope. No new API route, table, approval process or dependency was needed.

## Verification

Workspace package build, typecheck and the full workspace suite passed. A focused rerun passed three pacing and budget unit tests and the PostgreSQL campaign strategy workflow, which saved, approved and reloaded flight and placement rows. Chromium verified the simulated pacing table with a fixture campaign. Native Prisma generation returned HTTP 403, so PostgreSQL checks used the pinned JavaScript adapter.

## Limits

Pacing is an even daily budget schedule. Simulated results are entered in the strategy and carry no provider or finance authority.

![Simulated media flight and placement pacing](../screenshots/r3g/simulated-media-pacing.png)
