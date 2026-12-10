# SaaS integration decisions

## Organization SSO and provisioning

The existing OIDC provider and session owner establish identity. Self-service creation requires signed organization context, a verified email and the signed boolean `marketing_org_owner` claim. Configure and test that claim per trusted issuer before enabling `MARKETING_SELF_SERVE_ONBOARDING_ENABLED` in the API and BFF. An existing organization continues through invitations and membership validation.

For enterprise SSO, the owner must choose the trust model, verified domain process, tenant discovery, credential rotation and emergency access rules. Design SCIM as a tenant-scoped inbound service using the existing users and roles owner. Map external group identifiers to approved role templates. Treat removal as deactivation and session revocation. Confirm retries, audit, duplicate events and restore behavior. Build neither connector until the protocol, provider and dependencies have been reviewed.

## Billing

Use the existing subscription records for internal entitlements. Define provider and finance authority, contract states, tax and invoice requirements, and the difference between a seat limit and billing status. Model events as signed, tenant-bound, versioned receipts with replay protection. Reconcile externally supplied amounts against the existing audit trail. Define who can grant a trial, extend grace, suspend or resume, issue credits and reverse mistakes. Keep export and safety controls available through suspension.

Owner decisions include billing provider, supported countries and currencies, plans, retention and who may initiate a charge. The workspace adds no charging, payment credentials, billing integration or SCIM endpoint.
