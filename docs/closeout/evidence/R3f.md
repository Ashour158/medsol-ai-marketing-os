# R3f SaaS foundations

## Summary

The proposed blueprint amendment registers E47–E50 and WF86–WF90. It records the existing design-system baseline and the separately reviewed operations work. Eligible users can create a tenant and its first administrator in one audited transaction, then continue through Company Setup. The workspace reads the user's language preference, sets Arabic language and right-to-left direction, and links to help for the current tab. Tenant settings own optional help and usage collection. Internal reports display daily workspace-open counts for the preceding 30 days.

## Files

- The blueprint and typed registry define the proposed capabilities and remaining acceptance.
- The API OIDC, tenant, settings and usage owners handle provisioning, preferences and tenant-scoped counts. The Prisma migration installs FORCE row-level security.
- The web OIDC callback, onboarding form, workspace shell and Reports implement the normal user flow.
- [SSO, SCIM and billing design](../../operations/SSO_SCIM_AND_BILLING_DESIGN.md)

## Verification

The local workspace install, package builds, typechecks and test suite passed with the pinned Prisma JavaScript client. Five focused checks passed, including signed-claim validation, first-admin provisioning and writes in a fresh PostgreSQL schema. Chromium verified the Arabic shell, contextual help and the opt-in usage event with a fixture session.

## Limits

Operators must enable self-service and configure the trusted OIDC issuer to provide verified email, signed organization and first-administrator claims. The browser screenshot used fixture responses. Native Prisma engine download returned HTTP 403. SSO, SCIM, billing and independent acceptance require owner review.

![Arabic workspace with contextual help](../screenshots/r3f/arabic-workspace.png)
