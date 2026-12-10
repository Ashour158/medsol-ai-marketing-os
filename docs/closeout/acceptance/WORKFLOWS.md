# Acceptance checklists — Workflows

Generated from the registry on 2026-12-09 (99 items). Do not edit by hand; regenerate with `node scripts/closeout/acceptance-pack.mjs`.

Accept an item only when every box is ticked by someone other than its builder. An item can be marked COMPLETE in the registry only when it is accepted here, nothing is listed under "Not built yet", and every owner decision it needs has been made and verified.

### WF01 — Tenant and agency onboarding

**Goal:** Tenant and agency onboarding; v2.5: organization teams/branches, delegated access, guided setup and recertification

**Delivered — verify each:**
- [ ] departments, teams, branches and regions with heads and reporting lines; agency renewal after revocation or expiry; an agency-side client list _(R5b)_
- [ ] two-sided agency relationship (the agency accepts a grant before it can be used). R5e enforces restricted brand membership on daily campaign, content, calendar and approval reads and writes. Independent two-brand acceptance remains. R6d adds read-only campaign navigation for accepted client-brand grants. Independent acceptance remains. R7a verifies accepted agency campaign reads and rejects reads after revocation with the restricted runtime role _(R5c)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Set up commercial entitlements and billing.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF02 — Brand intelligence onboarding

**Goal:** Brand intelligence onboarding; v2.5: company context, documents and approved brand examples

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** License data sources (listening, competitors, trends, web acquisition).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF03 — Social account connection

**Goal:** 

**Delivered — verify each:**
- [ ] independent simulation receipt for existing unconnected destinations _(Build-24 X6)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF04 — Marketing strategy

**Goal:** Marketing strategy; v2.4: approved objectives/programs and capacity-bound scenarios; v2.5: scenario planning, approved objective and decision record

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF05 — Campaign plan and calendar

**Goal:** Approved campaign editorial coordination, timing constraints and version-bound publication schedule; v2.4: tactics, shared calendar and channel collision/frequency checks; launch dependencies; v2.5: advertising media plan and department kit coordination

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF06 — Content production

**Goal:** Creative production with editable source, verified raster and rendition lineage; v2.4: versioned proofing, links/QR, print and localization checks; v2.5: licensed templates/examples and exact revision acceptance

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF07 — Content approval

**Goal:** Content approval; v2.4: exact review of source revisions and all derivative/channel/locale scope; v2.5: step criteria and independent exact approval; no score overrides floor

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF08 — Social publishing

**Goal:** Approved exact social publication intent, mock transport and reconciliation; v2.4: release preflight and evidence of actual publication, not export

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF09 — Community response

**Goal:** Synthetic community intake, assignment, independent closure and reopening; v2.4: case routing, SLA and restricted safety escalation WF64

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts; Name qualified professionals (regulatory, legal, crisis, PR) who sign off.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF10 — Crisis response

**Goal:** Risk-prioritized crisis escalation, independent internal review and incident response; v2.4: authorized containment, continuity and corrections

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts; Name qualified professionals (regulatory, legal, crisis, PR) who sign off.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF11 — Analytics and learning

**Goal:** Reviewed evidence, funnel and currency-separated monetary reconciliation, optimization; v2.4: measurement dictionary, data freshness, outcome closeout and reviewed lessons; v2.5: governed metric/report definitions, workforce review and experiment library

**Delivered — verify each:**
- [ ] results flow back to the strategy as a human-approved draft proposal (E23). Verified revenue, causality (lead counts are correlation, not attribution) and independent acceptance remain _(Part XV R8)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect CRM, analytics and finance sources of record.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF12 — Subscription and offboarding

**Goal:** Subscription and offboarding; v2.5: subscription entitlements, seat/usage limits, billing dispute and safe offboarding

**Delivered — verify each:**
- [ ] read-only active-seat and canonical model-budget usage projection _(Build-24 X4)_
- [ ] Delivered internal entitlement and seat gate on invite/enable, bounded export and independently scheduled deletion _(Close-out Y2)_
- [ ] governed tenant erasure as the final offboarding step: a platform-operator command (no HTTP route) that refuses unless the request is READY_FOR_HANDOFF, independently approved, past its waiting period and exported (or the export was declined), then removes every tenant row in one RLS-scoped transaction and the tenant files, and issues a SHA-256 erasure certificate; runbook docs/operations/TENANT_OFFBOARDING.md _(R4)_
- [ ] erasure removes agency grants both ways and purges the tenant's S3 media versions (object-locked versions reported for a re-run). Audit (6 Dec 2026): S3 media purge runs through the tenant-erasure CLI (--media-only), not the in-app erasure request _(R5c)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Set up commercial entitlements and billing.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF13 — AI provider lifecycle

**Goal:** AI provider lifecycle; v2.4: provider health and bounded fallback/renewal with no silent reroute; v2.5: company model policy, playground budget, benchmarking and revoke

**Delivered — verify each:**
- [ ] canonical budget visibility and deterministic no-fallback benchmark _(Build-24 X6)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose an AI provider and supply its key.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF14 — MCP server lifecycle

**Goal:** MCP server lifecycle; v2.5: signed skills and MCP capability/permission lifecycle

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Approve remote tool execution (MCP/A2A) and external editor hand-off.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF15 — Enterprise platform connection

**Goal:** Enterprise platform connection; v2.4: connector capability, health, quota and change/revocation handling; v2.5: integration admin health, mapping, revoke and staged import

**Delivered — verify each:**
- [ ] simulation capability catalog, exact review and canonical revocation _(Build-24 X6)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF16 — Contact and consent intake

**Goal:** Synthetic contact, explicit purpose and immutable consent/suppression; v2.4: account/lead dedupe and purpose separation

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Approve the legal consent model and import real contacts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF17 — Email campaign

**Goal:** Consent-bound email journey and mock transport; v2.4: cross-channel pressure and preview/QA, suppression at send

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF18 — Delivery and preference event

**Goal:** Provider-shaped feedback, hard-bounce/complaint suppression, replay and receipt verification; v2.4: provider-backed deliverability, sender health and exception work

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF19 — Brief to creative design

**Goal:** Brief to layered editable design, verified render and independent rights review; v2.4: service brief intake, review rounds and exact derivative evidence; v2.5: typed forms, editable templates, inspiration and annotated feedback

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF20 — Web source acquisition

**Goal:** Governed source authorization, acquisition quarantine, provenance and evidence review; v2.5: document and competitive source rights and quarantine

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** License data sources (listening, competitors, trends, web acquisition).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF21 — Market report

**Goal:** Reviewed market diagnostics, source references, freshness and approved report; v2.5: research templates, comparison evidence and reviewed response

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** License data sources (listening, competitors, trends, web acquisition).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF22 — Settings and privilege change

**Goal:** Settings and privilege change; v2.5: organization/access scopes and fields, delegation, recertification, reauth, user settings and owner-controlled rules

**Delivered — verify each:**
- [ ] company setting to require multi-factor sign-in (amr evidence), self-service session list and sign-out, administrator sign-out everywhere, invitation renew/withdraw with a validity window, and approval delegation _(R5b)_
- [ ] step-up re-authentication for every administrative change (security.stepUpMinutes, default 30 minutes). R5d makes pending level, vote counts, active approval cover and expiry visible in the approval inbox. Independent acceptance remains. R5e limits daily routes and notifications to verified brand assignments and preserves the default deny for other routes. Independent acceptance remains. R5h shows the fresh sign-in requirement in the workspace and returns to the same tab after successful authentication. Hosted step-up journey verification remains. R6e exposes and audits brand restrictions, revokes affected sessions and skips layout for restricted users. R6i narrows creator write gates to their route permissions and focuses the step-up sign-in link. R7a exercises service integration with a restricted PostgreSQL role. Hosted independent access acceptance remains. R7b uses the canonical built-in and custom role assignment control and displays saved claims-review requirements _(R5c)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF23 — Brand revision

**Goal:** Brand revision; v2.5: brand voice calibration, source revision and qualified review

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF24 — Price and promotion proposal

**Goal:** 

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect payments, inventory and accounting systems.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF25 — Product and portfolio lifecycle

**Goal:** Product and portfolio lifecycle plus v2.3 portfolio strategy: lifecycle stage, investment and market priority per product, launch planning; v2.4: launch-readiness dependencies WF55, market/product change impact

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF26 — Loyalty and retention journey

**Goal:** Loyalty and retention journey; v2.4: retention and loyalty authority; customer education WF68 complements it

**Delivered — verify each:**
- [ ] balanced synthetic journal projected from canonical independent approvals and reviewed reward catalogue _(Close-out Y5)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect payments, inventory and accounting systems.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF27 — Agent factory and registration

**Goal:** Agent factory and registration; v2.5: tenant agent setup, specialist job manifest, supervised qualification/playground, examples, model/tool policy and staged activation

**Delivered — verify each:**
- [ ] canonical profile drafts and independently reviewed deterministic qualification _(Build-24 X5)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose an AI provider and supply its key.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF28 — Multi-agent team assembly

**Goal:** Multi-agent team assembly; v2.5: permissioned collaboration, typed handover and chat-to-task assembly Close-out round 2 (30 Nov 2026, in-house): delivered runtime handover validation. Each member's input and output types are signed into its release step contract. A finished member's result is sealed as a typed handover envelope (type, producer, payload digest; a missing or malformed payload is refused). The next member starts only when the nearest upstream agent's envelope has exactly the type it expects (results carried over by a run migration included); otherwise the run blocks with an audited HANDOVER_TYPE_MISMATCH. Delivered chat-to-team assembly: a conversation owner or member turns a WF79 conversation into a TEAM draft. The conversation's agent comes first, then canonical agents named in it, in order of first mention, with chained handover types. The draft goes through the normal compile, review and release path, and no agent is created. Remaining: permissioned parallel collaboration and independent acceptance.

**Delivered — verify each:**
- [ ] persistent agent teams of up to eight canonical agents with typed handovers (each member receives what the previous one hands on), compiled through the existing agent-release owner (exact, trusted, active releases and safe capabilities) into a reviewed offline workflow; teams reference agents and create none _(Close-out K9)_
- [ ] agent steps that become ready together on parallel branches are claimed in one fenced transaction and run concurrently (at most 4 per run), each result checkpointed separately under the lease; a failed branch is quarantined without discarding the others, and the start is audited (DAG_PARALLEL_AGENTS_STARTED) _(Part XV C9a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF29 — Workflow design and release

**Goal:** Workflow design and release; v2.5: user-managed no-code workflow and typed forms/acceptance/SLA, validate/simulate/approve/release/migrate/retire

**Delivered — verify each:**
- [ ] the Workflow Studio authoring, compile and governed release screens with typed step contracts _(Close-out K9)_
- [ ] runtime enforcement of signed step contracts (deadline and acceptance criteria travel with the gate; approval refused until every criterion is confirmed; overdue gates escalate through the cadence/notification queue) and moving in-flight runs to a newer release (completed non-gate steps carry over with their prerequisites; review gates re-run because approvals are bound to their release) _(Close-out Z2)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF30 — Blueprint compilation and deployment

**Goal:** Blueprint compilation and deployment; v2.5: natural-language draft, signed kit/reference dependency compiler, isolated test and controlled configuration release

**Delivered — verify each:**
- [ ] the staged blueprint compile pipeline (blueprint §13.3 stages through PACKAGE) and offline-signable manifest; SIGN/STAGE/PROMOTE stay with the trusted key holder and two administrators _(Close-out K9)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose an AI provider and supply its key.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF31 — Skill and learning release

**Goal:** Skill and learning release; v2.4: human-accepted quality corrections and outcome evidence, evaluated release; v2.5: approved prompt/skill library, held-out evaluation, teaching feedback, benchmark, human release and rollback

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF32 — Landing page and form conversion

**Goal:** Immutable internal landing/form revision, exact approval and synthetic contact submission; v2.4: form and website maintenance handoffs WF58; no parallel CMS

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Approve the legal consent model and import real contacts; Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF33 — Lead enrichment and CRM handoff

**Goal:** BANT/ICP review, consent-gated synthetic CRM handoff and immutable ambiguous outcome; v2.4: lead ownership, SLA, acceptance/recycle and feedback WF57

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect CRM, analytics and finance sources of record.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF34 — Paid advertising

**Goal:** Paid advertising; v2.4: WF59 read-only analysis before R5; no spend or targeting changes before existing gates; v2.5: dedicated advertising department AG-ADS: account hierarchy, audience/keyword, media budget, creative, tracking, approved live release/reconciliation R5

**Delivered — verify each:**
- [ ] The approved strategy document owns planned flight and placement budgets. E16 live connectors (2 Dec 2026): read-only GA4, HubSpot, Google Ads and Meta Ads measurement sync matched by campaign code, recorded quarantined for independent review, no currency conversion; ad spend writes stay off _(Round 3g)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF35 — Messaging WhatsApp SMS etc

**Goal:** Messaging WhatsApp SMS etc; v2.4: service vs promotion purpose and cross-channel pressure

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts; Approve the legal consent model and import real contacts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF36 — Proactive market and event watch

**Goal:** Persistent exact-topic watch, due evaluation, scheduling, evidence-change notification and lawful acquisition; v2.4: governed watch health, freshness and escalation; v2.5: competitor profile watch, provenance and deduplicated alert

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** License data sources (listening, competitors, trends, web acquisition).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF37 — Search, SEO and AI discovery review

**Goal:** Reviewed search diagnostics and structured-data drafts, verified site ownership and search connector; v2.4: website maintenance WF58 and verified indexing/quality observations

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF38 — Customer insight and feedback research

**Goal:** Governed customer feedback and reviewed research with cohort boundaries; v2.4: insight-to-action feedback loop, sampling and evidence

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect CRM, analytics and finance sources of record.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF39 — PR and earned-media approval and monitoring

**Goal:** PR, earned media risk assessment, approval and authorized monitoring; v2.4: internal classified communications WF62, public corrections and response handoff

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Name qualified professionals (regulatory, legal, crisis, PR) who sign off; License data sources (listening, competitors, trends, web acquisition).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF40 — Sales and partner enablement

**Goal:** Partner/sales enablement with authoritative product, territory and approved material; v2.3: distributor co-marketing funds and tender support; v2.4: joint plan, fund eligibility/reconciliation WF61 and launch enablement WF55

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Set up commercial entitlements and billing.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF41 — Customer onboarding and value realization

**Goal:** Customer onboarding and value realization; v2.4: OS tenant onboarding distinct from tenant customer education WF68; v2.5: guided company setup, kit/agent/knowledge/workflow readiness and support

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Set up commercial entitlements and billing.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF42 — Daily and weekly operating cadence

**Goal:** Daily and weekly operating cadence; v2.4: actionable daily/weekly/monthly rhythms, queue, exception handover and calendar; E37 owns work; v2.5: role-scoped work inbox, SLA escalation, workforce capacity

**Delivered — verify each:**
- [ ] advisory weekly task, calendar, KPI and budget exception plan with deterministic priority _(Build-24 X1)_
- [ ] one cadence source for X1–X6 (tasks, budget, events and field, rights, support, leads) feeding the hourly notification sweep and the daily brief, assignee-scoped where personal _(Close-out K8)_
- [ ] a personal UTC schedule for the in-app daily brief _(Close-out Z4)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF43 — Creator and influencer partnerships

**Goal:** 

**Delivered — verify each:**
- [ ] Creator draft, rights and disclosure validation, independent decision and content reference _(Build-24 X2)_
- [ ] Current creator rights and disclosure checklist handoff _(Close-out Y4)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF44 — Company setup and marketing context

**Goal:** Guided first-run setup (industry pack, markets, products, audiences, competitors, goals, budget, channels, brand, regulatory regime, team) producing one versioned marketing context every agent reads before planning; v2.4: scoped brand/product/market context, revision pin, overlays only tighten and impact review; v2.5: organization/industry context, document sources, guided agent setup and kit overlays

**Delivered — verify each:**
- [ ] company setup wizard data model: strictly validated, versioned marketing context with completeness, unknowns, independent approval and an agent brief. Earlier note: Advisory and human-approved; no external effect until its release gate _(Build-24 K6)_
- [ ] source-line context extraction with selective native draft save and exact source digest, approved-profile review dates _(Close-out Y5)_
- [ ] CSV context extraction and per-section dates from approved revision history _(Close-out Z5)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** License data sources (listening, competitors, trends, web acquisition); Approve new engines or packages (TTS, segmentation, OCR, XLSX, professional source formats).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF45 — Regulated material review and lifecycle

**Goal:** Claim referencing, rulebook checks, reviewer routing, approval code, expiry, periodic re-review and withdrawal/recall of regulated materials under E40; v2.4: region/locale and source change, withdrawal and restricted safety routing

**Delivered — verify each:**
- [ ] regulated material lifecycle: checks bound to the exact content digest, independent claims review, approval code, validity limited by reference expiry, re-review dates, expiry sweep, withdrawal and automatic re-open when a claim reference is retired _(Build-24 K6)_
- [ ] printed-copy recall notifications until each holder acknowledges (with K7 re-review notices) _(Close-out K8)_
- [ ] automatic linking of a withdrawn regulated material to its field stock: active stock moves to RECALL_REQUIRED in the same transaction (distribution blocked) and a critical recall signal is raised until the recall is recorded _(Close-out Z3)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF46 — Collateral and presentation production

**Goal:** Audience-aware brief to flyer, brochure or deck, brand-kit bound, reviewed and exported to print-ready PDF / editable PPTX under E41; v2.4: print proof, vendor proof and accessible localized derivatives

**Delivered — verify each:**
- [ ] versioned collateral drafts and exact internal review, with draft-only structured preview _(Build-24 X3)_
- [ ] collateral export and proof lifecycle (draft proof, approved final, regulated gate at export) _(Close-out Y6 render)_
- [ ] correct mixed-script layout in PDF exports (Arabic with Latin product names and numbers) _(Close-out Z1)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** License brand fonts and choose a print vendor for proofs.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF47 — Trend to content fast lane

**Goal:** Trend detected, relevance and safety triage, time-boxed content proposal and expedited human approval under E44

**Delivered — verify each:**
- [ ] trend-to-draft fast lane that refuses sensitive topics and produces a normal reviewed draft (template or governed AI), never a publication _(Build-24 K6)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF48 — UGC request, rights and reuse

**Goal:** Discover, request permission, record grant/release, reuse and expire user-generated content under E43; v2.4: release, license scope and expiry audit

**Delivered — verify each:**
- [ ] reviewed manual UGC rights scope, expiry and withdrawal _(Build-24 X3)_
- [ ] attachment enforcement and where-used for UGC rights _(Close-out Y6 render)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF49 — Event planning, vendors and ROI

**Goal:** Event purpose and goals, budget lines, checklist and run-of-show generation, vendor comparison and selection, logistics, post-event ROI report under E39/E38/E37; v2.4: event staffing, waitlist, sponsor fulfillment, lead SLA and 30/60/90-day review

**Delivered — verify each:**
- [ ] Date-relative checklist, run-of-show, vendor scoring, budget-capped review and ROI _(Build-24 X2)_
- [ ] Event checklist generation with independent acceptance and consent-gated lead conversion _(Close-out Y4)_
- [ ] Event budgets, pipeline, vendor quotes and recorded costs use the event currency in the web forms _(Round 3a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF50 — Brand building and voice calibration

**Goal:** Positioning, personality, palette/typography and logo direction, guidelines document, structured voice profile and voice scoring calibrated from human edits under E02; v2.4: versioned glossary and approved local voice context; v2.5: good/bad approved examples and voice calibration

**Delivered — verify each:**
- [ ] structured brand voice profiles with independent approval, heuristic voice scoring, and brand-foundation proposals from approved context _(Build-24 K6)_
- [ ] per-brand approved guidelines export, automatic capture of changed AI draft content into pending voice evidence, independent evidence review and proposed term updates _(Close-out Y5)_
- [ ] internal brand selection, exact Brand Master and voice pinning, and audited revalidation _(Close-out Z6)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF51 — Goals, KPI targets and plan-vs-actual review

**Goal:** Strategy to measurable goals and KPI targets with monthly plan-vs-actual review and corrective proposals under E38/E20; v2.4: program/campaign/tactic KPI tree, spend forecasting and corrective work

**Delivered — verify each:**
- [ ] goal-linked monthly KPI targets, manual evidence, on/off-track evaluation and accepted corrective tasks _(Build-24 X1)_
- [ ] KPI history, bounded rollups and monthly reviews _(Close-out Y3)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect CRM, analytics and finance sources of record.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF52 — Professional engagement and transparency

**Goal:** Plan, approve, record and disclose professional/opinion-leader engagements under E46; v2.4: documented professional engagement eligibility, deliverables and compensation review

**Delivered — verify each:**
- [ ] Professional engagement eligibility, compensation evidence, contract and delivery records, disclosure CSV _(Build-24 X2)_
- [ ] Draft professional transfer-of-value grouping and independent acceptance _(Close-out Y4)_
- [ ] The compensation form uses the organization currency and displays the recorded engagement currency _(Round 3a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect payments, inventory and accounting systems; Name qualified professionals (regulatory, legal, crisis, PR) who sign off.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF53 — Offline, trade and field materials

**Goal:** Plan offline placements, produce field/trade materials, track printed stock and samples, distribute and recall under E45; v2.4: distribution receipts, offline proof and recall acknowledgment

**Delivered — verify each:**
- [ ] Placement evidence, immutable stock movement ledger, distribution gate and holder recall acknowledgement _(Build-24 X2)_
- [ ] Approved material and observed field evidence linked to native tasks _(Close-out Y4)_
- [ ] Planned placements and co-funding use currency amounts in the field forms _(Round 3a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect payments, inventory and accounting systems.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF54 — Internal marketing requests and service delivery

**Goal:** E37/E24/E25: internal service catalog, request triage, capacity/dependencies, accepted task graph, independent review, delivery acceptance and SLA/coverage; v2.5: custom service forms, versioned SLA, scoped workflow and acceptance

**Delivered — verify each:**
- [ ] scoped service intake and delivery _(Close-out Y3)_
- [ ] internal request deduplication, linked human work, delivery review and versioned SLA. Independently reviewed reassignment applies to a pending signed workflow gate within the tenant. Opt-in recurring offline signed workflows have a finite series of two to seven runs, with an admin view and cancellation _(Close-out R3H)_
- [ ] internal requests accept an optional date window, assignment reports weekly capacity warnings, and the existing notification sweep flags overdue requests _(R9c)_

**Scope limits:** general scheduling, independently accepted operator workflows and end-to-end service coverage. R7a gives the runtime role a cancellation-only path for active recurring series receipts. R9c (8 Dec 2026): internal requests accept an optional date window, assignment reports weekly capacity warnings, and the existing notification sweep flags overdue requests.

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF55 — Product launch and go-to-market readiness

**Goal:** E06/E37/E38/WF25/WF40/E40: portfolio and territorial readiness, verified stock/claims/price, training, coordinated channels, hold or withdrawal

**Delivered — verify each:**
- [ ] product/market readiness checklist, active human ownership and governed internal go/hold review with material approval validity recheck _(Build-24 X1)_
- [ ] Version-pinned territorial price and stock evidence with withdrawal and review _(Close-out Y3)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF56 — Marketing procurement and expenditure reconciliation

**Goal:** E38/E25/E37: purchase request, quote and SOW comparison, finance approval, external PO reference, delivery, invoice/credit reconciliation and variance

**Delivered — verify each:**
- [ ] purchase requests, 1–3 quotations, selected scope, independent approval within allocation, PO reference, independent delivery and invoice reconciliation _(Build-24 X1)_
- [ ] Partial delivery, invoice and credit evidence with three-way variance _(Close-out Y3)_
- [ ] Purchase quotes, amendments, receipts and reconciliation use the associated allocation currency in the workspace _(Round 3a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect payments, inventory and accounting systems.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF57 — Lead lifecycle and sales feedback

**Goal:** E09/E29/E20/WF33/WF40: consented inquiry, account/lead dedupe, MQL/SAL/SQL, owner routing, SLA, CRM ack, recycle and verified sales outcome

**Delivered — verify each:**
- [ ] synthetic lead pipeline, consent, deduplication, event intake and CRM rehearsal _(Build-24 X6)_
- [ ] lead.sla_breached to the lead owner for open leads past follow-up _(Close-out K8)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect CRM, analytics and finance sources of record.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF58 — Website maintenance and optimization

**Goal:** E34/E33/E22/E37/WF32: owned URL inventory, link/form/indexing and claims checks, staged fix proposal, owner QA, approved release/readback and rollback

**Delivered — verify each:**
- [ ] authorized stored HTML checks and accepted canonical maintenance tasks _(Build-24 X6)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF59 — Paid-media performance optimization

**Goal:** E20/E21/E22/E38/WF34: read-only account evidence, pacing, fatigue and lead quality, corrective proposals and experiment outcomes; v2.5: advertising daily read-only monitoring, pacing, creative testing and change proposals only; actual effects WF34/R5

**Delivered — verify each:**
- [ ] fixture advertising monitor and independently reviewed advisory proposals _(Build-24 X6)_
- [ ] The strategy report shows expected-to-date budgets, simulated variances and scoped cost per KPI _(Round 3g)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF60 — Content repurposing and evergreen lifecycle

**Goal:** E07/E10/E12/E13/E14/E40/WF06/WF45/WF46: content pillar and recurring series, approved-source derivatives, rights/freshness review, use and retirement; v2.5: resource/template bank and rights-bound reuse

**Delivered — verify each:**
- [ ] source-pinned derivative draft/review, rights scope, evergreen proposals and source withdrawal flags _(Close-out Y1)_
- [ ] the scheduled sweep (lapsed rights expire and flag their uses; approved derivatives past review date return to review) on the cadence pass, and multi-asset where-used (derivatives, templates, publications, renders, motion storyboards, designs pinning the image, rights attachments, with current clearance) _(Close-out Z3)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF61 — Supplier co-marketing and funding reconciliation

**Goal:** WF40/E38/E25/E14: joint plan, partner territory/rights, fund eligibility, approved delivery evidence, reimbursement claim and dispute reconciliation

**Delivered — verify each:**
- [ ] Product-linked supplier funding draft, claim cap, duplicate expense check, independent decision and settlement reference _(Build-24 X2)_
- [ ] Approved supplier co-funding handoff linked to allocation evidence _(Close-out Y4)_
- [ ] The supplier co-funding screen displays eligible invoices and allocations in the claim currency _(Round 3a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect payments, inventory and accounting systems.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF62 — Internal and employer-brand communications

**Goal:** E36/E02/E29/E37/WF39: authorized HR/management briefs, classified audience, internal brand and employee communications, independent review and feedback

**Delivered — verify each:**
- [ ] Classified communication draft, independent review and manual feedback _(Build-24 X2)_
- [ ] Approved internal communication handoff and acceptance _(Close-out Y4)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF63 — Marketing quality and corrective action

**Goal:** E26/E23/E37/E19: defect containment, root cause, corrective/preventive tasks, effectiveness verification and reopen/close; v2.5: support, agent diagnostics and corrective action

**Delivered — verify each:**
- [ ] corrective and preventive action cases with a state machine, audit trail and independent closure _(Build-24 K6)_
- [ ] native CAPA root-cause template evidence, linked incident and independent timed effectiveness review _(Close-out Y5)_
- [ ] added audited reopening, scheduled corrective follow-up and due effectiveness alerts in the existing cadence _(Close-out Z4)_
- [ ] AI quality on the CMO dashboard — drafts kept as written, edited (VoiceEditEvidence), discarded and acceptance rate per source (template and simulated labelled as not AI), plus brain-run completed vs needed-a-person; recorded figures, no auto-action _(Part XV R8)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF64 — Safety and product complaint escalation

**Goal:** E18/E19/E40/E25/E26: restricted intake of potential safety/product complaints, urgent qualified-human routing, acknowledgment and escalation evidence

**Delivered — verify each:**
- [ ] safety and complaint intake for every signed-in user: keyword screen (English and Arabic) that only routes, never assesses; CRITICAL cases due in 4 hours; forwarding requires a reference; independent closure _(Build-24 K6)_
- [ ] independently reviewed tenant safety procedure and linked community intake _(Close-out Y5)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF65 — Campaign closeout and lessons learned

**Goal:** E06/E20/E21/E23/E38/WF11: reconcile tasks, assets, receipts, budget, outcomes, retained obligations and reviewed learning; v2.5: accepted exact output and evidence, review of unresolved obligations

**Delivered — verify each:**
- [ ] snapshot-bound campaign closeout of linked tasks, commercial allocations, KPI observations, assets and publication references, tagged lessons, retained obligations and independent review _(Build-24 X1)_
- [ ] Bounded closeout obligations, archive preview and quarantined learning submission _(Close-out Y3)_
- [ ] The settlement form uses the currency of the matched purchase allocation. R5f offers accepted close-out lessons for independently reviewed knowledge intake with explicit drafting-agent access. Independent acceptance remains. E16 live connectors (2 Dec 2026): read-only GA4, HubSpot, Google Ads and Meta Ads measurement sync matched by campaign code, recorded quarantined for independent review, no currency conversion; ad spend writes stay off _(Round 3a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect payments, inventory and accounting systems.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF66 — Marketing measurement operations and data quality

**Goal:** E20/E21/E16/E26/WF11: versioned taxonomy, UTM/QR, source mappings, deduplication, freshness, metric lineage and audited corrections; v2.5: governed metric/report definition and source lineage

**Delivered — verify each:**
- [ ] data-quality rules (stale AI reservations, old pending approvals, expired claim references and materials, future-dated observations) opening deduplicated cases _(Build-24 K6)_
- [ ] reviewed stored-source comparison with missing-versus-zero distinction and native discrepancy case _(Close-out Y5)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect CRM, analytics and finance sources of record.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF67 — Localization and regional release

**Goal:** E12/E13/E14/E40/WF06/WF45: translation request, glossary/memory, locale/market/rights checks, qualified local review and exact asset release; v2.5: localized template/industry rules and qualified acceptance

**Delivered — verify each:**
- [ ] source-pinned locale variants, separate translation and regional review and reused E40 checks _(Close-out Y1)_
- [ ] rendered localization acceptance for motion: every language version must be complete, pass reading-time checks and fit the frame before it renders _(Close-out Z1)_
- [ ] Market entitlement prices display and accept amounts in the selected currency _(Round 3a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF68 — Customer education and lifecycle marketing

**Goal:** E29/E30/E09/E35/WF26/WF17/WF35: permissioned post-sale education, adoption, customer journey, expansion/retention feedback and handoff

**Delivered — verify each:**
- [ ] consent-aware education sequence preview _(Build-24 X6)_
- [ ] education journeys are now persisted (name, segment, start date, steps) with a computed calendar schedule; a second person with email:release must approve before a journey is active, and pause/retire are audited. Delivery is simulated only: the list shows due steps and consented synthetic recipients, never sends _(Part XV A4)_
- [ ] the Email workspace now creates, submits and reviews persisted education journeys and displays their simulated calendar _(R9a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF69 — SLA definition, measurement and escalation

**Goal:** E37/E24/E26: versioned policy/calendar, reproducible clocks, warning, pause, breach, escalation and reporting

**Delivered — verify each:**
- [ ] Delivered immutable calendar revisions, support deadline pins and audited pause/resume/extension _(Close-out Y2)_
- [ ] pause-aware support escalation through the existing notification sweep _(Close-out Z4)_
- [ ] pending approvals remind approvers once after approvals.reminderHours (default 24) and escalate once to managers after approvals.escalationHours (default 72), never to the requester _(R8)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF70 — Functional and industry management kit lifecycle

**Goal:** S10/S12/WF44: versioned installable configuration bundles, functional and all 22 industry kits, dry-run, customization, upgrade and uninstall

**Delivered — verify each:**
- [ ] ten functional and all 22 industry starter kit suggestions with settings dry-run _(Build-24 X4)_
- [ ] Delivered atomic reviewed install of native task templates/settings and drift-preserving uninstall _(Close-out Y2)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF71 — Document lifecycle and controlled knowledge ingestion

**Goal:** E05/E14/E33: scoped upload/download, file revision, quarantine, extraction, SOP review, indexed approved sources and revocation

**Delivered — verify each:**
- [ ] tenant-scoped text ingestion, review and revocation through the existing knowledge owner _(Build-24 X5)_
- [ ] Delivered encrypted bounded local file vault, authenticated download and text intake _(Close-out Y2)_
- [ ] PDF (pdfjs-dist, at most 200 pages) and DOCX (mammoth) text extraction for stored vault documents into the existing reviewed knowledge intake; scanned PDFs are refused (no OCR) _(Close-out Y6 render)_
- [ ] Markdown, bounded CSV and HTML use deterministic plain-text extraction before the existing quarantine and independent review _(R9b)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Approve new engines or packages (TTS, segmentation, OCR, XLSX, professional source formats).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF72 — Custom fields, forms and bounded business rules

**Goal:** WF22/E24/E25: typed tenant extension schema, forms, validation, safe expressions, version and migration

**Delivered — verify each:**
- [ ] versioned typed field definitions, reserved-key protection and server-side form validation preview _(Build-24 X4)_
- [ ] typed custom field values on campaign, task, event, asset, lead and engagement records, validated against the field definitions, owner-permission gated, versioned and audited _(Close-out K10)_
- [ ] bounded conditional required-field expressions for preview and custom field value saves _(Close-out Z5)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF73 — Cross-owner configuration release and rollback

**Goal:** WF22/WF29/WF30/WF31: versioned change package, impact, isolated simulation, owner approvals, staged release, monitoring and rollback

**Delivered — verify each:**
- [ ] version-bound organization settings package preview and independent exact review _(Build-24 X4)_
- [ ] atomic apply of an independently approved package through the single settings writer, post-apply verification, and rollback that restores the prior values only when nothing changed since, with an append-only release log _(Close-out K10)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF74 — Master data import, validation and reconciliation

**Goal:** E16/E33/WF44: authorized staged imports, mapping, preview, dedupe, conflict and reconciliation with authoritative systems

**Delivered — verify each:**
- [ ] bounded prepared-row import preview, normalized deduplication and explicit consent evidence validation _(Build-24 X4)_
- [ ] Delivered mapped CSV staging, independent review, native synthetic contact/product/event batch commits with owner validation errors isolated by row and idempotent reconciliation _(Close-out Y2)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF75 — Custom KPI, dashboard and report lifecycle

**Goal:** E20/E21: metric definitions, approved dimensions, target and report layouts, scheduling, snapshot/export and access recheck

**Delivered — verify each:**
- [ ] independently reviewed KPI definitions for nine approved owner metrics with bounded filters, source lineage, recipient and source permission checks, and daily internal history. Named dashboard layouts assemble catalogued widgets. Reports use separately defined report types and schedules _(Close-out R3H)_
- [ ] users can now author ratio KPIs (one catalog metric divided by another, with filters); authors and viewers need every source permission, currencies are never mixed, money divided by a count stays money, and a zero or missing divisor shows no data. Free-form widgets and report templates outside the catalogs remain; independent acceptance remains _(Part XV A3)_
- [ ] user-authored report templates (MarketingReportTemplate, FORCE RLS) choose and order columns of one catalogued report plus approved custom KPIs; a second person approves; the report owner still builds every figure under the viewer's permissions, hidden KPIs are noted and missing data reads No data; approved templates can be scheduled to the in-app inbox and stop delivering once retired _(Part XV C9c)_
- [ ] dashboard authors can order and size catalogued widgets and approved custom KPIs. Viewers receive access placeholders for restricted sources _(R9d)_

**Scope limits:** dashboard widget authoring (Codex R9d) and independent acceptance. R9d (8 Dec 2026): dashboard authors can order and size catalogued widgets and approved custom KPIs. Viewers receive access placeholders for restricted sources.

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF76 — Application support and administrative service lifecycle

**Goal:** S12/S13/WF41/WF69: help, tickets, SLA, investigation, resolution, acknowledgment, reopen and privacy-safe diagnostics

**Delivered — verify each:**
- [ ] requester-scoped support tickets, WF69 deadline, assignment, resolution, acknowledgment and reopen _(Build-24 X4)_
- [ ] overdue support notifications to the assignee (or support managers when unassigned) and resolution notices to the requester _(Close-out K8)_
- [ ] Delivered support clock history and privacy-safe worker diagnostics _(Close-out Y2)_
- [ ] pause-aware cadence on the native support clock _(Close-out Z4)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF77 — Competitor intelligence and competitive response

**Goal:** E03/E17/E33/E44/WF36: scoped competitor profiles, market/product/price/ad/web/event observations, historical comparisons, evidence and response proposals

**Delivered — verify each:**
- [ ] competitor benchmark against our own latest observation with gap analysis and response ideas; fast-lane drafts for responses _(Build-24 K6)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** License data sources (listening, competitors, trends, web acquisition).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF78 — Agent teaching through approved examples

**Goal:** E05/E23/WF31: labelled positive/negative examples, rights/purpose, annotation, reference and held-out corpora, reviewed feedback

**Delivered — verify each:**
- [ ] reviewed rights-bearing positive and negative teaching examples with held-out simulation _(Build-24 X5)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF79 — Agent conversations and collaborative task creation

**Goal:** S08/E24/E27/WF28: individual and group chat, scoped evidence, ASK/DISCUSS/PREPARE/EXECUTE modes, typed task preview and durable run linkage

**Delivered — verify each:**
- [ ] owned simulation conversations and explicitly confirmed canonical human tasks _(Build-24 X5)_
- [ ] group threads: the owner adds members (may post) and viewers (read only), audited and version-fenced; membership never grants other authority (task confirmation stays with the owner) _(Close-out Z2)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose an AI provider and supply its key.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF80 — Step-level acceptance and output evaluation

**Goal:** E13/E24/E25/E26: input/output contracts, exact version/digest, hard gates, weighted rubrics, independent review, rework and downstream eligibility

**Delivered — verify each:**
- [ ] mandatory, non-overridable acceptance gates at decision time and a skip path that can never skip review gates or steps with acceptance criteria _(Close-out Z2)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF81 — Creative resource discovery and licensed acquisition

**Goal:** E14/E16/E43: owned and authorized external discovery, license and purpose proof, scoped acquisition, scan, expiry and withdrawal

**Delivered — verify each:**
- [ ] manual owned/licensed resource registry with independent evidence review _(Build-24 X3)_
- [ ] the reuse guard: a licensed or UGC asset can only be attached inside its recorded grant _(Close-out Y6 render)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** License data sources (listening, competitors, trends, web acquisition).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF82 — Editable template qualification and reuse

**Goal:** E11/E14/E32/E41/E42: template source/variables, render QA, independent rights review, version, local variants and delivery

**Delivered — verify each:**
- [ ] real layered text/colour slot qualification and new native draft from approved template _(Close-out Y1)_
- [ ] image slots: a template slot takes a current approved DAM raster pinned by revision id and digest (never copied into the source), qualified with a fixture so the layout leaves room, resolved and digest-checked at preview, and rasterised by the production renderer (sharp) to PNG _(Close-out Z1)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Approve new engines or packages (TTS, segmentation, OCR, XLSX, professional source formats).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF83 — Human supervision and controlled agent intervention

**Goal:** E24/E26: scoped inspect, guidance, pause, resume, reassign, revision, termination, fencing and reconciliation

**Delivered — verify each:**
- [ ] simulation profile pause and existing pending-run cancellation _(Build-24 X5)_
- [ ] supervisor pause, resume, guidance and terminate on offline DAG runs with lease fencing (lease cleared and generation bumped so in-flight workers fail their fence), an append-only supervision log enforced by trigger, and audit _(Close-out K9)_
- [ ] per-step controls inside a run: retry of a stuck or uncertain agent/command step, and skip of a non-gate step only after an independent supervisor's governed decision; every action audited and fenced (lease generation bumped) _(Close-out Z2)_
- [ ] worker recovery drills (lease takeover, crashed render reclaim) _(Close-out Z8)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF84 — Knowledge gap and conflict resolution

**Goal:** E05/E23/WF71: missing, stale or contradictory evidence, source owner clarification, reviewed replacement, impact and revalidation

**Delivered — verify each:**
- [ ] deterministic conflict scan and advisory precedence, existing reviewed graph hold path _(Close-out Y5)_
- [ ] explicit governed resolution of a reviewed conflict: keep one source (the other is replaced through the shared revocation that scrubs chunks, memories, edges and skill proposals) or record both valid; proposer and decider must differ; the hold lifts on approval and the impact report lists workflow runs whose cited evidence must be re-checked (the evidence gate blocks them at their next step) _(Close-out Z3)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF85 — AI workforce performance and development

**Goal:** WF27/WF31/E37/E20: role coverage, capacity, SLA, accepted quality, cost, diagnostics and human development plans

**Delivered — verify each:**
- [ ] simulation preview and acceptance counts _(Build-24 X5)_
- [ ] execution telemetry and permissioned estimated and verified costs from the existing ledgers _(Close-out Z7)_
- [ ] per-agent turnaround against a company target (on-time rate, median and slowest-5% duration, stuck and failed runs) with estimated spend, and automatic release of stale AI budget reservations _(R5b)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF86 — Verified first administrator onboarding

**Goal:** Provision the signed organization and its first administrator, then continue through company setup.

**Delivered — verify each:**
- [ ] first-administrator provisioning gated by a trusted, signed organization-owner claim. R4d adds a disposable K5 browser journey from signed onboarding through a separately reviewed internal post _(Close-out R3F)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF87 — Localized and configurable workspace

**Goal:** Arabic and English shell preferences, contextual help and tenant feature flags.

**Delivered — verify each:**
- [ ] English and Arabic shell navigation, per-tab help and settings-owned tenant flags. R4d adds a shared Arabic message catalog and bilingual guides for the eight pilot tabs _(Close-out R3F)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF88 — Internal workspace usage

**Goal:** Record and read tenant-only counts of allowed workspace events.

**Delivered — verify each:**
- [ ] opt-in collection and tenant-scoped inspection of 30 days of daily workspace-open counts. R4d adds an opt-in tenant activation funnel for onboarding, first campaign, approval and scheduled post _(Close-out R3F)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF89 — Guided marketing workspace

**Goal:** Use native workflow screens and shared controls for normal marketing work.

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF90 — API and worker operations

**Goal:** Operate the API and workers through readiness checks, structured diagnostics, rate limits and documented recovery.

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF91 — Pilot entitlements and manual invoices

**Goal:** Apply the tenant's plan, seats and campaign quota, and record manual invoices without making payments.

**Delivered — verify each:**
- [ ] optional monthly allowance of AI agent calls on the plan, enforced at reservation. Round 8 extends the restricted PostgreSQL runtime integration checks to co-pilot, CMO dashboard, production pipeline and growth services. The co-pilot tenant isolation assertion runs unconditionally in the database suite _(R5c)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Set up commercial entitlements and billing.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF92 — Paid ads launch and budget rules

**Goal:** Launch independently approved ads to Meta and Google ad accounts and move budget toward winners only within an owner-approved spend cap and rule.

**Delivered — verify each:**
- [ ] launching an approved ad now needs the separate HIGH permission ads:launch (administrators and marketing directors). Round 8 verifies both ad launch adapters stop before transport when any of the five live connector conditions fails _(R8)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF93 — Unified social inbox and buyer tagging

**Goal:** Read comments and direct messages across Instagram, Facebook and TikTok, suggest replies, tag likely buyers and send an approved lead link.

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose first live channels (social, email, ads, messaging, web) and connect their accounts; Approve the legal consent model and import real contacts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF94 — Lead capture page and tracking links

**Goal:** Give every publication and ad a tracking link and a hosted lead page that records consent and the post or ad the lead came from.

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Approve the legal consent model and import real contacts.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF95 — Daily revenue brief

**Goal:** Each morning show which ad or post produced which lead, booked call and customer, and what to spend next, from reviewed figures only.

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect CRM, analytics and finance sources of record.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF96 — Marketing co-pilot conversation

**Goal:** Let a user talk to an internal assistant that drafts the strategy, brief, storyboard and copy with them from approved context, saves them as drafts in their owning workspaces, and reviews any draft or campaign for mistakes.

**Delivered — verify each:**
- [ ] grounded citations — every claim-like sentence in a campaign draft is cited to the approved claim, strategy message or objective it uses (claims first), with a grounding summary; uncited claims stay BLOCKERs. Approved Part XIV (v2.8) amendment (7 Dec 2026). Built (P3): a per-user conversation (strategy, brief, storyboard, copy) that drafts from the approved campaign context, runs in labelled guided mode without a provider, saves only DRAFTs through each owning service, and reviews drafts with rule checks plus capped AI comments; append-only messages, FORCE RLS, audit and a per-user rate limit. It never approves, publishes or spends _(Part XV R8)_
- [ ] saving a draft is now one transaction with the owner service, proven by a rollback test _(R8)_
- [ ] co-pilot depth — each rule comment carries a suggested fix (closest approved claim, https link, CTA, banned phrase), and regulated-topic wording is checked against the approved company context industry packs (BLOCKER for regulated packs, routed to the named reviewer) _(Part XV R8)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Choose an AI provider and supply its key.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF97 — CMO command dashboard

**Goal:** One CMO view of budget against approved plan and actual spend, results by channel, leads and pipeline, approvals waiting, production status and AI cost, with every figure's source and review state shown.

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Needs an owner decision first (out of scope for this acceptance):** Connect CRM, analytics and finance sources of record.

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF98 — Guided journey and first-run setup

**Goal:** Send every user straight into the workspace, walk an administrator through company, brand voice, people, approval routing and a first campaign, and show each campaign's progress from brief to report.

**Delivered — verify each:**
- [ ] / redirects to the workspace and the legacy offline lab moved to /lab; administrators see a resumable setup checklist (company profile, brand voice, invite people, approval routing, first campaign) computed from the existing owners, never claiming a step they cannot read _(C11a)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________

### WF99 — Automation rules

**Goal:** Let an authorised user define when/if/then rules that react to platform events with internal actions, approved by a second person and audited every time they fire.

**Delivered — verify each:**
- [ ] governed rules (draft, submit, second-person approval enforced in the service and the database, pause, resume, retire) over the platform's existing notification events, with conditions on severity, source and text; evaluated inside the notification sweep, idempotent per rule and event, capped per hour, never triggered by their own output, internal notifications only, audited per firing; a dry run over the last 7 days of delivered notifications _(C11b)_

**Standard checks:**
- [ ] Sign in as a user who holds the permission for this capability and open its tab; it loads without an error.
- [ ] Do the main task once with realistic (non-production) data and confirm the result is saved and shown.
- [ ] Sign in as a user without the permission: the action is refused (not only hidden).
- [ ] Sign in as a user of another company: the record cannot be seen or changed.
- [ ] Edit the same record in two windows: the second save is refused with "changed since you opened it".
- [ ] Where an approval applies, confirm the author cannot approve their own item and a second person can.
- [ ] Open Settings → Audit and confirm each change above was recorded with who, what and when.
- [ ] Confirm nothing was sent, posted, charged or published outside the system (simulated features are labelled as such).

**Evidence to attach:** screenshots of the main task and the refusals, the audit export filtered to the test records, and the test data used.

**Sign-off:** Accepted ☐ Rejected ☐  Reviewer (not the builder): ____________  Role: ____________  Date: ________  Notes: ____________
