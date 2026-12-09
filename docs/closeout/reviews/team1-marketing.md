# Team 1 (Marketing organisation) trial of Medsol AI Marketing OS

Date of trial: 2026-12-09. Build: branch `main` at `c952e8c6` (Round 11, C11a guided setup + C11b automation rules). Reviewer: one reviewer playing 15 marketing personas in turn (plus a second admin and a read-only observer). All personas are fictional; no real personal data was used.

## 1. How the trial was run (and its limits)

Stack, all local and disposable, nothing external contacted:
- PostgreSQL 16, database `mktg_team1`, migrations applied with `prisma migrate deploy` (including `20261209070000_wf99_automation_rules`). The API ran as a restricted login (`mktg_runtime`: NOSUPERUSER, NOBYPASSRLS); `/readyz` reported `restrictedRoleVerified:true`.
- Compiled Nest API on :3910 (OIDC mode, fixed tenant `medsol-team1`), the brain worker process (`MARKETING_BRAIN_WORKER_ENABLED=true`, as in `infra/pilot/compose.yml`), production Next.js on :3900, a TLS loopback proxy on :3943.
- Identity: the repo's own CI IdP fixture is hard-gated to GitHub Actions and a `marketing_test` database, so I did not spoof those gates. I wrote my own tiny local JWKS signer (outside the repo) and configured the API with the real Entra issuer format but a local JWKS URL. Tokens are signed RS256 and verified by the unmodified API. Browser sessions were created the same way the repo's e2e fixture does it (`POST /marketing/sessions`, then a sealed `__Host-medsol_session` cookie). **The interactive OIDC login redirect itself was NOT exercised.**
- Driving: real Chromium (Playwright) against the real UI for navigation, campaign creation, Arabic/RTL, mobile and screenshots; direct API calls (same bearer + session header the BFF uses) for the long journeys. Where I used the API instead of the UI, it is marked "API".
- Seeded 17 users straight into the DB under tenant context (the Users UI was not used to invite them): CMO, VP Brand, Head of Demand Gen, Paid Media, Content Director, Copywriter, Social, Community, Email/CRM, SEO, Analytics, PR, Compliance, Designer, Agency partner (brand-scoped), an org admin (Marketing Ops), a second admin, and a viewer.
- Not done: `pnpm -r test` and the Postgres integration suite were not run (I was reviewing product behaviour, not CI). The existing Playwright suites were not run. Real email/social/ads connectors are off by design and untested. Setup of custom roles and approval rules through the Settings UI was not exercised end to end.
- Evidence directory (screenshots, scripts, logs): `/tmp/claude-0/-home-user-medsol-ai-marketing-os/247178f1-3e18-5120-8346-aab112a2ab35/scratchpad/` (`shots/*.png`, `j1.js`...`j15.js` API journeys, `ui*.js` browser scripts, `api.log`).

Coverage honesty: CMO, Head of Demand Gen, VP Brand, Compliance, Marketing Ops, Content/Copy and Agency were driven through real journeys. Paid, Social, Community, Email, SEO, PR, Designer and Analytics got role/permission probes and screenshots of their tabs but NOT full task journeys.

## 2. Journey results at a glance

| Journey | Result |
|---|---|
| Setup checklist (Home) | Renders; 5 steps. Company setup needs maker + a second ADMIN (see F2). Works once two admins exist. |
| Company profile -> submit -> approve | Works. Self-approval rejected (403 "Independent reviewer required"). CMO cannot approve (needs ADMIN). |
| Brand voice draft -> submit -> approve | Works (VP Brand maker, CMO checker). Self-approval rejected. English banned words scored; Arabic needs Arabic banned words. |
| Campaign brief -> create (UI) | Works for Head of Demand Gen once an objective exists; objective creation was denied to her (F3). |
| Campaign -> approval -> approved (maker != checker) | Works mechanically; requester cannot approve own; but see F1 (wrong approver succeeded, no regulated gate). |
| Draft generation (EN + AR) | Works as labelled template drafts ("AI not connected"). Absolute-claim blocker fires in EN and AR. |
| Regulated review / compliance check | No rulebook for Medsol's products and markets; rulebook/claims maintenance locked to admins (F2, F7). |
| Calendar / marketing moments | Good data (Ramadan, Eid, Isra and Mi'raj, Saudi Founding Day with the right filters). Default feed ignores approved company context (F4). |
| Reports | `cmo-summary`, `campaign-portfolio` run and return honest empty/RECORDED states. |
| Notifications | Work with the worker; none without it. Noisy and one jargon leak (F8). |
| Automation rules (WF99) | Create -> dry-run -> submit -> second-person approve works; NOTIFY-only is enforced; only admins can see or create rules (F2). |
| Agency partner restriction | Strong: brand-scoped, 403 on everything not brand-aware (positive). |
| Arabic / RTL | Shell and many screens translate and mirror correctly when `user.locale=ar`; body content partly English (F5). |
| Mobile 390px, dark mode | No horizontal overflow on Home, Review, Plan, Create; layout usable. |

## 3. Per-persona feedback

### 1. Layla, CMO (marketing-director template)
Tried (UI + API): Home leadership desk, approvals queue, CMO dashboard, created the first objective, approved company voice, approved campaigns, Settings.
Worked: Home shows approvals/priorities/moments; dashboard and reports load; approval request notification arrived (with worker); the Review > Approvals queue ("Waiting for me") is clear; "External effects off" badge is reassuring.
Blocked: Cannot approve company setup (needs ADMIN, MANAGE_TENANT), cannot create automation rules or even read them (403), cannot register a brand. Settings shows "Company setup" form she cannot submit.
Expected: A CMO to own company setup sign-off and to author "notify me when X" rules. Wanted a one-screen "what is waiting on me across approvals, risks, spend" with counts; Home gives a count but the Insights CMO dashboard is nearly empty (no data yet, honestly labelled).

### 2. Sofia, VP Brand
Tried (API): brand voice draft, submit, score; foundation builder; brand master propose.
Worked: Maker/checker works (CMO approved). Voice scoring explains each hit ("Uses banned word 'cheap'", BLOCKER). Foundation builder enforces a fixed personality vocabulary (trustworthy, caring, innovative, energetic, premium).
Blocked: Brand master propose failed with "Invalid brand color" (I did not supply a colour; the error does not say the field is required or its format). Cannot create the brand records themselves (admin only). Voice is heuristic ("method: HEURISTIC") and English-centred.
Expected: Per-market voice (EG/KSA/UAE Arabic registers: Modern Standard vs Gulf vs Egyptian), Arabic preferred/banned lists with morphology, a style guide upload.

### 3. Karim, Head of Demand Gen (marketing-manager)
Tried (UI, then API): New campaign dialog, objective choice, risk, stage transitions.
Worked: The New campaign form is short and clear; the campaign card tells the next step ("Assess the idea: audience, objective and risk") with one-click moves; campaign created in two clicks once an objective existed.
Blocked: Could not create the objective the form requires ("Tenant role policy denies: MANAGE_OBJECTIVE", a message he cannot act on). Could not see the approvals he had requested (`approvals/pending` is 403 for him). The campaign form has no brand field, budget or dates ("set later in Plans & budget").
Expected: Funnel/pipeline view tying campaigns to leads and cost per lead; MQL/SQL targets on the campaign. Leads/attribution tab was empty (no tracking links), which is expected but gives him nothing to judge.

### 4. Dana, Performance / Paid Media Lead
Tried (UI screenshot + API): Publish > Advertising, `growth/ads` gates.
Worked: Honest gating: each connector lists exactly why it is blocked ("External effects are switched off", "No credential...", "global stop is on"). Ads UI is labelled Simulation for META and GOOGLE.
Blocked/Expected: Nothing to optimise: no spend data, no platform import, no budget pacing view; `budget` is not an API route I could find (404 on GET `budget`; the UI tab is "Plans & budget"). Her `marketing-manager` template gives her the same rights as the social and email managers (F6). Not tested: ad approval, budget rules.

### 5. Ines, Content Director
Tried (API + UI screenshots of Create): draft generation, calendar, copy variants tab.
Worked: Drafts are clearly internal and require review; quality flags (TEMPLATE_DRAFT, HUMAN_REVIEW_REQUIRED, VOICE_SCORE, claim blocker) are useful and honest.
Blocked: Without an AI provider the "draft" is the brief repeated as headline and body (template). Not testable: tone, structure, long-form. Editorial calendar to publication is a sandbox ("Campaign-to-Publication Sandbox", nothing sent).
Expected: Real content calendar with Gantt, owners, status, and approvals per piece.

### 6. Yusuf, Senior Copywriter (content-creator)
Tried (API): EN and AR drafts, claims-heavy brief.
Worked: The claims blocker fired on "miracle... guaranteed to cure" (EN) and on Arabic "علاج مضمون 100%". Voice score visible per draft.
Blocked: Cannot run `compliance/check` on his own copy (403 `compliance:view`); only reviewers can, so he finds out late. Arabic draft = brief echoed, CTA localised ("اعرف المزيد") only.
Expected: Pre-flight check against the rulebook for the copywriter; revision history and side-by-side diff.

### 7. Mona, Social Media Manager (marketing-manager)
Tried (UI): Publish hub tabs, Arabic UI, mobile.
Worked: Hub with 10 tabs, each labelled Simulation where applicable; inbox/threads endpoint reachable; Arabic UI polished in the shell.
Blocked: Social publishing is a 5-step sandbox (draft, approve, prepare, simulate schedule, receipts simulated): no real network previews; stepper labels visibly overlap on the Publish screen at 1440px ("2. Approve" collides with "3. Prepare publication"; "4. Simulate schedule" with "5."). Page says "Times are shown in your time zone: UTC" although the org time zone setting was Africa/Cairo (unverified whether this is the browser zone).
Expected: Platform-specific previews (character limits, hashtags, Arabic line-breaks), best-time proposals in Cairo/Riyadh/Dubai time, a drag-and-drop calendar.

### 8. Tariq, Community Manager (content-creator template)
Tried (API probes): inbox threads, cases.
Worked: `growth/inbox/threads` readable.
Blocked: His role (content-creator) has no inbox/community/engagement permissions and cannot schedule or reply; there is no community-manager template (F6). Adverse-event/safety intake rejected my 1-line input with "text required" (field name not stated); full triage not exercised.
Expected: SLA timers, canned replies with approved claims, escalation to compliance for adverse-event comments (safety intake exists; not exercised).

### 9. Hana, Email / CRM Lifecycle Manager (marketing-manager)
Tried (API probes + tab sampling): leads endpoints.
Worked: Leads list reachable. External email is hard-off (`MARKETING_REAL_EMAIL_ENABLED=false`) and labelled.
Blocked/Not tested: Consent, suppression, segments, journeys not driven; screenshots only. The template gives her `email:manage` but not `email:release` (good separation), same as the PR and Paid managers (F6).
Expected: Consent ledger visible at send time, deliverability status, journey builder with preview in Arabic and English.

### 10. Rami, SEO / Web Lead (content-creator)
Tried (API probes): leads, trends.
Blocked: `growth/leads` 403 (`leads:view`); the Website/leads tabs are in his hub but empty for him. No SEO audit or keyword view found in the areas I opened; the blueprint lists SEO/AEO (E34/WF37) but I could not reach a usable SEO screen from the Publish hub (unverified whether it is under Website).
Expected: Technical audit, keyword tracking, schema generation with approval.

### 11. Nadia, Marketing Ops / Analytics Lead (analyst)
Tried (API): reports catalog and runs, CSV export, performance, executive dashboard, growth revenue brief.
Worked: Reports are honest: `simulated:false`, `mutatesState:false`, "Real leads RECORDED (Last touch, 30-day window)"; revenue brief states "Booked calls are not tracked yet" and "Currencies are never converted".
Blocked: `performance/observations` returns 403 (READ_AUDIT) for an Analyst, so the Performance tab's core data is unavailable to the role that owns it (F6). Report CSV endpoint returned an object through my JSON parse, not verified as downloadable CSV.
Expected: Attribution model comparison, UTM governance, scheduled report delivery by email (disabled by design).

### 12. Jonas, PR / Earned Media Manager (marketing-manager)
Tried (API): trends, engagements.
Worked: Trends endpoint reachable.
Blocked: `engagements` 403: "Professional engagement requires an active regulated industry pack", although the approved company context lists HEALTHCARE (F4). No media list / journalist CRM / coverage tracker found (not in the registry I read for PR beyond engagements; unverified).
Expected: Press-release approval flow with compliance sign-off, media monitoring, crisis holding statements.

### 13. Dr. Aya, Regulatory / Compliance Reviewer (claims-reviewer)
Tried (API + UI): approvals decide, rulebook starters, compliance check, rulebook save, claims register, regulator submissions, materials.
Worked: She can decide approvals/materials. Starter library explicitly says "Starter only... validate against current regulation". The checker never claims compliance (`certifiesCompliance:false`, verdict `NO_APPROVED_RULEBOOK`).
Blocked: Cannot save or submit a rulebook, add or retire claims, record regulator submissions or run the sweep (all MANAGE_TENANT, i.e. ADMIN only). Cannot save a material (MANAGE_CAMPAIGN denied). There is no starter for EG/SA/AE medical devices or professional diagnostics, only Rx patient-consumer (DTC blocked). Worst: she was able to approve an R3 campaign she is not entitled to under her own template (F1).
Expected: Owner of the claims register and rulebooks; mandatory compliance step for R3/R4 and regulated markets, evidence per claim, Arabic claim checks.

### 14. Leila, Creative / Motion Designer (content-creator)
Tried (screenshots, API probes): Create hub tab list (Creative studio, Photo and video editor, Motion studio, Collateral, Localization).
Worked: Tabs exist and the hub is reachable on mobile.
Blocked/Not tested: Editors not driven. `compliance:view` missing so she cannot see claim flags on her artwork. Motion rendering needs a Chromium-capable worker that the pilot image omits (documented in compose.yml), so motion is effectively not available in the pilot.
Expected: Brand kit (logos, fonts, Arabic typography), versioning, review comments on the asset.

### 15. Chris, Agency / Partner Manager (agency-collaborator, scoped to one brand)
Tried (API + UI): scoped to brand A by admin, campaigns for A and B, drafts, restricted routes.
Worked well: Saw only brand A's campaign; every non-brand-aware route returns 403 "Brand-scoped access requires a brand-aware route"; drafting for brand B returns 404; admin/audit/users/company/dashboard all blocked; session revoked on scope change (`sessionsRevoked:1`).
Blocked: He cannot read brand voice or company context, so an agency cannot see the rules it must write to. He gets the full 8-hub navigation shell even though most hubs are empty or blocked for him.
Expected: A partner portal view: assigned briefs, upload deliverables, see feedback, no hub sprawl.

## 4. Ranked findings

Severity: Blocker (stops a real pilot), Major (pilot will hurt), Minor.

### F1 (Blocker for a regulated pilot): approval of a regulated (R3) campaign has no compliance gate, and an approver without the campaign permission succeeded
Repro (API): (1) CMO creates an objective. (2) Head of Demand Gen creates a campaign with `riskLevel:'R3'` (UI: risk "High (regulated)") and posts `campaigns/transition` IDEA -> ASSESSMENT -> PROPOSED -> APPROVAL_PENDING. All succeed with no strategy, no budget, no brand, no rulebook, no compliance review. (3) `GET approvals/pending` as CMO shows `requiredSteps:[{ruleId:'platform-floor', permission:'campaign:approve', approvals:1}]`. (4) User `compliance` (template `claims-reviewer`, which does NOT hold `campaign:approve`) calls `POST approvals/decide` and gets 201; the campaign becomes APPROVED.
Evidence: `j4.js`, `j5.js` output; audit shows `APPROVAL_DECIDED, CAMPAIGN_APPROVED`. `GET campaigns/:id/phase` also showed `strategyRequired:false`.
Likely cause (unverified): the legacy-floor path (`isLegacyApprovalFloor` in `apps/api/src/c1-approval-steps.ts`) checks the coarse base role (`claims-reviewer` maps to MARKETING_DIRECTOR) instead of the step's fine permission. The org setting `approvals.requireApprovedStrategy` defaults off.
Impact: the fine-grained permission model can be bypassed by a base role; regulated work gets one approver by default.
Recommendation: enforce the step permission on the floor path; default `requireApprovedStrategy` and a compliance step on for R3/R4 and for tenants with a regulated industry pack; fail closed.
(I did not test whether configured approval rules close this; that is unverified.)

### F2 (Major): the people who own marketing governance cannot do it; everything runs through ADMIN
- Company setup save/submit/approve, brand creation, automation rules (even read), rulebooks, claims register, regulator submissions, sweep: all `MANAGE_TENANT` (`apps/api/src/marketing-permissions.ts` lines ~388-412, 590-591). CMO, VP Brand and Compliance get 403.
- Maker != checker on company setup therefore requires two ADMIN accounts. With one admin the setup checklist step "Company profile" can never complete. Repro: `j1.js` (CMO decide 403 "MANAGE_TENANT"; second admin succeeds).
- Settings shows the Company setup form to roles who cannot submit it.
Recommendation: map these routes to their fine permissions (`company:manage`, `compliance:manage`, `rules:manage`) rather than a coarse tenant-admin floor; show read-only state and who can approve; document the two-admin minimum in setup.

### F3 (Major): a Head of Demand Gen cannot start a campaign end to end
Objective creation is hard-coded to legacy roles ADMIN, SUPER_ADMIN, MARKETING_DIRECTOR, CMO (`apps/api/src/marketing-catalog.service.ts` ~line 61) and then policy `MANAGE_OBJECTIVE`; the New campaign form requires an objective. Marketing-manager gets "Tenant role policy denies: MANAGE_OBJECTIVE". The comment in `marketing-permissions.ts` line 7 says managers run objectives. Repro: `j3.js`. Also compliance reviewer cannot save a material, and content-creators cannot run `compliance:check` on their own copy.
Recommendation: align service checks with role templates; replace the policy-code messages ("MANAGE_OBJECTIVE", "MANAGE_TENANT", "READ_AUDIT") with plain text saying who can do it.

### F4 (Major): the same company facts are asked for in two places and they are not connected
The approved company context (countries EG/SA/AE, industry HEALTHCARE) does not drive: the moments feed (Home still lists Hanukkah, Kenya Jamhuri Day, Bangladesh Victory Day; `brief/daily` returns `countries:[]`), nor industry packs (PR gets "Professional engagement requires an active regulated industry pack"). Those come from separate settings (`org.countries`, `org.industryPacks`, env `MARKETING_MOMENT_COUNTRIES`). Calendar data itself is good when filtered (`calendar/observances?countries=EG,SA,AE&industries=HEALTHCARE` returns Ramadan 2027-02-08, Eid al-Fitr 2027-03-09, Isra and Mi'raj, Saudi Founding Day).
Recommendation: derive defaults from the approved context (one owner for the fact), or make the setup checklist set both.

### F5 (Major): bilingual (EN/AR) is half done
Verified: language is a per-user setting `user.locale`; the org "Default language" `org.locale` is ignored by the shell (I set `org.locale=ar`: `/workspace/preferences` still returned `en`, UI stayed LTR). I found no web UI that sets `user.locale` (grep of `apps/web/src` finds none; I may have missed an entry point). With `user.locale=ar` set by API: `dir=rtl`, sidebar, headers, many tabs translated and mirrored, no horizontal overflow (`shots/ar-create.png`, `shots/ar-review.png`). Gaps: Regulated review body, form labels, placeholders and select values remain English (default market "United States", "Prescription medicine"); mixed-direction punctuation lands on the wrong side ("...reviewer." appears with the full stop at the start). Arabic voice scoring ran, but scored the Arabic sample 95/100 "ON_VOICE"; Arabic banned words must be added by hand. The Arabic draft is the brief echoed. Positive: Arabic absolute-claim detection fired (blocker) and the week can start Saturday/Sunday.
Recommendation: UI control for personal language; honour org default; finish translating regulated review and forms; Arabic claim and voice dictionaries; test bidi punctuation.

### F6 (Major): role templates do not match marketing functions
Eight templates only. Community, SEO, Designer and Copywriter all get `content-creator` (29 permissions: no leads, inbox, compliance view, scheduling). Social, Email, PR, Paid all get identical `marketing-manager` (45 permissions: social:schedule + email:manage + ads:manage + leads:view). The Analyst role gets 403 on `performance/observations` (READ_AUDIT), so Performance is empty for analysts. SEO/Web cannot view leads. Custom roles exist (admin) but I did not exercise them.
Recommendation: ship function templates (Social, Community, Email/CRM, Paid, SEO/Web, PR, Creative, Analyst with performance) or a guided custom-role wizard; least privilege between ads/email/social.

### F7 (Major for this customer): no starter rulebook for Medsol's actual markets/products
Starters: US Rx (pro and consumer), EU Rx (consumer, pro), EU MDR devices (pro), EG/SA/AE/UK Rx consumer (DTC-blocked), GLOBAL general. Medsol's EG/SA/AE medical devices and professional diagnostics return `NO_APPROVED_RULEBOOK`. The tool is honest (never claims compliance) but is of no help day one, and the reviewer cannot author the rulebook (F2).
Recommendation: add EG EDA, SA SFDA, AE MOHAP device/professional starters (clearly marked as starters needing validation); let the reviewer own them.

### F8 (Minor): notification noise, jargon, setup trap
Every campaign stage change notifies CMO, VP Brand, compliance and the requester (three notices per campaign per person). A notice read "Your Governed:ProfileBrandVoice was approved". Requester gets "approval.decided", but approvers who are not on the step (compliance) still receive status noise. Without the worker process nothing is delivered (I confirmed notifications appear only after starting the worker); `node main.js workers` also refuses to start unless `MARKETING_BRAIN_WORKER_ENABLED=true`, an easy trap for anyone not using the pilot compose.
Recommendation: roll status changes into a digest; clean notice text; make the API surface "notifications delayed" if the worker heartbeat is absent.

### F9 (Minor): requesters cannot see their own approval queue; stale-looking states
`approvals/pending` is 403 for the Head of Demand Gen who requested the approval. `my-workflow-requests` exists, but the Plan screen's Waiting for approval counter and card state were not verified post-approval.

### F10 (Minor): UI polish and noise
- Review hub shows sub-tabs "Queue" and "Cover" with no explanation; chips such as "03 · Marketing management" and "02 · Brand management" are internal numbering.
- Settings sub-tabs "Profile / Agency clients / Agency access" (BETA): "Profile" is the company profile, not the user profile.
- Social publishing stepper labels overlap at 1440px.
- Knowledge hub fires a 403 request (`GET knowledge/documents`) for Copywriter, Analyst, Agency and Viewer; social user triggers 403 on `engagements`. Console-quiet but wasteful and a sign the UI does not check permission before fetching.
- Campaign create posts `organizationId` in the body. The server rejects a wrong value with 403 "Cross-tenant access denied" (verified), so no leak, but it conflicts with the repo rule that the tenant id comes only from the verified identity.

### F11 (Minor / unverified): session lifetime
`POST /marketing/sessions` rejected a 3.5 hour expiry ("Invalid session expiry"); the e2e fixture uses 9 minutes, so I used 9 minutes. I did not observe whether the web silently renews sessions; a long editing session in the real UI may force re-login (unverified).

### Positive findings (verified)
- Tenant isolation: `x-organization-id` spoof and body `organizationId` spoof both 403.
- Maker != checker enforced for company context, brand voice, automation rules and campaign approvals (self-approve rejected, with a clear message).
- Agency brand scoping is strict (see persona 15).
- External effects off and labelled everywhere I looked (`externalEffectsAuthorized:false`, Simulation badges, ad connector gate reasons); rules cannot take external actions (`only NOTIFY is available`).
- Reports and revenue brief are candid about missing data and currency handling.
- Mobile 390px and dark mode render without horizontal scroll.

## 5. Go / no-go for a real pilot

**No-go for a real regulated pilot as the build stands.** Reasons: F1 (approval authority bypass and no compliance gate on R3), F2/F3/F6 (roles that must run the process cannot, so customers will fall back to sharing ADMIN accounts, which defeats maker != checker), F7 (no applicable rulebooks for the design customer's markets).

**Conditional go** for a tightly supervised internal pilot in synthetic mode (no connectors, human approvers named, two admins) once fixes 1 to 6 below land. Strengths worth keeping: governance posture, honest labelling, tenant and brand isolation, clear next-step guidance on campaign cards.

## 6. Top 10 fixes

1. Enforce the approval step's fine permission on the legacy-floor path and require a compliance reviewer step by default for R3/R4 and regulated industry packs (F1).
2. Re-map MANAGE_TENANT-gated governance routes (company setup, rulebooks, claims, regulator submissions, brand creation, automation rules) to their fine permissions so CMO, VP Brand and Compliance can do their own jobs (F2).
3. Let marketing managers create objectives (align service role check with templates) and replace policy-code error text with plain language (F3).
4. Connect approved company context to countries, industry packs and the moments feed (one owner for the fact) (F4).
5. Ship function role templates (Social, Community, Email/CRM, Paid, SEO/Web, PR, Creative, Analyst with performance) with least-privilege splits between social, email and ads (F6).
6. Add EG/SA/AE device and professional-diagnostics starter rulebooks and give the reviewer authority to maintain them (F7).
7. Finish Arabic: user language control in the UI, honour the org default, translate regulated review and forms, Arabic voice/claim dictionaries, fix bidi punctuation (F5).
8. Let requesters see their own approval status; send a digest instead of per-stage notices; clean jargon ("Governed:ProfileBrandVoice") and show a warning when the worker is not running (F8, F9).
9. Give partners (agency) a focused view of assigned briefs and the voice/rules they must follow, instead of the full 8-hub shell (persona 15).
10. UI polish pass: stepper overlap, internal chips, ambiguous "Profile" label, permission-check before fetching (Knowledge, Engagements) (F10); document and, if needed, relax or silently renew the 10-minute session window (F11).
