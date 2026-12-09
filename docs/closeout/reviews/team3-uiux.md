# Team 3 UI/UX audit: Medsol AI Marketing OS (main @ c952e8c6, 9 Dec 2026)

Panel: Head of Design, Senior Product Designer, UX Researcher, Information Architect, Interaction Designer, Accessibility Specialist, Arabic/RTL Designer, UX Writer, Mobile Specialist, Design-Systems Engineer, Usability Tester (non-technical marketer / regulated reviewer / admin).

Screenshots referenced as `/home/user/medsol-ai-marketing-os/.claude/worktrees/agent-ae09f5291833a02e1/docs/reviews/team3-shots/NN-name.png` (29 curated files). The full capture matrix (512 PNGs at deviceScaleFactor 2: 8 role templates x 8 hubs x EN/AR x 1440/390 px x empty/populated) is in the local scratch folder `/tmp/claude-0/-home-user-medsol-ai-marketing-os/247178f1-3e18-5120-8346-aab112a2ab35/scratchpad/ux3/shots/` as `<state>-<lang>-<width>-<persona>-<hub>.png`, with per-page probe data in `scan-*.json` beside it. Nothing was pushed.

## 1. Bottom line

The rebuild fixed navigation chrome, not the product experience. Eight hubs and an admin setup checklist are real, useful improvements. But three of the owner's six complaints are not fixed from a user's seat: role pages are the same page with a different heading, the campaign journey is still a 9,000 px developer lab, and automation rules have no user interface at all. "Too many pages" is only half solved because the same 38 to 56 screens now sit behind tab strips. Arabic is substantially incomplete outside Plan and Review, and dark mode makes primary buttons unreadable.

## 2. Method and what was verified

- Stack: Postgres database `ux_team3` (owner role plus restricted `ux_runtime`, NOBYPASSRLS), compiled Nest API on :3810, production Next build on :3800 behind a local HTTPS proxy on :3843, a local JWKS issuer on :3815/:3816 (my own, Entra-style claims; no external calls). Nine seeded users: org-admin x2 (maker/checker), marketing-director, marketing-manager, content-creator, claims-reviewer, analyst, agency-collaborator, viewer.
- Captured: every hub for every role template, EN and AR/RTL, 1440 and 390 px, empty tenant and lightly populated tenant (1 approved objective, 1 campaign, 1 company-profile approval pending, 1 content draft). Populated state is thin; a tenant with dozens of campaigns, queue items and brands was not built (not verified).
- Journeys were driven with Playwright by real clicks on the real UI (clicks counted by the script). Keyboard pass: 30 tab stops on Home and Plan, Ctrl+K, tablist arrows. Permission probe: 10 mutating/reading endpoints x 7 roles through the BFF.
- axe-core is not present in node_modules or on the machine and could not be fetched, so the accessibility check is a custom in-page script (names, labels, alt, duplicate ids, heading order, 24 px targets, computed contrast on text nodes). It under-reports versus axe (no ARIA-validity, no focus-order semantics, no overlay/stacking contrast, no image-of-text). **No screen reader was run. Arabic copy quality was not judged by a native reviewer; only presence/absence of translation was measured.**
- Environment note, not a product finding: the API process was killed three times by something else on the shared box; scans were re-run.

## 3. Verdict on the owner's six complaints

| # | Complaint | Verdict | Evidence |
|---|---|---|---|
| 1 | Too many pages | **Partly fixed (cosmetic).** Top navigation is 8 items instead of 56. But the sections still exist: admin sees 56 section tabs, director 50, manager 44, reviewer 43, analyst 40, creator/agency/viewer 38. Publish has 10 pills, Plan 9, Create 9. Many sections add a third level (Settings > Company setup > Profile / Agency clients / Agency access; Create > Content > Drafts / Copy variants). | F12, F13, shots 20, 05 |
| 2 | Disorganised | **Partly fixed.** Hub grouping is sensible, but placements break the model: objective creation lives under Insights, not Plan; approval decisions are made in a different hub from the approvals queue; the Settings hub contains a tab called "Settings"; "Rules and schedules", "Approval rules", "Configuration & kits" and "Tabs & navigation" overlap. The older numbered journey chip ("03 - Marketing management") still shows on every section, which is a second, conflicting taxonomy. | F04, F10, F13, F14, shots 10, 14 |
| 3 | No role pages | **Not fixed.** The role desk is the same Home for everyone: different title, subtitle and four shortcut buttons, identical priorities, holidays and revenue card. Blueprint XVI.2 items (director approvals waiting and blocked campaigns, manager campaigns in flight, creator assigned work and returned drafts, reviewer queue with deadlines) are absent. Agency collaborator, creator and viewer get the same 38 sections. | F02, F12, shots 03, 04, 24, 25 |
| 4 | Setup scattered | **Partly fixed.** The Home checklist is a good device and correctly routes to existing owners. But it has 5 steps (blueprint says 6), covers company, brand, people, approval routing and first campaign only; Company setup itself is a 5,400 px form flagged BETA; brands, integrations, languages and seats stay in other tabs; and the first campaign step hits the hidden objective prerequisite. | F04, F08, F18, shots 01, 06 |
| 5 | No guided journey | **Fixed only for admin onboarding; not for campaigns.** The per-campaign progress bar (brief to report) is not shipped (the registry says so for WF98). "Campaign journey" opens the legacy "Integrated Campaign Journey - Full Offline Lab". The "Next . ..." chip is a static ordering by section, not state-aware. | F03, F13, shot 08 |
| 6 | No automated rules | **Not delivered to users.** API and database exist (WF99), but Settings > Rules and schedules is five link cards to other screens. A user cannot define a when/if/then rule. Registry marks WF99 PARTIAL and lists the Settings screen as remaining; the nav entry named "Rules and schedules" over-promises. | F01, shot 07 |
| (felt "empty") | Empty | **Partly improved.** Plan, Review and Create have explanatory empty states with a CTA; Home mixes useful and noise (see F09, F23). No sample or demo data to make a trial tenant feel alive. | F23 |

## 4. Journey scorecard (real UI, desktop 1440)

Clicks exclude typing; "typed" counts text fields filled. Two-person flows are shown per person.

| Journey | Clicks | Typed | Result | Confusion points |
|---|---|---|---|---|
| Onboard: company profile to approved | Admin 4 (Continue, industry select, Save draft, Submit); second admin 3 (Home priority link, "Decide in Company setup", Approve) = **7** | 4 fields min (name, what you do, countries, industry) | Completed. Checklist then still shows 4 of 5 steps open. | Regulated-industry warning with no way to fix it on screen (regime is a different field far down a 5,400 px form); checker's own checklist says "waiting for a second person" (F10); jargon "Governed: ProfileMarketingContext . R2" |
| Create a campaign (objective already approved) | 4 (Plan, New campaign, objective select, Create) | 1 | Completed | Fine once prerequisites exist |
| Create a campaign (fresh tenant, realistic) | about 12 across 2 people: Plan, New campaign, discover empty objective list, "Open quarterly planning" (lands in Insights), New quarterly objective, owner select, Save, Submit objective; second person Insights > Goals, type a reason, Approve; then the 4 above | 6 | Completed only after finding a hidden prerequisite | Empty "Choose an objective" dropdown gives no explanation; objective approval needs a typed reason before buttons enable (F04, F20) |
| Draft, submit and approve content | Creator: 2 clicks to a template draft (Home desk button, Draft) then dead end. Creative studio approval needs a Brand, connected destination ID, audience snapshot ID and Brand Master version typed by hand | n/a | **Not completable by a non-technical user** in a fresh tenant ("No authorized brands available") | Content studio has no Submit; sends the user to a different studio behind a collapsed "Creative Asset and Approval Studio . R1C" (F05) |
| Find a report | Analyst 1 (Home desk "Reports") + choose report; admin 2 (Insights, Reports tab) | 0 | Completed; best journey in the product | "Reports" reachable three ways (Home button, Insights tab, Templates) |
| Set an automation rule | Admin 2 (Settings, Rules and schedules) then no rule builder | n/a | **Impossible in the UI** (API only) | F01 |
| Approve as reviewer (company profile) | 3 | 0 | Completed | Queue says "Decide in Company setup" then bounces to another hub (F10) |

Phone adds one click per hub change (Menu) and one more to see sections.

## 5. Hiding versus server permissions

Server authority holds. Probe through the BFF (viewer, analyst, creator, agency, manager, reviewer, director): POST campaigns, POST objectives, GET admin/users, POST admin/rules, POST company/context, GET/POST automation/rules, POST workspace/layout all returned 403 (400 where the role is permitted but the probe body was invalid; director could create an objective, as designed). No case where the UI offered an action the server then refused was found in the journeys run.

The reverse problem is the real one: the UI over-shows. Viewer, analyst and agency collaborator see all 9 Create studios and 7 Publish sections they cannot act on, and permission identifiers leak into copy (F11). Creators/agency/viewers/analysts get a Settings hub with a single section. A Knowledge-documents request fires and returns 403 for five roles (console error on every Knowledge load) instead of being skipped client-side. Not verified: whether pinning of sections (XVI.2) exists; no pin control was seen.

## 6. Findings

Severity: Critical = breaks a core job or an owner requirement; Major = significant friction or exclusion; Minor = polish.

### Critical

**F01 Automation rules have no UI (Critical).** Settings > Rules and schedules, `/app/settings?section=automation`, shot 07. The page is five cards linking to other screens ("Open the control you need to review or change"). The tab name promises WF99. Hurts: the owner's sixth complaint is unresolved; users search for a rule builder, find link cards, and conclude the product cannot automate. Redesign: ship a rule list (name, when, if, then, status, last fired) plus a three-step builder (When: pick an existing event; If: up to three conditions; Then: internal action), a dry-run panel ("would have fired 7 times in the last 7 days"), and a maker/checker submit step. Until then rename the tab "Related controls" and hide it from the tab strip, and put the five links on the Settings landing instead.

**F02 Role desks are a re-skinned identical page (Critical).** Home for each role, shots 03, 04, 24, 25. Only the title, one sentence and four buttons differ. A claims reviewer sees holidays, a Revenue card and "Company setup not approved yet" but no review queue or deadlines; a creator sees no assigned work or returned drafts; a director sees no approvals-waiting or blocked-campaigns widgets. Redesign: define one primary widget per role (reviewer: queue sorted by deadline with SLA chips; creator: "My work" and "Returned for changes"; director: "Waiting for you" plus "Blocked campaigns"; manager: campaigns in flight by stage; analyst: scheduled reports and KPI alerts; viewer: read-only overview), reorder the page so that widget is first, and remove widgets the role cannot act on. Make agency collaborator its own desk (granted brands only).

**F03 No campaign journey; the "Campaign journey" tab is the offline lab (Critical).** Plan > Campaign journey, `/app/plan?section=journey`, shot 08. About 9,000 px, ten numbered sections, copy such as "Run governed 13-agent offline brain", "Register a tenant brand", "Offline scientific campaign objective". Hurts: a marketer opening the one place named "journey" meets an engineer's test harness. Redesign: replace with the XVI.3 stepper (brief, strategy, content, review, schedule, report) at the top of each campaign card and campaign page, one line per stage showing owner and blocker, each stage linking to its hub section; move the lab behind an operator-only "Lab" link.

**F04 Hidden prerequisite: no campaign without an approved objective, and objectives live in Insights (Critical).** Plan > New campaign, `/app/plan`; objectives at `/app/insights?section=goals` (shot 10). The objective dropdown is simply empty on a fresh tenant. The checklist's "First campaign" step leads straight into this. Creating an objective needs a director/admin, a second approver, and a typed reason. Redesign: in the New campaign dialog, when no approved objective exists, show "You need an approved objective first" with a one-click "Create objective" inline for permitted roles or "Ask <director name>" for others; move Quarterly planning into Plan; add an "Objectives" step to the setup checklist.

**F05 Content cannot be submitted or approved by a normal user (Critical).** Create > Content studio (shot 13) has Save, Copy, Archive and the footnote "move the approved text into the Creative studio for exact-version approval". Create > Creative studio (shot 09) shows a collapsed "Creative Asset and Approval Studio . R1C" whose form needs Brand (none available), "Connected destination ID", "Audience snapshot ID" and "Approved Brand Master version" as free text. Redesign: a single "Submit for review" button on the draft that carries campaign, brand and version automatically; selects with names instead of ID fields; a visible campaign link on every draft (currently a draft belongs to nothing); remove internal codes (R1C, R1) from titles.

**F06 Dark mode: primary buttons are unreadable (Critical for accessibility).** Plan in dark scheme, shot 12. "New campaign", "Move to Assessment", "Move to Archived" render dark text on a dark fill with only a faint outline. Redesign: define `--btn-primary-fg/bg` tokens per theme and add a contrast test (4.5:1) over every button variant in both themes. Verified on Plan only; the cause looks like a shared button class, so treat all primary buttons as affected until checked.

### Major

**F07 Arabic is incomplete (Major).** Shell, Plan and Review are translated; Settings, Publish, Create, Knowledge and Insights are largely English. Counts of English words inside the content area for admin in AR: Settings 366, Publish 177, Create 52, Knowledge 47, Insights 36, Home 69. Shots 16 (Settings General form: "Organization display name", "HEALTHCARE", "LIFE_SCIENCES", "LAST_TOUCH", "MONDAY" as raw values), 17 and 27 (Publish), 15 (Home: "Company setup not approved yet", holiday names, attribution sentence in English). Also: tab "Agency access" untranslated; server-generated brief text is English; trailing punctuation lands at the wrong end of English clauses inside RTL lines (".administrator approves it"); numbered steps collide ("4.5" glyph overlap, shot 17); the shortcut hint renders as "K⌘". Redesign: no string ships without Arabic (CI check on `tr()` coverage and on enum label maps), translate the brief server-side or send keys, render enums through label maps, wrap mixed-direction runs with `dir="auto"`/`<bdi>`, test numbered lists in RTL.

**F08 Company setup is one 5,400 px form flagged BETA (Major).** Settings > Company setup, shot 06. 20+ fields, two tiny multi-select listboxes, three "Add" buttons, optional sections interleaved with required ones, an import section below, and a nested tab strip (Profile / Agency clients / Agency access) unrelated to the page. The regulated-industry warning appears with no pointer to the Regulatory regimes field. Redesign: a 4-step wizard (Company, Markets and languages, Products and audiences, Regulation) with a sticky progress header, required marks, combobox chips instead of multi-selects, a single "Send for approval" that explains the second-person step, and the warning rendered inline on the field it concerns. Move agency tabs to Settings > Agency.

**F09 Home mixes in items the user cannot act on, and counts holidays as "needs attention" (Major).** Shots 03, 04, 18. Viewers and reviewers get "Company setup not approved yet - ... until an administrator completes and a second administrator approves it"; "Needs attention: 8" is mostly holidays; "Hanukkah", "Bangladesh Victory Day" appear for a company that set EG/SA; a Revenue card with four stacked notices ("Booked calls are not tracked yet...") shows on an empty tenant for every role. Redesign: "Needs attention" counts only actionable work for that user; holidays go to a single Upcoming card filtered by company markets; collapse the Revenue notices into one "Set up tracking" CTA, shown only to roles that can set it up.

**F10 The checker is not guided to check (Major).** Shot 02: after the first admin submits, the second admin's checklist reads "Company profile ... Waiting for a second person to review", the Today's priorities card reads "Governed: ProfileMarketingContext . R2" (engineer label) and also "Company setup not approved yet". Shot 14: the Approvals queue row only says "Decide in Company setup", which leaves the Review hub for Settings. Redesign: for the person who can approve, the checklist row becomes "Review Company profile v1 (submitted by Omar)" with an Approve/Reject drawer inline; use human names for object types; decide in place in the Review queue for every object type.

**F11 Permission identifiers and "above" instructions leak to read-only users (Major).** Shot 05: viewer on Content studio sees "Drafting needs the agents:run permission" and "Describe what you need above and select Draft" with no form above. Shell code also renders "Requires <code>permission</code>" on forbidden sections (`workspace-shell.tsx`). Redesign: say "Your role (Viewer) can read drafts. Ask a marketing manager to create one", name the role that can, hide instructions for missing controls, and never print internal permission ids.

**F12 Hubs are not trimmed to the role (Major).** Section totals per role above; Create shows 9 studios to viewers and analysts; Settings hub of one for four roles; Review hub for creator/analyst/viewer contains only "UGC and content rights". Redesign: per-role default hub order and trimmed visible hubs (XVI.2), hide hubs with only read-only low-value content, and offer "Show all areas" as an explicit toggle.

**F13 Three navigation levels, wrapped pill strips, and a competing journey chip (Major).** Shots 11, 14, 19, 20, 26. Hub > section pill strip (up to 10 wrapping to two rows) > sub-tabs (Drafts/Copy variants; Queue/Cover) > plus a "03 . Marketing management / Strategy, budget & campaigns" journey chip and a static "Next . Check readiness" link that does not reflect state. Redesign: max 6 sections per hub (group the rest under "More" or into cards on the hub landing); each hub opens on a landing with 3-5 task cards rather than straight into the first studio; delete the numbered journey chip or make it the campaign stepper (F03); make "Next" state-aware or remove it.

**F14 Terminology is inconsistent (Major).** Same concept, different words: "Settings" tab inside Settings; "Rules and schedules" vs "Approval rules" vs "Approval routing" vs "Workflow automation"; "Company setup" vs "Company profile" (checklist) vs "Profile" (sub-tab); "Campaigns & objectives" tab that does not hold objectives; "Approvals" vs "Regulated review" vs "Compliance"; "Co-pilot" vs "Marketing co-pilot" vs "AI agents" vs "AI workforce"; "Inbox" vs "Inbox & notifications"; "Maker/checker" vs "second person" vs "independent reviewer". Internal codes in titles (R1C, R1, "13-agent"). Redesign: one glossary (approval = the decision; rule = automation; routing = who approves), applied through `tr()` keys, and a lint that bans release codes in user strings.

**F15 Phone layout wastes the first screen and stacks two collapses (Major).** Shots 18-20. Header wraps to three rows (Menu, Jump, Co-pilot, Inbox, theme, EN, avatar, Sign out) so content starts about 480 px down on an 844 px screen; opening Menu and then "Plan sections" pushes the page 1,700 px; the campaign kanban clips the right-hand column ("COMPLETED & LEAR..."); Home is 6,800 px; no horizontal page scroll was detected (good) but five elements per hub overflow the viewport (kanban). Redesign: bottom tab bar with 4 hubs plus More, a single top bar (logo, search, overflow menu holding theme/language/sign out), sections as a horizontally scrollable segmented control, kanban as a stage selector with one column visible.

**F16 Accessibility defects (Major).** Measured with the custom script (see method): muted text 3.17:1 to 4.24:1 (labels under 4.5:1: checklist descriptions 4.24, Settings "Profile" 3.17, industry options 3.95); 12 to 29 interactive targets under 24x24 px per page set; one heading-level skip per page (two on populated pages); the visible "Jump" button has accessible name "Find a workspace" (WCAG 2.5.3 Label in Name); theme button aria-label "Toggle theme" is English in Arabic; the focusable `tabpanel` wrapper adds a tab stop; ArrowRight on the section tabs navigates immediately (route change per key press) instead of moving focus, which is disruptive for screen-reader and switch users; the "EN/AR" chip is a link to Settings, not a language switch, with no visible hint; disabled approve buttons have no explanation (F20). Positive: 3 px solid focus ring on all 30 tested stops, skip link first, no unnamed buttons/links and no unlabeled inputs found, exactly one h1 per page, `lang`/`dir` set correctly, Ctrl+K dialog has a focus trap. Not verified: screen-reader output, focus return after route changes, reflow at 320 px/400 % zoom, reduced-motion.

### Minor

**F17 Destructive action styled as primary (Minor).** Shot 11: "Move to Archived" is the same filled green as "Move to Assessment", stacked directly under it. Whether a confirmation follows was not tested. Redesign: secondary/danger styling, separated, with undo toast or confirm.

**F18 Setup checklist details (Minor).** Shot 01: "Continue: Company profile" renders as an unpadded highlighted link, not a button; step number plus status glyph ("o", check, "...") duplicate each other and the glyph is the only status cue (aria-hidden; the text is not announced as done/open); "1/5" even though step 3 is marked done by the pre-seeded users; links go to legacy `/app/<tab>` URLs that redirect; five steps not six; the checklist stays above the role desk indefinitely. Redesign: proper button, a visually hidden status word per row, deep links to section URLs, collapse to a one-line banner once an admin dismisses it.

**F19 Loading, busy, signed-out and forbidden states are English-only and thin (Minor).** `workspace-shell.tsx`: "Workspace busy / Too many requests at once / Try again", "Sign in / Sign in with SSO", "Session could not be verified", "Workspace service unavailable", "Disabled by administrator" (EN-only branch), "Not found". Loading is a bare "Loading..." line; Home briefs use text rather than skeletons. Redesign: translate, add skeletons, and add "what to do next" lines (contact your administrator).

**F20 Objective approval UX (Minor).** `QuarterlyPlanning.tsx`: Approve/Reject stay disabled until a "Decision reason" of 3+ characters is typed, with no helper text; several strings bypass `tr()` ("Save objective draft", "Approved plan", "Choose an owner", "Reviewed results"). Redesign: show "Add a reason (3+ characters) to enable" and wrap all strings.

**F21 Approval without confirmation or comment (Minor).** Company profile "Approve version 1" is one click with no summary of what is being approved. A regulated customer would expect a diff and an optional comment.

**F22 Raw enums in controls (Minor).** Channel select shows LINKEDIN, INSTAGRAM, WHATSAPP; Settings shows HEALTHCARE, LIFE_SCIENCES, LAST_TOUCH, MONDAY, "disabled" in AR. Use label maps (same fix as F07).

**F23 Empty-state quality (Minor).** Good on Plan ("No campaigns yet" with CTA). Weak: Review empty ("You're all caught up ... Go to campaigns") offers a CTA unrelated to review; unexplained "Cover" sub-tab; Content "No drafts yet. Describe what you need above" (F11); Publish "No saved approval requests", "No active brands are available" with no way to add one; Home Revenue notices. No sample data or guided demo for trial tenants, which is a large part of why a new tenant "feels empty".

**F24 Inbox badge grows without obvious cause (Minor).** Inbox count was 3 on a fresh tenant and reached 5 after only my own submissions; the source of the first three was not traced (not verified). A badge that does not map to a visible item erodes trust.

**F25 Calendar relevance (Minor).** Upcoming moments show Hanukkah, Bangladesh Victory Day, Kenya Jamhuri Day after the company declared EG and SA; Settings says markets drive calendar relevance. Either the profile is not wired to the calendar or it is not visible that it is not.

## 7. What works (keep)

- Eight-hub shell with permission-filtered hubs, deep links `?section=`, legacy `/app/<tab>` redirects, Ctrl+K jump with focus trap.
- First-run checklist computed from real records and honest ("You cannot see this area" for unreadable steps).
- Maker/checker is visible and enforced end to end; server returns 403 consistently.
- Focus rings, skip link, labelled inputs, single h1, correct `lang`/`dir`.
- Honest labelling: BETA / SIMULATION / "External effects off" / "AI not connected - drafts use templates" badges.
- Plan hub empty state, Reports page and the Approvals filter bar are clear and compact.

## 8. Top 10 fixes (in order)

1. Build the Settings > Automation rule builder (F01) or stop advertising it.
2. Build real role desks: one role-specific primary widget, strip non-actionable widgets (F02, F09, F12).
3. Ship the campaign stepper and retire the offline lab from the marketer's path (F03).
4. Fix the objective-then-campaign dead end; move Quarterly planning into Plan; inline create (F04).
5. Add "Submit for review" to drafts with campaign, brand and version carried automatically; remove ID text fields (F05).
6. Repair dark-mode button tokens and add a contrast test for both themes (F06).
7. Finish Arabic: enum label maps, server brief strings, bidi runs, CI coverage gate (F07, F22).
8. Turn Company setup into a stepper; make the second approver's path one screen and human-named (F08, F10).
9. Cap hubs at six sections with hub landing pages; delete the competing numbered journey chip and the static "Next" (F13, F14).
10. Phone shell rebuild (bottom tabs, one top bar, stage selector for kanban) plus accessibility fixes: contrast of muted text, 24 px targets, Label-in-Name, manual-activation tabs (F15, F16).

## 9. Not verified / limits

- No axe run (not available), no screen reader, no native-Arabic copy review, no 320 px or zoom testing, no real brand-registered or content-to-approval run (blocked by F05), no automation rule created (no UI; API behaviour not exercised), no data-heavy populated state, no loading/error states provoked beyond observed 403s, Firefox/WebKit not tested, pinning of sections (XVI.2) not found and not confirmed absent in code.
- Contrast numbers are computed from text-node colours against the nearest opaque ancestor background and can mis-score gradients; treat as indicative.
- Role-desk and journey findings were checked against the registry: WF98 and WF99 are both PARTIAL and the blocker text already lists the campaign journey bar, role empty states and the rules Settings screen as remaining, so these are known gaps, but the owner-facing tabs ("Campaign journey", "Rules and schedules") currently suggest they are done.
