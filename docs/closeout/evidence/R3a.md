# R3a money inputs

## Summary

The finance, field, events, engagement, portfolio, advertising fixture and pricing screens accept amounts in the named currency. Forms convert these amounts to the existing API precision. Inputs support currencies with zero, two or three decimal places and preserve the six-decimal precision of Performance fixtures. Exchange rates are entered per whole currency and converted exactly to the server rate scale.

## Files

- `apps/web/src/features/shared/MoneyInput.tsx` and `apps/web/src/lib/ui-format.ts` hold the reusable input and conversion logic.
- The affected screens in `apps/web/src/features` and Performance studios use the shared input and formatter.
- Existing read projections in `apps/api/src` include currency metadata for the relevant organization, purchase or claim. Request amount fields and routes retain their existing types.
- The registry records the presentation change on E38, WF49, WF52, WF53, WF56, WF61, WF65 and WF67.

## Verification

- Frozen-lockfile install, workspace package builds, `pnpm -r typecheck` and the full workspace suite passed. The suite passed 1,558 tests.
- The X1, X2, Y3, Z6b planning and Performance PostgreSQL suites passed 23 tests after applying 111 migrations to a fresh database.
- Chromium received a simulated planning response and verified that entering 1250.375 KWD sends 1250375 and rejects excess precision. It also verified the KWD advertising fixture and its formatted spending summary.
- Native Prisma generation returned HTTP 403 for the engine download. The local checks used the pinned Prisma JavaScript client and PostgreSQL adapter.

![Budget allocation entry in KWD](../screenshots/r3a/budget-entry.png)

![Advertising fixture budget in KWD](../screenshots/r3a/advertising-fixture.png)
