# R3d API code health

## Summary

Root Nest bootstrap imports seven domain modules for operations, governance, planning, channels, performance, workforce and Studio. They register the existing controllers over one provider graph. The route inventory and permissions are preserved. Shared input validators live in `apps/api/src/validation.ts`; consumer-specific errors keep their existing text.

## Files

- `apps/api/src/main.ts`, `app.module.ts`, the domain modules and their controllers
- `apps/api/src/marketing-http.ts` and `validation.ts`
- Controllers and PostgreSQL fixture tests now use typed request and Prisma boundaries

## Verification

Frozen-lockfile install, library builds, workspace typechecks, full workspace tests and the eight authenticated guard PostgreSQL tests passed. The compiled Nest application also served health and verified authenticated and unauthenticated campaign reads. A TypeScript AST count measured a reduction from 1,254 to 620 explicit `any` annotations across API source and tests, including a reduction from 558 to 19 in production source.

Native Prisma generation returned HTTP 403. The local checks used the pinned Prisma JavaScript client. No Prettier version appears in the lockfile, so formatter configuration was skipped.

The integration branch subsequently added the campaign phase and portfolio reads. The planning module retains both of them and their existing access rules. Two focused suites passed five checks covering PostgreSQL portfolio behavior and the API authorization inventory.
