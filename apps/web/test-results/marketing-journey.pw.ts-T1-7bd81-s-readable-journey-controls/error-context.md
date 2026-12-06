# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: marketing-journey.pw.ts >> T16-016 mobile-sized real browser retains readable journey controls
- Location: e2e/marketing-journey.pw.ts:94:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator:  getByRole('heading', { name: /Brief, objective and governed campaign/ })
Expected: visible
Received: hidden
Timeout:  10000ms

Call log:
  - Expect "toBeVisible" getByRole('heading', { name: /Brief, objective and governed campaign/ }) with timeout 10000ms
  - waiting for getByRole('heading', { name: /Brief, objective and governed campaign/ })
    21 × locator resolved to <h3>1 · Brief, objective and governed campaign</h3>
       - unexpected value "hidden"

```

```yaml
- main:
  - text: MEDSOL · AI MARKETING OS
  - heading "Marketing Command Center" [level=1]
  - paragraph: One workspace for campaign strategy, governed AI agents, creative production and operational intelligence.
  - strong: Internal Alpha
  - text: Offline simulations · Human approval required
  - link "Open the new workspace →":
    - /url: /app
  - navigation "Marketing workspaces":
    - heading "Workspace directory" [level=2]
    - paragraph: Authorized session
    - button "Show all workspaces"
    - text: Find workspace
    - searchbox "Find workspace"
    - text: Group
    - combobox "Workspace group":
      - option "All" [selected]
      - option "Execute"
      - option "Intelligence"
      - option "Govern"
      - option "Operate"
    - text: Operate
    - link "Portfolio & objectives":
      - /url: "#portfolio"
    - link "Campaign readiness & blockers":
      - /url: "#readiness-board"
    - link "Customer delivery dossier & exports":
      - /url: "#delivery-dossier"
    - link "Conversion & commercial evidence":
      - /url: "#performance"
    - link "Operations & incidents":
      - /url: "#operations"
    - link "Workflow execution & recovery":
      - /url: "#workflow-operations"
    - link "Release acceptance":
      - /url: "#acceptance"
    - text: Execute
    - link "Campaign journey":
      - /url: "#journey"
    - link "Creative governance":
      - /url: "#creative"
    - link "Social publishing sandbox":
      - /url: "#social"
    - link "Synthetic email":
      - /url: "#email"
    - link "Workflow Studio":
      - /url: "#workflow-studio"
    - link "Blueprint Studio":
      - /url: "#blueprint-studio"
    - text: Intelligence
    - link "Strategy & campaign intake":
      - /url: "#strategy"
    - link "Agent brain & plans":
      - /url: "#agent-brain"
    - link "Marketing moments calendar (national, religious & awareness days)":
      - /url: "#moments-calendar"
    - link "Market intelligence":
      - /url: "#market-intelligence"
    - link "Knowledge Fabric":
      - /url: "#knowledge"
    - link "Governed memory":
      - /url: "#memory"
    - text: Govern
    - link "Sign in & organization":
      - /url: "#identity"
    - link "Human approvals":
      - /url: "#approvals"
    - link "Signed Agent Studio":
      - /url: "#agent-studio"
    - link "MCP & A2A tool registry":
      - /url: "#tool-registry"
    - link "Provider contract trials":
      - /url: "#provider-trials"
    - link "Integration governance":
      - /url: "#integrations"
    - paragraph: Navigation is not authorization. Server permissions remain authoritative.
  - region "Executive overview":
    - text: Executive workspace
    - heading "Operations at a glance" [level=2]
    - button "Refresh overview and Brain status"
    - paragraph: Tenant-scoped operational snapshot. Simulated activity is not live delivery or financial performance.
    - strong: "1"
    - text: Campaigns in loaded portfolio
    - strong: —
    - text: Objectives in overview
    - strong: "0"
    - text: Visible approval queue
    - strong: —
    - text: Brain runs loaded
    - heading "Campaign distribution" [level=3]
    - text: PENDING APPROVAL
    - strong: "1"
    - meter "PENDING_APPROVAL campaigns"
    - heading "Operator actions" [level=3]
    - button "Campaign workspace"
    - button "Review inbox"
    - button "Agent & Brain controls"
    - button "Operational incidents"
    - button "Performance evidence"
    - paragraph: Actions open existing governed controls. No changes are performed here.
    - text: Continue your work
    - heading "Campaign launcher" [level=3]
    - button "Full portfolio"
    - text: Search loaded campaigns
    - searchbox "Search loaded campaigns"
    - text: Campaign status
    - combobox "Campaign status filter":
      - option "All statuses" [selected]
      - option "PENDING APPROVAL"
    - status: 1 matching loaded campaigns · showing up to 6
    - strong: Chromium-only scientific campaign
    - text: OFFLINE-E2E · PENDING APPROVAL
    - button "Open campaign Chromium-only scientific campaign": Open
  - heading "1. Connect to your organization" [level=2]
  - paragraph: Sign in through your organization's identity provider. Sessions use encrypted HTTP-only cookies and authenticated requests are proxied server-side.
  - link "Sign in with organization SSO":
    - /url: /api/auth/login
  - button "Load authenticated workspace"
  - button "Sign out"
  - paragraph: Signed in as admin@simulated.invalid · ADMIN
  - region "Offline subscription governance":
    - heading "Offline subscription governance" [level=3]
    - paragraph: Rehearse plan lifecycle using independent approval. No payment, real entitlement, customer activation or provider permission is created.
    - button "Load subscription state"
  - group: Agent roster
  - region "Campaign readiness board":
    - heading "Campaign readiness & blocker board" [level=2]
    - paragraph:
      - text: Tenant-scoped, read-only view of the existing campaign journey, approval, creative, simulation, performance and learning ledgers. All ten gates are
      - strong: offline simulation milestones
      - text: ", not real delivery or production certification."
    - button "Refresh campaign readiness"
  - region "Customer delivery evidence dossier":
    - heading "Customer delivery dossier · Six-engine inspection" [level=2]
    - paragraph:
      - text: One tenant-scoped, read-only report across existing creative, social, email, market intelligence, conversion and commercial owners. This is an
      - strong: unsigned offline operator inspection
      - text: ", not proof of real publishing, verified revenue or production certification."
    - text: Brand-bound campaign
    - combobox "Dossier campaign":
      - option "Select campaign" [selected]
    - button "Refresh campaign list"
    - button "Inspect all six engines" [disabled]
    - button "Export unsigned JSON" [disabled]
    - button "Export unsigned CSV" [disabled]
  - group "Complete offline campaign journey workspace":
    - text: Integrated Campaign Journey · Full Offline Lab
    - paragraph:
      - text: Operate the existing canonical workflow, agents, DAM, approval, platform simulation, synthetic email, reporting and learning owners in one guided view.
      - strong: Real accounts, outbound posts, real email, model inference and real analytics are all disabled.
      - text: Human reviewers must sign in using their own separate SSO identities.
    - heading "0 · Resume an existing campaign" [level=3]
    - text: Choose campaign from workspace portfolio
    - combobox "Choose campaign from workspace portfolio":
      - option "Choose a campaign" [selected]
      - option "Chromium-only scientific campaign · OFFLINE-E2E · PENDING_APPROVAL"
    - paragraph: Refresh the command center to update the portfolio, then load the selected timeline. The server checks tenant and access again.
    - group:
      - text: "Advanced: look up a campaign by reference Tenant campaign ID"
      - textbox "Tenant campaign ID":
        - /placeholder: Paste an approved or in-progress campaign ID
    - button "Load durable cross-engine timeline" [disabled]
    - heading "1 · Brief, objective and governed campaign" [level=3]
    - group "Register a tenant brand":
      - text: Register a tenant brand
      - paragraph: Use the existing tenant brand registry. Registration does not approve a Brand Master policy or authorize external publication.
      - text: New brand name
      - textbox "New brand name"
      - text: New brand slug
      - textbox "New brand slug":
        - /placeholder: research-brand
      - button "Register tenant brand" [disabled]
      - button "Refresh tenant brands"
    - text: Brand
    - combobox "Brand":
      - option "Choose active brand" [selected]
      - option "Medsol Offline Scientific Brand"
    - text: Marketing objective (name)
    - textbox "Marketing objective (name)": Offline scientific campaign objective
    - text: Objective ID
    - textbox "Objective ID":
      - /placeholder: Select an existing objective or create one
    - button "Create objective"
    - text: Product for next campaign (optional)
    - combobox "Product for next campaign (optional)":
      - option "No catalogue product" [selected]
    - paragraph: Catalogue identity does not establish scientific claims or regulatory approval. Review supporting knowledge separately.
    - text: Campaign brief (reviewed as unverified instructions)
    - textbox "Campaign brief (reviewed as unverified instructions)": Present an evidence-led, compliance-conscious biotechnology innovation campaign to qualified research laboratories, with no unsupported claims.
    - button "Run offline agent assessment → create campaign → request approval" [disabled]
    - heading "2 · Evidence-aware agent research (review-only)" [level=3]
    - text: Sector
    - textbox "Sector": biotechnology
    - button "Run governed 13-agent offline brain" [disabled]
    - paragraph: Agent recommendations are not established scientific claims. Reviewed sources, licensing and brand rules are separate human-controlled authorities.
    - heading "3 · Independent campaign approval" [level=3]
    - paragraph: Load the timeline to find a pending campaign approval.
    - button "Approve campaign as authenticated reviewer" [disabled]
    - paragraph: Approvals are checked server-side; a creator cannot approve their own governed creative or bypass maker-checker using this workspace.
    - heading "4 · Actual offline PNG creative and editable copy" [level=3]
    - text: Creative headline
    - textbox "Creative headline": Scientific innovation · evidence first
    - text: Campaign copy (editable separate from flattened raster)
    - textbox "Campaign copy (editable separate from flattened raster)": Discover evidence-led research workflows with a scientific team. Product claims require independent source and regulatory review.
    - text: Accent color
    - textbox "Accent color": "#124d83"
    - button "Generate and verify internal flattened raster draft" [disabled]
    - region "Persistent editable design source":
      - heading "Persistent editable design · new immutable revision" [level=4]
      - paragraph: Load an existing offline DAM asset. Save a new layered title/body/accent design as the next revision. The previous approval will no longer be current. The SVG is a deterministic new draft, not a reconstruction of the previous PNG; no release or rights inherit.
      - text: Layered design asset ID
      - textbox "Layered design asset ID"
      - button "Load editable design asset" [disabled]
    - heading "5 · Independent rights review and immutable release approval" [level=3]
    - text: Rights review rationale
    - textbox "Rights review rationale": Independently checked authorship and mock rights for this offline-only raster.
    - button "Review offline rights as separate reviewer" [disabled]
    - button "Register inert social destination metadata" [disabled]
    - group:
      - text: "Advanced: enter an existing destination reference Pending-verification destination reference"
      - textbox "Pending-verification destination reference":
        - /placeholder: internal:connected-destination/...
    - text: Current approved brand policy version
    - textbox "Current approved brand policy version":
      - /placeholder: v1 (must be currently approved)
      - text: v1
    - button "Submit exact offline creative for approval" [disabled]
    - paragraph: "Creative approval: not requested"
    - button "Approve exact scope as independent reviewer" [disabled]
    - heading "6 · Social sandbox — zero external publishing" [level=3]
    - button "Prepare governed publication intent" [disabled]
    - button "Execute internal social transport simulation" [disabled]
    - paragraph: "Publication: not prepared; simulated success is not provider delivery."
    - heading "7 · Synthetic audience, consent and email journey" [level=3]
    - button "Create synthetic recipient and mock consent" [disabled]
    - text: Synthetic email copy
    - textbox "Synthetic email copy": Synthetic email draft for an internal compliance journey. No recipients are real and no messages will be sent.
    - button "Simulate consent-gated email — no real send" [disabled]
    - paragraph: "Synthetic contacts: 0. Withdrawals and complaints can be tested in the existing Email Studio."
    - 'heading "8 · Reporting: keep simulations separate from real evidence" [level=3]'
    - button "Refresh sandbox performance and audit" [disabled]
    - heading "9 · Governed learning feedback (quarantined)" [level=3]
    - text: Research sector
    - textbox "Research sector": biotechnology
    - text: Offline test observation
    - textbox "Offline test observation": "Offline workflow review: assess brand claims, independent approvals, mock delivery outcomes and tenant boundary checks before accepting lessons."
    - button "Quarantine synthetic learning observation" [disabled]
    - paragraph:
      - strong: "Release gate remains NOT CERTIFIED:"
      - text: No independent 500-case operator acceptance, production pentest/PITR proof, independent production tenant-isolation validation, provider entitlement, real social post or real email delivery is implied.
  - region "Marketing moments calendar":
    - heading "Marketing moments calendar" [level=3]
    - paragraph: "Search national days, religious feasts, cultural and commercial moments, and industry awareness days, weeks and months for any market and industry. Lunar feasts are computed and labelled when local moon sighting can move them. Results are planning evidence only: nothing is scheduled, drafted or posted."
    - text: From
    - textbox "From": 2026-12-06
    - text: To
    - textbox "To": 2027-03-06
    - text: Search
    - textbox "Search":
      - /placeholder: e.g. DNA, breast cancer, eid, black friday
    - text: Countries (ISO codes)
    - textbox "Countries (ISO codes)":
      - /placeholder: EG, SA, AE, US
    - button "Next 30 days"
    - button "Next quarter"
    - button "Next 6 months"
    - button "Next 12 months"
    - group "Industries (all)": Industries (all) Industry packs unavailable
    - group "Types (all)":
      - text: Types (all)
      - checkbox "national"
      - text: national
      - checkbox "religious"
      - text: religious
      - checkbox "cultural"
      - text: cultural
      - checkbox "commercial"
      - text: commercial
      - checkbox "awareness"
      - text: awareness
      - checkbox "professional"
      - text: professional
      - checkbox "include global days when filtering by country" [checked]
      - text: include global days when filtering by country
      - checkbox "hide remembrance / somber days"
      - text: hide remembrance / somber days
    - button "Search marketing moments"
    - button "Export to calendar (.ics)" [disabled]
    - button "Export CSV" [disabled]
  - group "Creative assets and exact approval governance": Creative Asset & Approval Studio · R1C
  - group "R2 publication sandbox and reconciliation": Social publishing · Campaign-to-Publication Sandbox
  - group "R2 synthetic audience consent and email simulation": Simulation R2 · Audience, Consent & Email Simulation
  - heading "MCP & A2A Governance Studio" [level=2]
  - paragraph:
    - text: Signed tool metadata, independent human approval and permanent revocation.
    - strong: No tool or peer can be called from this studio.
    - text: Real network execution is locked, even for approved registrations.
  - button "Refresh tenant tool registry"
  - group: Register a signed manifest (quarantined only)
  - paragraph: No registrations loaded. A trusted Ed25519 signer must be configured by the platform operator before independent approval can succeed.
  - text: Revocation rationale (12+ characters)
  - textbox "Revocation rationale (12+ characters)"
  - heading "Agent Studio — signed release governance" [level=2]
  - paragraph:
    - text: Configure only existing canonical agents. Every proposed release requires an externally trusted Ed25519 signature and approval by a different human. Activation changes the tenant's offline agent configuration,
    - strong: not model, MCP, social or email permissions.
  - button "Load canonical agents and releases"
  - heading "Tenant release history (0)" [level=3]
  - paragraph: No releases loaded. Select a canonical agent or refresh the registry.
  - region "Specialist identity registry":
    - heading "Specialist identity registry" [level=3]
    - paragraph: Define a specialist mission based on a canonical engine. A different tenant administrator must approve registration. Registered identities remain paused with no executable capabilities, models, tools or memory writes.
    - button "Load specialist registry"
  - region "Offline team assembly":
    - heading "Offline team assembly" [level=3]
    - paragraph: Choose up to eight canonical agents and assign display-only specialist roles. No new executable agent, persistent memory or tool authority is created.
    - button "Load team agent catalog"
    - text: Team identifier (slug)
    - textbox "Team identifier (slug)":
      - /placeholder: team-research-launch
    - text: Blueprint revision
    - spinbutton "Blueprint revision": "1"
    - text: Team canonical agent
    - combobox "Team canonical agent":
      - option "Select agent" [selected]
    - text: Specialist role label
    - textbox "Specialist role label"
    - button "Add specialist" [disabled]
    - list
    - button "Validate offline team draft" [disabled]
  - heading "Official Provider Connection Trial Lab" [level=2]
  - paragraph: Tests real provider API request/response formats using only local in-process fixtures. No real account, OAuth authorization, network request, email, social post, AI inference or MCP/A2A execution occurs.
  - button "Load trial provider catalog"
  - heading "Durable rehearsal history" [level=3]
  - button "Refresh stored trial evidence"
  - paragraph: Historical tenant-admin inspection only; not an independent certification or a remote receipt.
  - group "Provider integration governance": R2B · Integration Hub & Verified Media Evidence
  - heading "Operations & Intelligence Console" [level=2]
  - paragraph: Live tenant-scoped controls · approval and publishing remain separate authorities
  - button "Refresh operational snapshot"
  - heading "Scientific research intake" [level=3]
  - text: Topic
  - textbox "Topic":
    - /placeholder: long-read sequencing
  - text: Sector
  - combobox "Sector":
    - option "genomics" [selected]
    - option "sequencing"
    - option "molecular diagnostics"
    - option "proteomics"
    - option "cell therapy"
    - option "precision medicine"
    - option "biotechnology"
    - option "digital pathology"
    - option "pathology"
    - option "clinical research"
    - option "biobanking"
  - button "Discover public literature" [disabled]
  - text: Review quarantined source
  - combobox "Review quarantined source":
    - option "Choose source" [selected]
  - button "Mark metadata reviewed" [disabled]
  - heading "Governed skills" [level=3]
  - text: Reviewed source
  - combobox "Reviewed source":
    - option "Choose reviewed evidence" [selected]
  - text: Agent
  - combobox "Agent":
    - option "Choose agent" [selected]
  - text: Existing capability
  - combobox "Existing capability":
    - option "Choose capability" [selected]
  - text: Proposal rationale
  - textbox "Proposal rationale"
  - button "Propose governed skill" [disabled]
  - text: Skill decision
  - combobox "Skill decision":
    - option "Choose proposal" [selected]
  - button "Evaluate" [disabled]
  - text: Release decision rationale
  - textbox "Release decision rationale"
  - button "Approve for code release" [disabled]
  - button "Reject" [disabled]
  - heading "Authoritative Brand Master" [level=3]
  - paragraph: "Active master: None approved. Independent reviewer required."
  - text: Source reference
  - textbox "Source reference":
    - /placeholder: internal:official-medsol-brand-guide
  - text: Brand voice
  - textbox "Brand voice"
  - text: Primary color
  - textbox "Primary color":
    - /placeholder: "#125A83"
    - text: "#125A83"
  - text: Prohibited claims (one per line)
  - textbox "Prohibited claims (one per line)"
  - text: Required disclaimers (one per line)
  - textbox "Required disclaimers (one per line)"
  - button "Submit Brand Master revision" [disabled]
  - text: Pending brand revision
  - combobox "Pending brand revision":
    - option "Choose draft" [selected]
  - text: Independent reviewer rationale
  - textbox "Independent reviewer rationale"
  - button "Approve revision" [disabled]
  - button "Reject" [disabled]
  - heading "Measured campaign performance" [level=3]
  - paragraph: Source-backed observations; imports are quarantined until an independent human reviews them.
  - button "Refresh evidence"
  - text: Campaign
  - combobox "Campaign":
    - option "Choose campaign" [selected]
  - button "Calculate approved-source KPIs" [disabled]
  - heading "Import source observation" [level=4]
  - text: Metric
  - combobox "Metric":
    - option "Impressions" [selected]
    - option "Clicks"
    - option "Engagements"
    - option "Leads"
    - option "Qualified leads"
    - option "Spend"
    - option "Reported revenue"
    - option "Reported gross profit"
  - text: Value
  - textbox "Value"
  - text: Source record ID
  - textbox "Source record ID":
    - /placeholder: export-20261118-row-5
  - text: Evidence reference
  - textbox "Evidence reference":
    - /placeholder: internal:approved-analytics-export
  - text: Source observation timestamp (UTC ISO)
  - textbox "Source observation timestamp (UTC ISO)":
    - /placeholder: 2026-11-24T10:00:00.000Z
  - text: Use the original identical source timestamp for each metric of the same record. Leave blank for a separate current-time observation.
  - button "Submit evidence for review" [disabled]
  - heading "Independent performance review" [level=4]
  - text: Pending observation
  - combobox "Pending observation":
    - option "Choose quarantined source" [selected]
  - text: Evidence review rationale
  - textbox "Evidence review rationale"
  - button "Review performance evidence" [disabled]
  - region "Synthetic price and promotion scenarios":
    - heading "Price and promotion scenarios — offline only" [level=4]
    - paragraph: Hypothetical amounts for independent review. No actual pricing, catalog mutation, finance approval or distribution is authorized.
    - button "Load active products and prior proposals"
    - text: Product
    - combobox "Product":
      - option "Select product" [selected]
    - text: Proposal type
    - combobox "Proposal type":
      - option "PROMOTION" [selected]
      - option "PRICE_CHANGE"
    - text: Currency
    - textbox "Currency": EGP
    - text: Assumed base unit price (EGP)
    - textbox "Assumed base unit price (EGP)"
    - text: Proposed unit price (EGP)
    - textbox "Proposed unit price (EGP)"
    - text: Assumed unit cost (EGP)
    - textbox "Assumed unit cost (EGP)"
    - text: Scenario quantity
    - textbox "Scenario quantity": "10"
    - text: Proposal expiry
    - textbox "Proposal expiry"
    - checkbox "I confirm these are hypothetical assumptions only."
    - text: I confirm these are hypothetical assumptions only.
    - paragraph:
      - button "Request independent scenario review" [disabled]
  - region "Anonymous offline conversion funnel":
    - heading "Conversion & Form Preview · Anonymous Offline Lab" [level=3]
    - paragraph: Preview a local landing-page CTA and rehearse a bounded, anonymous form funnel. No landing page is hosted, no personal data is collected, no actual leads are created, and no CRM handoff occurs.
    - text: Mock landing-page headline
    - textbox "Mock landing-page headline": Evidence-led research consultation
    - text: Mock call to action
    - textbox "Mock call to action": Request scientific information
    - note:
      - strong: Evidence-led research consultation
      - paragraph: Internal wireframe only · NOT a public form
      - text: Request scientific information
    - text: Virtual landing views
    - textbox "Virtual landing views": "100"
    - text: Virtual CTA clicks
    - textbox "Virtual CTA clicks": "20"
    - text: Virtual mock form submissions
    - textbox "Virtual mock form submissions": "8"
    - text: Virtual mock qualified leads
    - textbox "Virtual mock qualified leads": "3"
    - text: Virtual failure scenario
    - combobox "Virtual failure scenario":
      - option "NONE" [selected]
      - option "MOCK CONSENT DENIED"
      - option "DUPLICATE ATTEMPT"
      - option "BOT REJECTED"
      - option "RATE LIMITED"
    - button "Rehearse synthetic conversion"
    - button "Export unsigned conversion CSV" [disabled]
    - group "Anonymous mock CRM handoff · no real contacts":
      - text: Anonymous mock CRM handoff · no real contacts
      - paragraph: Rehearse consent gates, duplicate attempts and uncertain transport before any future CRM integration. Mock consent is never legal proof.
      - text: Virtual consent
      - combobox "Virtual consent" [disabled]:
        - option "DENIED" [disabled] [selected]
        - option "GRANTED" [disabled]
        - option "WITHDRAWN" [disabled]
      - text: Mock idempotency
      - combobox "Mock idempotency" [disabled]:
        - option "UNIQUE" [disabled] [selected]
        - option "DUPLICATE" [disabled]
      - text: Virtual transport
      - combobox "Virtual transport" [disabled]:
        - option "ACCEPTED" [disabled] [selected]
        - option "REJECTED" [disabled]
        - option "OUTCOME_UNKNOWN" [disabled]
        - option "RATE_LIMITED" [disabled]
        - option "TIMEOUT_BEFORE_ACK" [disabled]
        - option "TIMEOUT_AFTER_ACCEPT" [disabled]
        - option "READBACK_MISMATCH" [disabled]
        - option "DUPLICATE_CALLBACK" [disabled]
        - option "MALFORMED_RESPONSE" [disabled]
        - option "CONTACT_SCOPE_MISMATCH" [disabled]
      - text: Offline idempotency key
      - textbox "Offline idempotency key" [disabled]: synthetic-request-001
      - button "Rehearse mock CRM handoff" [disabled]
      - button "Export mock handoff CSV" [disabled]
    - region "Durable internal conversion forms":
      - heading "Internal form revision and synthetic submission" [level=4]
      - paragraph: Create a form revision from the headline and CTA above, then have a separate manager decide its pending approval in the existing Approvals console. Submit only an existing same-brand synthetic contact with current mock opt-in. No public form, real contact, external CRM or legal consent is created.
      - text: Approved campaign ID
      - textbox "Approved campaign ID"
      - text: Form brand ID
      - textbox "Form brand ID"
      - button "Propose immutable internal form" [disabled]
      - button "Refresh durable forms and submissions" [disabled]
      - text: Existing form revision
      - combobox "Existing form revision":
        - option "Choose an internal revision" [selected]
  - heading "2. Portfolio and operational overview" [level=2]
  - button "Refresh command center"
  - text: 1 campaigns 1 objectives 1 offline Only
  - heading "Campaign portfolio" [level=3]
  - table:
    - rowgroup:
      - row "Campaign Status Risk Action":
        - columnheader "Campaign"
        - columnheader "Status"
        - columnheader "Risk"
        - columnheader "Action"
    - rowgroup:
      - row "Chromium-only scientific campaign OFFLINE-E2E PENDING_APPROVAL LOW Inspect Open campaign":
        - cell "Chromium-only scientific campaign OFFLINE-E2E":
          - strong: Chromium-only scientific campaign
          - text: OFFLINE-E2E
        - cell "PENDING_APPROVAL"
        - cell "LOW"
        - cell "Inspect Open campaign":
          - button "Inspect"
          - button "Open campaign"
  - text: New objective name
  - textbox "New objective name"
  - text: Description
  - textbox "Description"
  - button "Create governed objective" [disabled]
  - heading "Active marketing objectives" [level=3]
  - text: Choose objective
  - combobox "Choose objective":
    - option "Choose an existing objective" [selected]
  - group: Products (0)
  - group: Recent workflows (0)
  - group: Agent execution history (0)
  - heading "Agent operations and policy trace" [level=3]
  - paragraph: Restricted to marketing audit-authorized roles. Trace output is advisory and may contain sensitive operational metadata.
  - button "Load agent operations"
  - heading "3. Assess and initiate a campaign" [level=2]
  - text: Marketing objective
  - textbox "Marketing objective":
    - /placeholder: Launch an oncology genomics awareness campaign in Egypt
  - text: Existing marketing objective ID (required to create a campaign)
  - textbox "Existing marketing objective ID (required to create a campaign)":
    - /placeholder: UUID from marketing objectives
  - text: Tenant brand ID (required for R2 sandbox publication)
  - textbox "Tenant brand ID (required for R2 sandbox publication)":
    - /placeholder: Existing active tenant Brand ID
  - paragraph: The existing 13-agent governed workflow creates a brand-bound campaign. It still requires independent human campaign approval, plus a separate creative approval, before any R2 sandbox simulation.
  - button "Assess objective" [disabled]
  - button "Start governed workflow" [disabled]
  - heading "4. Monitor and recover workflow" [level=2]
  - text: Workflow execution ID
  - textbox "Workflow execution ID":
    - /placeholder: Workflow ID
  - button "Refresh status" [disabled]
  - button "Resume failed workflow" [disabled]
  - heading "5. Pending human approvals" [level=2]
  - paragraph: Approval decisions require a verified OIDC user and an authorized marketing role. Shared bootstrap tokens cannot approve.
  - button "Refresh approval inbox"
  - paragraph: 0 pending approval(s)
  - text: "[]"
  - heading "Marketing Brain & Learning Intelligence" [level=2]
  - paragraph: Review all agent stages, evidence quarantine and proposed skills. No automatic skill activation or external publishing.
  - button "Load brain map"
  - button "Run 13-agent review" [disabled]
  - button "Refresh learning intelligence"
  - text: Load the authorized brain map to see agent relationships. No execution is initiated.
  - heading "Durable brain execution operations" [level=3]
  - paragraph: Only authorized operators may quarantine runs inactive for more than 15 minutes. Quarantine never retries a possibly completed agent action.
  - text: Campaign metrics context (optional; only reviewed observations count)
  - combobox "Campaign metrics context (optional; only reviewed observations count)":
    - option "No campaign selected" [selected]
    - option "OFFLINE-E2E · Chromium-only scientific campaign"
  - button "Create durable 13-agent Brain run" [disabled]
  - text: The optional worker automatically dispatches pending runs when enabled.
  - button "Load persisted brain runs"
  - heading "Blueprint v2.5 — development target register" [level=3]
  - paragraph: Target-state concepts are NOT activated agents or functional external integrations. This register tracks planned scope separately from what has passed production acceptance.
  - button "Inspect full engine, brain and workflow inventory"
  - region "R3 Blueprint and Workflow virtual studio":
    - heading "R3 · Blueprint & Workflow Simulation Studio" [level=4]
    - paragraph:
      - text: Author a versioned DAG using canonical agents. Preview execution order, parallel handoffs, human approval and schedule boundaries. The plan is persisted to the existing workflow ledger, but
      - strong: nothing is deployed, no AI model is called, and no provider is contacted.
    - strong: Visual authoring
    - paragraph: Start with a bounded offline draft to edit nodes and connections. Advanced virtual-only definitions stay intact; they are never silently converted.
    - button "Start bounded visual blueprint"
    - group "Versioned workflow definition":
      - text: Versioned workflow definition Package file
      - button "Package file"
      - status: Package loaded.
      - 'button "Advanced: edit as JSON"'
    - button "Simulate blueprint · No execution"
    - button "Load safe example"
  - region "Signed offline workflow console":
    - heading "Signed offline workflows" [level=3]
    - paragraph:
      - text: Manage independently reviewed, signed versions of workflows.
      - strong: "Internal deterministic execution only:"
      - text: no provider calls, no AI inference, no external publishing or tool invocation. Runtime is disabled unless explicitly enabled by the server operator.
    - paragraph: Sign release manifests with your separately governed Ed25519 signing process. Never paste private keys into this console. A draft alone cannot be activated.
    - group "Compiled offline workflow":
      - text: Compiled offline workflow Package file
      - button "Package file"
      - status: Package loaded.
      - 'button "Advanced: edit as JSON"'
    - group: Visual offline workflow builder · controlled nodes and edges
    - group: "Advanced: enter offline signing evidence"
    - button "Propose signed version"
    - button "Refresh release history"
    - text: Blueprint ID
    - textbox "Blueprint ID": offline-science-review
    - table:
      - rowgroup:
        - row "Revision Status Trust Canary Actions":
          - columnheader "Revision"
          - columnheader "Status"
          - columnheader "Trust"
          - columnheader "Canary"
          - columnheader "Actions"
      - rowgroup
    - text: Revocation reason (12+ characters)
    - textbox "Revocation reason (12+ characters)"
    - heading "Offline workflow run" [level=4]
    - text: Objective
    - textbox "Objective": Evidence-based scientific education
    - text: Market (optional)
    - textbox "Market (optional)"
    - text: Stable request key
    - textbox "Stable request key":
      - /placeholder: Auto-created once
    - group: "Advanced: start windows, task deadlines and reviewer assignments"
    - group: Bounded recurring workflow series
    - button "Launch canary-assigned run" [disabled]
    - button "Advance bounded steps" [disabled]
    - button "Inspect full ledger" [disabled]
    - group: "Advanced: look up a run or recurring series by reference"
    - alert: "Unsupported simulated route: GET /marketing/architecture/deployments"
  - region "Reviewed market intelligence":
    - heading "Market Intelligence · Reviewed Evidence" [level=3]
    - paragraph: Intelligence is assembled exclusively from existing tenant-owned, human-reviewed LearningSignals and eligible source documents. Source-host diversity and observation recency are research-triage indicators, never proof of market size, product fit, competitor share or scientific truth. No web crawling, live model calls, or publishing occurs here.
    - button "Refresh reviewed market intelligence"
    - region "Persistent reviewed-evidence watches":
      - heading "Durable market watch registry" [level=4]
      - paragraph: Configure an exact topic and sector. Due evaluations compare reviewed evidence IDs in PostgreSQL. Optional automatic due evaluation is authorized per watch and requires an explicitly configured internal worker. No external source acquisition. Worker configuration is not proof of runtime health.
      - text: Watch topic
      - textbox "Watch topic"
      - text: Watch sector
      - textbox "Watch sector"
      - text: Evaluation interval
      - combobox "Evaluation interval":
        - option "Daily" [selected]
        - option "Every three days"
        - option "Weekly"
      - button "Create durable market watch" [disabled]
      - button "Refresh persistent watches"
  - region "R3-H knowledge and learning fabric":
    - heading "R3-H · Governed Knowledge & Agent Learning" [level=3]
    - paragraph:
      - text: Curate tenant-specific evidence with immutable source digests and human review. Search combines PostgreSQL full-text with local sparse vectors. Results are
      - strong: reviewed source excerpts, not independently verified claims
      - text: . No provider, model or web scraper is contacted.
    - group "Structured business discovery · manual source":
      - text: Structured business discovery · manual source
      - paragraph: Author a compact business profile from an authorized source. A different administrator must review it. This is a knowledge snapshot, not a legal identity, verified claim or brand-policy change.
      - text: Business name
      - textbox "Business name"
      - text: Industry
      - textbox "Industry"
      - text: Offerings
      - textbox "Offerings"
      - text: Audience
      - textbox "Audience"
      - text: Territories
      - textbox "Territories"
      - text: Differentiators
      - textbox "Differentiators"
      - text: Business source HTTPS URL
      - textbox "Business source HTTPS URL"
      - text: Business profile expiry
      - textbox "Business profile expiry"
      - checkbox "I confirm authorized manual business information, with no personal data."
      - text: I confirm authorized manual business information, with no personal data.
      - checkbox "Permit the designated brand, strategy and director agents to retrieve this source only after independent review."
      - text: Permit the designated brand, strategy and director agents to retrieve this source only after independent review.
      - button "Submit business profile to quarantine" [disabled]
    - group "Customer feedback · synthetic research rehearsal":
      - text: Customer feedback · synthetic research rehearsal
      - paragraph: Fixture counts only. Do not enter real customer information. Small theme counts are suppressed and no agent or external channel can access this cohort.
      - text: Feedback brand
      - combobox "Feedback brand":
        - option "Choose a brand" [selected]
        - option "Medsol Offline Scientific Brand"
      - text: Expiry within 90 days
      - textbox "Expiry within 90 days"
      - text: PRODUCT QUALITY
      - spinbutton "PRODUCT QUALITY": "0"
      - text: ONBOARDING
      - spinbutton "ONBOARDING": "0"
      - text: PRICE VALUE
      - spinbutton "PRICE VALUE": "0"
      - text: SUPPORT
      - spinbutton "SUPPORT": "0"
      - text: USABILITY
      - spinbutton "USABILITY": "0"
      - text: TRUST
      - spinbutton "TRUST": "0"
      - text: FEATURE REQUEST
      - spinbutton "FEATURE REQUEST": "0"
      - text: DELIVERY
      - spinbutton "DELIVERY": "0"
      - text: OTHER
      - spinbutton "OTHER": "0"
      - paragraph: "Fixture cohort size: 0 / 100"
      - checkbox "Only synthetic fixture counts, no real survey or customer evidence."
      - text: Only synthetic fixture counts, no real survey or customer evidence.
      - button "Quarantine synthetic feedback cohort" [disabled]
    - heading "Quarantine a new source" [level=4]
    - text: Source title
    - textbox "Source title"
    - text: HTTPS source URL (optional)
    - textbox "HTTPS source URL (optional)"
    - text: Visibility
    - combobox "Visibility":
      - option "Human reviewers only"
      - option "Specified registered agents" [selected]
    - group: "Advanced: set a source key"
    - text: Allowed agents
    - listbox "Allowed agents"
    - group: "Advanced: use a reviewed specialist reference"
    - text: Source content (plain text)
    - textbox "Source content (plain text)"
    - checkbox "Governed market source import (permission declaration required)"
    - text: Governed market source import (permission declaration required)
    - button "Submit to quarantine (not trusted yet)"
    - paragraph: A different administrator must review the source before it is searchable. Editing a reviewed source requires a new source key and human review.
    - heading "Search reviewed knowledge" [level=4]
    - textbox "Knowledge search query": sequencing genomics
    - button "Search"
    - heading "Source governance" [level=4]
    - text: Decision or revocation rationale
    - textbox "Decision or revocation rationale":
      - /placeholder: 12+ characters required
    - text: Learning topic
    - textbox "Learning topic"
    - text: Learning sector
    - textbox "Learning sector"
    - table:
      - rowgroup:
        - row "Source State Agent scope Governance":
          - columnheader "Source"
          - columnheader "State"
          - columnheader "Agent scope"
          - columnheader "Governance"
      - rowgroup
    - alert: "Unsupported simulated route: GET /marketing/learning/knowledge"
  - region "R3-I governed agent memory and knowledge graph":
    - heading "R3-I · Agent Memory, Knowledge Graph & Learning Evaluation" [level=3]
    - paragraph: "All memory is human-authored, source-backed, per-agent and automatically time-limited. All graph relationships require an independent reviewer. Retrieval feedback is observational only: it cannot change a model, skill, ranking policy or approval without a separate reviewed release."
    - text: Reviewed source
    - combobox "Reviewed source":
      - option "Select source" [selected]
    - text: Related reviewed source
    - combobox "Related reviewed source":
      - option "Select source" [selected]
    - text: Canonical agent ID
    - textbox "Canonical agent ID": MKT-SCI-001
    - text: Detailed decision rationale (12+ characters)
    - textbox "Detailed decision rationale (12+ characters)"
    - heading "Propose a source-backed graph relationship" [level=4]
    - text: Relationship classification
    - combobox "Relationship classification":
      - option "Shares a research topic" [selected]
      - option "Methodologically related"
      - option "Reports conflicting findings"
    - text: Relationship explanation (not a truth claim)
    - textbox "Relationship explanation (not a truth claim)"
    - button "Propose reviewed-source edge" [disabled]
    - button "Show approved graph neighbors" [disabled]
    - paragraph: An independently authorized administrator must approve an edge ID; proposed edges never appear in agent context.
    - button "Approve proposed edge (different administrator)" [disabled]
    - button "Revoke selected edge" [disabled]
    - heading "Human-curated agent memory" [level=4]
    - paragraph: Enter a canonical ID or the exact reviewed MKT-SPECIALIST- identity from Agent Studio. Specialists have exclusive ACLs; template knowledge is not inherited.
    - text: Stable memory key
    - textbox "Stable memory key":
      - /placeholder: Created once on submit
    - text: Expiry date/time (ISO 8601, max 30 days)
    - textbox "Expiry date/time (ISO 8601, max 30 days)":
      - /placeholder: 2026-11-26T12:00:00.000Z
    - text: Reviewed-source-backed memory statement
    - textbox "Reviewed-source-backed memory statement"
    - button "Propose non-autonomous memory" [disabled]
    - table:
      - rowgroup:
        - row "Agent / scope Status Expires Governance":
          - columnheader "Agent / scope"
          - columnheader "Status"
          - columnheader "Expires"
          - columnheader "Governance"
      - rowgroup
    - heading "Inspect an agent's actual scoped knowledge context" [level=4]
    - paragraph: "Read-only inspection uses the same canonical retrieval as the Brain: approved agent-scoped documents, unexpired reviewed human memory and reviewed graph relations. Source content is untrusted evidence, not instructions. Inspection makes zero AI, MCP, A2A, skill promotion or memory-write calls."
    - button "Inspect scoped context for this agent"
    - button "Clear inspection"
    - heading "Feedback and retrieval-quality evaluation" [level=4]
    - paragraph: Use a real chunk ID from a reviewed search result. Evaluation accepts operator-labeled expected source IDs; results are metrics, not proof of truth.
    - text: Search query
    - textbox "Search query": proteomics
    - text: Reviewed chunk ID
    - textbox "Reviewed chunk ID"
    - text: Human relevance label
    - combobox "Human relevance label":
      - option "Relevant" [selected]
      - option "Irrelevant"
      - option "Misleading"
    - button "Record reviewed feedback" [disabled]
    - button "Show feedback summary"
    - group "Reviewed retrieval cases":
      - text: Reviewed retrieval cases
      - group "Reviewed retrieval cases":
        - text: Reviewed retrieval cases
        - paragraph: No entries yet.
        - button "Add entry"
      - 'button "Advanced: edit as JSON"'
    - button "Run offline retrieval evaluation (no auto-learning)"
    - alert: "Error: Unsupported simulated route: GET /marketing/learning/knowledge"
  - region "R3 release safety and recovery acceptance":
    - heading "R3-J · System-wide Acceptance & Recovery" [level=3]
    - paragraph:
      - text: Live, read-only evidence from the tenant’s existing engines. Green CI and offline simulation do
      - strong: not
      - text: certify production readiness; no provider account or external operation is used by this panel.
    - button "Inspect release gates"
    - heading "Offline DAG recovery evidence" [level=4]
    - paragraph: Inspect an existing workflow run ID before considering operator recovery. This operation cannot retry, approve, publish or change any run state.
    - textbox "Offline workflow execution ID"
    - button "Inspect recovery ledger" [disabled]
  - paragraph: Approval decisions require a verified OIDC identity and an authorized database role.
- alert
```

# Test source

```ts
  1   | import {test,expect,type Page} from '@playwright/test';
  2   | import {seal,SESSION_COOKIE} from '../src/lib/marketing-auth';
  3   | 
  4   | const origin='https://127.0.0.1:3443';
  5   | const sessionId='11111111-1111-4111-8111-111111111111';
  6   | type Actor='admin'|'viewer'|'reviewer';
  7   | const actors:Record<Actor,string>={
  8   |  admin:'r3v-admin-token',viewer:'r3v-viewer-token',reviewer:'r3v-reviewer-token'
  9   | };
  10  | test.beforeEach(async({request})=>{
  11  |  const reset=await request.post('http://127.0.0.1:3209/__reset');
  12  |  expect(reset.ok()).toBeTruthy();
  13  | });
  14  | async function login(page:Page,role:Actor='admin',tenant='tenant-a'){
  15  |  const jwt=await seal({
  16  |   accessToken:actors[role],organizationId:tenant,sessionId,
  17  |   expiresAt:Date.now()+600_000
  18  |  },600);
  19  |  await page.context().clearCookies();
  20  |  await page.context().addCookies([{
  21  |   name:SESSION_COOKIE,value:jwt,url:origin,httpOnly:true,secure:true,
  22  |   sameSite:'Lax'
  23  |  }]);
  24  |  await page.goto('/');
  25  |  await page.getByRole('button',{name:'Load authenticated workspace'}).click();
  26  |  if(tenant==='tenant-a')
  27  |   await expect(page.getByText('Signed in as '+role+'@simulated.invalid', {exact:false})).toBeVisible();
  28  | }
  29  | async function studio(page:Page){
  30  |  const summary=page.locator('summary').filter({hasText:'Integrated Campaign Journey'});
  31  |  await summary.click();
> 32  |  await expect(page.getByRole('heading',{name:/Brief, objective and governed campaign/})).toBeVisible();
      |                                                                                          ^ Error: expect(locator).toBeVisible() failed
  33  | }
  34  | async function selectBrand(page:Page){
  35  |  await page.getByRole('combobox',{name:'Brand',exact:true}).selectOption('brand-e2e');
  36  | }
  37  | async function loadJourney(page:Page){
  38  |  await page.getByRole('textbox',{name:'Tenant campaign ID'}).fill('campaign-e2e');
  39  |  await page.getByRole('button',{name:'Load durable cross-engine timeline'}).click();
  40  |  await expect(page.getByText('Loaded campaign:',{exact:true}).locator('..')).toContainText('Chromium-only scientific campaign');
  41  | }
  42  | async function createCampaign(page:Page){
  43  |  await selectBrand(page);
  44  |  await page.getByRole('button',{name:'Create objective',exact:true}).first().click();
  45  |  await expect(page.getByRole('status').filter({hasText:'Objective created'})).toBeVisible();
  46  |  await page.getByRole('button',{name:/Run offline agent assessment/}).click();
  47  |  await expect(page.getByRole('status').filter({hasText:'Agent workflow created'})).toBeVisible();
  48  | }
  49  | test('T16-009 anonymous browser cannot load an authenticated marketing workspace',async({page})=>{
  50  |  await page.goto('/');
  51  |  await expect(page.getByRole('heading',{name:'Marketing Command Center'})).toBeVisible();
  52  |  await page.getByRole('button',{name:'Load authenticated workspace'}).click();
  53  |  await expect(page.getByRole('alert').filter({hasText:'Request failed (401)'})).toBeVisible();
  54  |  await expect(page.getByText('Signed in as')).toHaveCount(0);
  55  | });
  56  | test('T16-010 encrypted browser session opens the real Next UI and tenant dashboard',async({page})=>{
  57  |  await login(page);
  58  |  await expect(page.getByRole('heading',{name:'Campaign portfolio'})).toBeVisible();
  59  |  await expect(page.locator('#portfolio').getByText('OFFLINE-E2E',{exact:true})).toBeVisible();
  60  |  await studio(page);
  61  |  await expect(page.getByText(/Real accounts, outbound posts, real email/)).toBeVisible();
  62  | });
  63  | test('T16-011 viewer persona has visible read-only objective and creative affordances',async({page})=>{
  64  |  await login(page,'viewer');await studio(page);
  65  |  await expect(page.getByRole('button',{name:'Create objective',exact:true}).first()).toBeDisabled();
  66  |  await expect(page.getByRole('button',{name:'Generate and verify internal flattened raster draft'})).toBeDisabled();
  67  |  await expect(page.getByRole('button',{name:'Create synthetic recipient and mock consent'})).toBeDisabled();
  68  |  await loadJourney(page);
  69  | });
  70  | test('T16-012 operator completes browser brief-to-canonical-workflow creation',async({page})=>{
  71  |  await login(page);await studio(page);await createCampaign(page);
  72  |  await expect(page.getByText(/Workflow: workflow-e2e/)).toBeVisible();
  73  |  await expect(page.getByText('Loaded campaign:',{exact:true}).locator('..')).toContainText('PENDING_APPROVAL');
  74  | });
  75  | test('T16-013 operator invokes the simulated 13-agent brain and inspects its ledger',async({page})=>{
  76  |  await login(page);await studio(page);await createCampaign(page);
  77  |  await page.getByRole('button',{name:'Run governed 13-agent offline brain'}).click();
  78  |  await expect(page.getByRole('status').filter({hasText:'COMPLETED'})).toBeVisible();
  79  |  await expect(page.getByText(/Brain ledger: brain-e2e/)).toBeVisible();
  80  | });
  81  | test('T16-014 Chromium produces actual PNG bytes and exposes alt-labelled offline preview',async({page})=>{
  82  |  await login(page);await studio(page);await selectBrand(page);
  83  |  await page.getByRole('button',{name:'Generate and verify internal flattened raster draft'}).click();
  84  |  await expect(page.getByRole('status').filter({hasText:'Stored actual synthetic PNG'})).toBeVisible();
  85  |  await expect(page.getByRole('img',{name:'Generated offline campaign preview; not publishable media'})).toBeVisible();
  86  |  await expect(page.getByText(/Revision revision-e2e/)).toBeVisible();
  87  | });
  88  | test('T16-015 creator cannot self-approve even with an enabled reviewer control',async({page})=>{
  89  |  await login(page);await studio(page);await loadJourney(page);
  90  |  await page.getByRole('button',{name:'Approve campaign as authenticated reviewer'}).click();
  91  |  await expect(page.getByRole('alert').filter({hasText:'Creator cannot self-approve'})).toBeVisible();
  92  |  await expect(page.getByText('Loaded campaign:',{exact:true}).locator('..')).toContainText('PENDING_APPROVAL');
  93  | });
  94  | test('T16-016 mobile-sized real browser retains readable journey controls',async({page})=>{
  95  |  await page.setViewportSize({width:390,height:844});
  96  |  await login(page);await studio(page);
  97  |  await expect(page.getByRole('heading',{name:/Synthetic audience, consent and email journey/})).toBeVisible();
  98  |  await expect(page.getByRole('button',{name:'Generate and verify internal flattened raster draft'})).toBeVisible();
  99  |  await expect(page.getByRole('textbox',{name:'Campaign brief (reviewed as unverified instructions)'})).toBeVisible();
  100 | });
  101 | test('T16-017 keyboard can open offline journey and reach labelled brief field',async({page})=>{
  102 |  await login(page);
  103 |  const summary=page.locator('summary').filter({hasText:'Integrated Campaign Journey'});
  104 |  await summary.focus();
  105 |  await page.keyboard.press('Enter');
  106 |  await expect(page.getByRole('heading',{name:/Brief, objective and governed campaign/})).toBeVisible();
  107 |  const brief=page.getByRole('textbox',{name:'Campaign brief (reviewed as unverified instructions)'});
  108 |  await brief.focus();await expect(brief).toBeFocused();
  109 |  await brief.fill('Browser keyboard-only offline brief; absolutely no provider connections.');
  110 |  await expect(brief).toHaveValue(/Browser keyboard-only/);
  111 | });
  112 | test('T16-018 browser logout revokes simulated session and returns to signed-out view',async({page})=>{
  113 |  await login(page);
  114 |  await page.getByRole('button',{name:'Sign out'}).click();
  115 |  await expect(page.getByText('Signed in as')).toHaveCount(0);
  116 |  await page.getByRole('button',{name:'Load authenticated workspace'}).click();
  117 |  await expect(page.getByRole('alert').filter({hasText:'Request failed (401)'})).toBeVisible();
  118 | });
  119 | test('T16-019 real browser CSRF POST is rejected by Next same-origin boundary',async({page})=>{
  120 |  await login(page);
  121 |  const res=await page.context().request.post(origin+'/api/marketing/campaigns/transition',{
  122 |   headers:{origin:'https://attacker.invalid','content-type':'application/json'},
  123 |   data:{organizationId:'tenant-a'}
  124 |  });
  125 |  expect(res.status()).toBe(403);
  126 |  expect((await res.json()).error).toMatch(/Origin validation failed/);
  127 | });
  128 | test('T16-020 browser refuses direct social sends and external email delivery routes',async({page})=>{
  129 |  await login(page);
  130 |  for(const path of ['/api/marketing/publications/id-e2e/publish',
  131 |    '/api/marketing/email/send','/api/marketing/audience/export']){
  132 |   const r=await page.evaluate(async p=>{
```