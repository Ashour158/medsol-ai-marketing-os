# Data processing agreement: DRAFT for legal review

- **Roles:**
  - the customer is the **controller**;
  - **[Provider legal name]** is the **processor**;
  - the sub-processors are listed in `SUBPROCESSORS.md`.
- **Subject matter:** providing the marketing operations platform for the term of the agreement.
- **Categories of data subjects:** the customer's staff and agency users. Where the customer's legal basis is approved, its customers' and prospects' contacts.
- **Categories of data:**
  - identity and contact data of users;
  - marketing content;
  - audience and contact data, only once the consent model is approved;
  - audit and security logs.
  
  No special-category health data is to be uploaded about patients. **[Counsel to confirm for healthcare customers.]**
- **Instructions:** process only on documented instructions, which are configured through the product's settings and approvals.
- **Confidentiality:** personnel with access are bound by confidentiality obligations.
- **Security measures (Annex II):** as described in `SECURITY.md`:
  - row-level tenant isolation;
  - OIDC plus server sessions;
  - permission checks on every route;
  - maker ≠ checker approvals;
  - AES-256-GCM encrypted file storage;
  - TLS with HSTS;
  - audit trail;
  - rate limits;
  - redacted logs;
  - backups with a restore drill.
- **Sub-processors:** the customer gives general authorization. New sub-processors are notified **[30]** days ahead, with a right to object.
- **Assistance:** help with data-subject requests, using export, correction and erasure tools, and with DPIAs.
- **Breach notification:** without undue delay, and within **[48] hours** of becoming aware.
- **Return and deletion:** at the end of the term, the processor provides a portable export, then completes governed erasure with a certificate. Backups expire within **[N] days**.
- **Audits:** on reasonable notice, through documentation and **[third-party reports when available]**.
- **Transfers:** **[mechanism, for example SCCs]**.
