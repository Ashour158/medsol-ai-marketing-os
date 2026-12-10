# R3b guided configuration forms

## Summary

Configuration releases, conditional field rules, form-value previews, data imports, SLA windows, internal entitlements, corrective actions and retrieval evaluations now use guided fields. Offline signed inputs use a package file selector. Existing technical payloads remain editable through an explicit advanced JSON option. Calendar, Dashboards, approved voice guidelines and access administration select brands by name. Quality comparisons use campaign names and offer reviewed source names as suggestions. Advertising recommendations use named fixture references, Connections renders readable outcomes and the default executive dashboard shows current decision counts.

## Files

- Shared guided fields and package controls in `apps/web/src/features/shared` and `apps/web/src/lib`
- Configuration Center, settings, Workflow and Blueprint Studio, and related internal operator tools
- The Calendar brand projection and route inventories. The new projection uses the existing editorial Calendar permission and tenant scope.

## Verification

Workspace library builds, workspace typechecks and full workspace tests passed. The final web test run passed 198 tests. Nine PostgreSQL publication and custom form rule tests passed in a fresh database. Twenty-four focused PostgreSQL quality, guideline and reconciliation checks also passed. Chromium verified adding a typed configuration setting and loading Calendar data using a named brand. It also checked the executive summary, brand selector and zero counts with fixture data. Native Prisma generation returned HTTP 403 and the PostgreSQL checks used the pinned JavaScript adapter.

## Limits

Complex rule trees and portable signed manifests retain an advanced input path. Guided plan allocation and conversion forms are delivered in R3a.

![Guided configuration release](../screenshots/r3b/guided-configuration.png)

![Calendar brand picker](../screenshots/r3b/calendar-brand-picker.png)

![Executive dashboard summary](../screenshots/r3b/executive-dashboard.png)
