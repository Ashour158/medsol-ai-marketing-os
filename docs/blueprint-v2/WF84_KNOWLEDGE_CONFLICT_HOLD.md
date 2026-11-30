# WF84 – reviewed knowledge conflict hold

## Reuse and authority

Based on v2.5 candidate #208 at 39b6b8f87dadb2e975208e1d984f68490c3ba0fa. The canonical MarketingLearningService, reviewed KnowledgeRelation, existing document and memory ACL, and signed DAG evidence fence remain authoritative. No new tables, routes, agent IDs, graph owner, model calls, knowledge store or release-gate changes. #209's ApprovalService and MarketingWorkflowService files are not edited.

## Implemented behavior

- An independently reviewed, current REPORTS_CONFLICT edge with both endpoints eligible for the same agent places a hold on context retrieval if either endpoint would be used by retrieved source or scoped memory. It is bidirectional, including when the other endpoint is not in the top-ranked result list. Proposed, revoked, expired and inaccessible counterpart relationships do not disclose an edge to that agent.
- Agent execution and operator context preview use the same canonical retrieval gate. A conflict throws a bounded human-resolution error rather than passing disputed excerpts or silently selecting the newest source. Existing brain failure handling remains the owner of intervention state.
- Previously pinned DAG citations are rechecked at the existing evidence fence; a newly reviewed conflict prevents later checkpoint/approval/tick authorization. Existing specialist context re-read automatically uses the same retrieval gate.
- Reviewed conflict creation uses existing independent review and current permission; withdrawing a reviewed conflict cannot be done by its creator, requires current authority, and uses existing audited revocation. Withdrawal is not a scientific truth determination; the original edge and audit remain authoritative.
- Existing graph reviewer views show independently reviewed relationships and rationale. No automatic source replacement, fact adjudication or model fine-tuning.

## Evidence and limitations

Exact helper blob 0370e9d9114cddadd4f355631c6370e7cc6af2c4 matched a local copy. Four Node mock-query smoke groups passed (empty query, bidirectional scope and date filter, non-authoritative hold, invalid scope). This checks runtime query shape only; Prisma schema compilation, real database behavior and full regression are pending CI. Added unit test for pin invalidation and PostgreSQL journey covering proposed/approved edge, maker-checker, incoming edge, scoped visibility, cross-tenant isolation, withdrawal and old pin. No fabricated integration result.

The hold is conservative at the document level, not claim granularity. It addresses explicitly reviewed graph conflicts, not autonomous contradiction detection, reviewer escalation queue, support SLA or complete WF84 gap workflow. Current visibility is required at both endpoints; a hidden source does not become an agent-visible conflict signal. Full authority ranking, explicit adjudication and replacement, reindexing, affected-run impact, review UI and independent acceptance remain required. Revocation is not proof of correctness. Do not claim atomic conflict exclusion across every in-flight model execution or external effect. Registry remains NOT_IMPLEMENTED pending complete workflow acceptance.
