# WF54 / E37 — independent assigned human work

This is a stacked continuation of #212 exact head 30886355ba55a944ce7f6ea8e64fbf7401ac1b5e. It builds on the existing signed DAG, task/dependency engine, Approval, and tenant identity/role owner. No new task table, separate assignment service, permission registry, scheduler, route or external side effect.

- Work control accepts up to eight unique explicit reviewer assignments to HUMAN_TASK/APPROVAL nodes in the exact signed graph. Assignments are optional and immutable for this run. They bind launch replay to the same normalized request and requester.
- Current tenant administrator authority and target independent, active, OIDC-bound approval permission are checked at launch. Recheck the assigned reviewer when the human gate opens. If eligibility has been lost, block the workflow and persist audit evidence rather than silently substitute another user.
- Persist a SHA-256 assignment pin (tenant, workflow, gate step, node, signed release, requester, reviewer) on the canonical Approval scope and waiting ledger output. Require exact dual-pin equality and the assigned eligible independent reviewer for approval or rejection. Assignment is restrictive and never elevates roles.
- On approval receipt recovery, recheck assignment, original requester and current reviewer eligibility. Quarantine changed assignment evidence; propagate transient database errors instead of confusing them with permission denial. Preserve both output and assignment pins in the completed or blocked step.
- Existing studio accepts exact step ID and tenant user ID; existing timeline displays assigned reviewer and checks inbox/ledger pin agreement. No assignment is inferred from free-text names or roles. Existing work control readback projects assignment.
- Tests cover invalid target, missing/disabled/self reviewer, unauthorized alternative reviewer, tampered assignment, independent review and completed workflow, plus unit and UI pin parsing. Tests are committed; exact-head GitHub CI is required before acceptance.

## Scope and integration

File overlap is intentional with the declared #212/#209 ancestors. The shared approval service has other pending branch changes; #208 and #207 approval-service contents are equal at the audited heads, and #200 specialist-disclosure additions occur in distinct logic. Do not claim independent branch merge safety until the common blueprint candidate is reconciled and integrated CI passes.

Still required for full WF54: live task claims, reassignment with versioned handover and reason, workload/capacity, service catalog, recurring reviewed triggers, SLA policy integration and notifications, role-scoped work inbox and user acceptance. A disabled reviewer on an already-waiting task cannot decide; operator handover is not yet implemented. No registry completion claim.
