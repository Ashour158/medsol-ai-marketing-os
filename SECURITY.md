# Security policy

## Reporting a vulnerability
Report suspected vulnerabilities privately to the product owner. Do not open a public issue. Include the steps to reproduce, the affected version or commit, and the impact. We acknowledge reports within 3 business days and agree a disclosure date with you. The owner must publish a dedicated security contact before launch.

## How the platform protects customer data
- **Tenant isolation:**
  - Every tenant-owned table carries `organizationId` and enforces PostgreSQL `FORCE ROW LEVEL SECURITY`. CI fails if any tenant table lacks it.
  - The tenant comes only from the verified identity, never from request input.
- **Authentication:** OIDC (Microsoft Entra or an approved IdP). Each request also needs a server-side session. Session cookies are encrypted, HttpOnly and SameSite.
- **Authorization:**
  - Every API route maps to a permission on the server; unknown routes are refused.
  - Approvals are maker ≠ checker: no user approves their own submission.
- **Encryption:** stored documents and rendered files are encrypted with AES-256-GCM. TLS with HSTS is enforced at the edge.
- **Audit:** every state change writes an audit event in the same transaction. Retention is configurable per tenant (default 7 years).
- **Abuse limits:** per-tenant and per-user rate limits, and a capped bucket for unauthenticated onboarding.
- **Logging:** structured logs with request and tenant ids. Tokens, credentials, emails and keys are redacted.
- **No external effects by default:** posting, sending, ad spend and model calls stay simulated until the owner approves each one by name.
- **Data lifecycle:**
  - Tenants can get a portable export with checksums.
  - Offboarding is approved by an independent administrator.
  - The final erasure removes every tenant row and file and issues a certificate (`docs/operations/TENANT_OFFBOARDING.md`).
- **Supply chain:**
  - Every CI run produces a dependency audit and SBOM evidence.
  - No new runtime dependencies are added without approval.
  - CI rejects committed private keys.

## Supported versions
Only the latest release on `main` receives security fixes during the pilot.
