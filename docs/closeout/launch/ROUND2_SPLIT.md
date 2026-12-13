# Launch week, round 2: closing the remaining findings (14 Dec onward)

Round 1 landed the connected loop (B1 to B4, the launch spine, the seed tenant) and A1 to A4 (audit, extraction limits, request telemetry, Organization RLS). What is left is the open list in `docs/closeout/reviews/CONSOLIDATED_FINDINGS.md`. It splits cleanly by file ownership.

## Lane A (Claude): the big tranche, backend, data and security
Eight findings, in this order. One PR each, draft first, `verify` green before merge.

| Order | Finding | What lands |
|---|---|---|
| A5 | C6 (done in #335), C7, C5 | Container hardening, CSP nonce support on the API/infra side, rate limits on anonymous routes at Caddy, NULL-requester approvals. Pinning CI action SHAs needs someone with access to those repositories. |
| A6 | C12, C15 | API: a manager can create the objective a campaign needs, with plain-language errors instead of policy codes; the org default language reaches the user locale. Lands first so Codex can build the screens on it. |
| A7 | C10, C11 | Permission catalogue: role templates that match marketing functions (community, SEO, designer, copywriter, analyst); governance routes mapped to fine permissions with maker != checker kept. Needs the Part XVII amendment, written first and shown to the owner before it merges. |
| A8 | C8 | The 13 tenant tables without the composite `(organizationId,id)` unique, a migration, and the RLS census floor raised to the real count. |
| A9 | C4 | A per-tenant hash chain on the audit log, with a verifier. |
| A10 | C9, C13 | Verify the three suspected engineering issues (fix only what reproduces); approved company context (EG/SA/AE, healthcare) drives the moments feed and industry packs. |
| A11 | Acceptance | Acceptance pack for the eight pilot-critical items, registry state changes reported by the other lanes, `go-no-go` re-run. |

Not in anyone's lane: C14 (starter rulebooks for EG/SA/AE devices) needs a regulatory owner to confirm the content, so it stays open until the owner names one. Staging deploy, the K5 run and the restore drill need the Hetzner host allowed through the sandbox proxy.

## Lane B (Codex): UI and web security
Prompt: `docs/closeout/codex/CODEX_LAUNCH_ROUND2_PROMPT.md`. Items that need no new API start today; the two that depend on A6 start after it merges.

| Order | Item |
|---|---|
| B5 | CSP without `unsafe-inline` for scripts: a per-request nonce in Next middleware, tested in a real browser. Stylesheet inline stays until measured. |
| B6 | Accessibility and layout: 320 px width and 200% zoom, focus order, labelled controls, screen-reader names on the loop screens. |
| B7 | Permission-aware empty states: a role that cannot act sees what it can do instead, never a bare 403. |
| B8 | After A6: inline objective creation inside the campaign stepper, and the language preference control. |
| B9 | After A7: the role and permission admin screens show the new templates in plain words. |

## Lane C (Instinct)
Unchanged: browser journeys per persona in English and Arabic, help content, bug-bash. Each finding from the independent reviewer is triaged into A or B within a day.

## Shared rules
Route inventory, Arabic lane files and registry edits follow `ONE_WEEK_LAUNCH_PLAN.md`. Only lane A edits `blueprint-v2.ts`.
