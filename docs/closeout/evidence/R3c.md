# R3c shared workspace fields

## Summary

One field implementation supplies the existing X1 and X2 forms. It uses the design system for input layout, action buttons, review feedback and section grouping. Studio uses the same skeleton and feedback system, and shows compile results as badges. List surfaces using these components show a skeleton on load and reuse the empty-state treatment where there are no records.

## Files

- `apps/web/src/features/shared/WorkspaceFields.tsx`, `X1Fields.tsx`, `X2Fields.tsx` and the Studio components
- `apps/web/src/app/design-system.css` and consumer screens for existing X1, X2 and Studio workflows

## Verification

Workspace builds, typechecks and the full workspace suite passed. Chromium verified the loading skeleton, shared form class and empty allocation state. The changes are presentation-only and use existing API routes. Native Prisma generation returned HTTP 403. The workspace checks used the pinned JavaScript client.

![Shared budget workspace form](../screenshots/r3c/shared-fields.png)

![List loading state](../screenshots/r3c/loading-state.png)
