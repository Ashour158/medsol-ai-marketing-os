# Review round 12: consolidated findings

Source: four independent local reviews (marketing, engineering, UI/UX, security), against `main` after PR #257 to #260. Full reports sit beside this file. All testing was local; the live server was not reachable from the review sandbox. Nothing here claims a registry item is accepted.

## Fixed in PR #261 (Claude, API and scripts)
Approval floor permission (marketing F1), automation-rule audience (security F-01), outbox dead-letter (eng F2), approval replay (eng F3), sweeper overlap (eng F4), restore-verify and backup (eng F5, F6), lead erasure and rate-limit key (eng F1, F7), Workflow Studio double start (eng F8), body-parser errors (security F-07).

## Open: Claude lane (API, database, scripts)
| # | Finding | Source | Note |
|---|---|---|---|
| C1 | `Organization` has no RLS; the runtime role can list and update every tenant row | security F-02 | Needs a SECURITY DEFINER lookup or a dedicated sweep role first, because cross-tenant workers read this table |
| C2 | Document extraction has no size or time limits; 714 KB DOCX expanded to 700 MB | security F-03 | Bound decompressed size and pages; add container `mem_limit` |
| C3 | Request logs lack route, user and IP; denied access is not audited | security F-04 | |
| C4 | Audit log is append-only but not tamper-evident | security F-05 | Per-tenant hash chain |
| C5 | No rate limit on anonymous routes | security F-06 | Caddy limits |
| C6 | Backups unencrypted and next to the key | security F-10 | |
| C7 | Container hardening, `unsafe-inline` CSP, mutable CI action tags, bidi characters in names, NULL-requester approvals | security F-09, F-11 to F-15 | |
| C8 | 13 tenant tables lack `(organizationId,id)` unique; RLS census floor is 50, real count 174 | eng F14 | |
| C9 | Outbox claim is O(tenants) per claim; lease expiry uses app clocks; auth guard defaults to bootstrap when unset | eng suspected | Verify before fixing |
| C10 | Role templates do not match marketing functions (community, SEO, designer, copywriter share one; analyst gets 403 on performance data; copywriter cannot run a compliance check on own copy) | marketing F6 | Needs approval: Part XVII amendment (permission catalog change) |
| C11 | Governance routes (company setup, rulebooks, claims register, regulator submissions, brand creation, automation rules) are MANAGE_TENANT, i.e. ADMIN only | marketing F2 | Needs approval: map to fine permissions with maker != checker preserved |
| C12 | A manager cannot create the objective a campaign needs; error text is a raw policy code | marketing F3, UI/UX F04 | |
| C13 | Approved company context (EG/SA/AE, healthcare) does not drive moments feed or industry packs | marketing F4 | |
| C14 | No starter rulebooks for EG/SA/AE medical devices or professional diagnostics | marketing F7 | Content needs a regulatory owner to confirm |
| C15 | Org default language is ignored; nothing sets user locale | marketing F5 | |

## Open: Codex lane (UI), see `docs/closeout/codex/CODEX_ROUND12_PROMPT.md`
Rule builder UI on the WF99 routes; real role desks; campaign stepper and retiring the lab from the marketer's path; inline objective creation; Submit for review on drafts; dark-mode button contrast; Arabic and RTL sweep; Company setup stepper; hub caps; phone shell; accessibility items; permission-aware empty states.

## Not verified by the reviews
Interactive OIDC login, native Arabic copy review, screen readers, 320 px and zoom, dependency audit (registry), live server behaviour.
