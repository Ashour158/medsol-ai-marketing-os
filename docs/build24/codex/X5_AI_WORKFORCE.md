# Codex prompt X5 — AI workforce, knowledge documents & studios (Build-24, round 2)

Copy everything below the line into Codex as its own task.

---

You are working in `Ashour158/medsol-ai-marketing-os`. You own Build-24 tranche **X5: AI workforce & studios**.

Read first:
- `docs/build24/COMMON.md` (mandatory rules);
- `docs/build24/PLAN.md`;
- `AGENTS.md`;
- blueprint Part X (AI workforce: WF27, WF28, WF71, WF78, WF79, WF83, WF85; studios S08–S10) and Part XI (acceptance and negative tests);
- the existing agent runtime: `packages/agent-runtime/src/roster.ts`, `domain-engines.ts`, `marketing-brain.ts`, `apps/api/src/agent.service.ts`, `marketing-brain.service.ts`, `brain-dispatch.worker.ts`, `marketing-learning.service.ts`, `governed-model.service.ts`, and the WF54/WF80/WF83 code just merged (`wf54-*.ts`, `wf80-dag-output-pin.ts`).

Branch: `codex/b24-x5-ai-workforce`. Draft PR "X5: AI workforce & studios", base `claude/stoic-hawking-uj6x8o`. Controller: `apps/api/src/controllers/x5-workforce.controller.ts`. Route namespaces: `/marketing/workforce*`, `/marketing/knowledge/documents*`, `/marketing/studio*`. Migration prefix `2026112916xxxx`.

**Hard boundaries:**
- The **13 canonical executing agents stay the only agents.** Tenant "agents" in this tranche are **configurations** of a canonical agent (persona, instructions, examples, tool/model policy). They never become new executing identities.
- No model call happens unless the existing `GovernedModelService` budget path is used and the provider is enabled. With the provider disabled, the playground returns the deterministic template or simulation output, clearly labelled.

## Deliver (registry IDs WF27, WF28, WF71, WF78, WF79, WF83, WF85, S08, S09, S10)

**WF27 Agent setup and qualification** (tab `workforce`; `workforce:view`; configure with `agents:manage`)
- A tenant agent profile = canonical agent id + display name + job description + instructions (bounded length, injection-safe: rendered as data, never as system policy) + tool/model policy (subset of what the canonical agent already may use) + example set.
- States: `DRAFT → QUALIFYING → ACTIVE`, plus `PAUSED` and `RETIRED`.
- Qualification runs the profile against a held-out example set in the playground, and needs an approval by a different person to activate.

**WF28 Multi-agent team assembly**
- A team of 2–6 agent profiles with roles and typed handovers. Reuse the brain plan stages; do not create a second orchestrator.
- Saved as a team template that `MarketingBrainService` runs through its existing dispatch.

**WF79 Agent conversations and collaborative task creation** (`workforce`)
- Individual or group chat threads with agent profiles; messages are stored with RLS.
- Modes: ASK (answer from approved knowledge), DISCUSS, PREPARE (draft output) and EXECUTE.
  - EXECUTE never acts directly: it creates a **typed task preview** that a human confirms. The confirmed task goes to E37 (X1) through a seam `createWorkItemFromChat(preview)` that you implement against the existing workflow HUMAN_TASK owner.
- Agent replies use the governed model path, or labelled simulation.

**WF78 Agent teaching through approved examples**
- Positive/negative examples with labels, rights/purpose note and annotation, split into reference and held-out sets.
- A reviewer approves examples before use. **No automatic fine-tuning.**

**WF83 Human supervision and controlled intervention**
- A supervision console over running brain/DAG runs: inspect, add guidance, pause, resume, reassign to another profile, request revision and terminate.
- Reuse the existing run ledger, leases and fencing (WF54 code). Every intervention is audited; termination fences pending steps.

**WF85 AI workforce performance and development**
- Per profile: tasks prepared, accepted vs revised vs rejected outputs (from WF80 acceptance and approvals), average review time, cost (from `ModelUsage`) and SLA adherence.
- A development plan: suggested examples to add (from rejected outputs). Advisory only.

**WF71 Document lifecycle and controlled knowledge ingestion** (tab `knowledge` section, `knowledge:manage`)
- Upload through the existing secure media storage path (R2D) with size/type caps.
- Quarantine, then text extraction (txt/md/csv/pdf text only; no OCR, no external call), then human review, then indexing into the existing knowledge fabric as an approved source.
- Revision, revoke (removes it from retrieval, verified by test) and download.
- Must respect WF84 conflict holds.

**S08 Agent Studio, S09 Workflow Studio, S10 Blueprint Studio**
- Extend the existing workflow/blueprint studio surfaces (`workflow-studio`, `blueprint-virtual-studio`) instead of building new ones:
  - S08 = profiles, playground, chat, supervision;
  - S09 = a no-code workflow template editor that produces the existing DAG/blueprint draft format and runs through the existing compiler and simulator (`blueprint-v2-compiler.ts`, `-simulator.ts`), with typed step acceptance (WF80) and SLA (WF69);
  - S10 = a read view of installed kits (from X4, if merged; otherwise an empty state) and configuration packages.

## Agent hooks (`apps/api/src/workforce-agent-hooks.ts`, `X5_AGENT_HOOKS`)
At least:
- `x5-teaching-suggestions` (MKT-OPS-001; B09; WEEKLY);
- `x5-supervision-alert` (MKT-OPS-001; B01; EVENT `AGENT_RUN_STALLED`);
- `x5-workforce-performance` (MKT-ANA-001; B07, B09; WEEKLY);
- `x5-document-review-queue` (MKT-SCI-001; B08; EVENT `DOCUMENT_QUARANTINED`).

## Web
- `features/workforce/AiWorkforce.tsx` (tab `workforce`): profiles, chat, teaching, supervision, performance.
- `features/knowledge-docs/KnowledgeDocuments.tsx`: Claude will mount it as a section of the `knowledge` tab.

## Tests (in addition to COMMON)
- A profile can only reference a canonical agent id and a subset of its tools.
- Instructions are treated as data in the prompt (injection test).
- EXECUTE creates only a preview until a human confirms.
- Activation needs a different approver.
- Supervision pause/terminate fences steps.
- Revoked document disappears from retrieval.
- Conflict hold respected.
- No model call when the provider is disabled.
- Cross-tenant denial.
