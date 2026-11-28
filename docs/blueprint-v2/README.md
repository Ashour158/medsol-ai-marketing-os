# Marketing OS blueprint — the reference

This folder is the **single reference** for product scope. Read the documents in this order. A later document overrides an earlier one where they differ.

1. **[MASTER_BLUEPRINT_V2_1_CONSOLIDATED.md](MASTER_BLUEPRINT_V2_1_CONSOLIDATED.md):** the base architecture, engines E01–E36, workflows WF01–WF41, studios, brains, personas and release gates.
2. **[MASTER_BLUEPRINT_V2_2_PROPOSED_AMENDMENT.md](MASTER_BLUEPRINT_V2_2_PROPOSED_AMENDMENT.md)** (approved):
   - industry-neutral positioning;
   - the marketing-moments calendar;
   - gap register G1–G18;
   - the OSS register;
   - E37–E39 and WF42–WF43.
3. **[MASTER_BLUEPRINT_V2_3_AMENDMENT.md](MASTER_BLUEPRINT_V2_3_AMENDMENT.md)** (approved):
   - full marketing-operations coverage;
   - E40–E46 and WF44–WF53;
   - deepened engines;
   - the post-launch delivery order.
4. **[MASTER_BLUEPRINT_V2_4_AMENDMENT.md](MASTER_BLUEPRINT_V2_4_AMENDMENT.md)** (product-owner-requested, pending integration):
   - marketing department operations, work management and commercial alignment;
   - WF54–WF68, 28 operational gap areas, extended existing owners;
   - dependency-first post-pilot delivery and measurable acceptance.
5. **[MASTER_BLUEPRINT_V2_5_AMENDMENT.md](MASTER_BLUEPRINT_V2_5_AMENDMENT.md)** (product-owner-requested, pending integration):
   - complete application management and configurability, SLA, documents, functional/industry kits;
   - AI workforce setup, teaching, chat, step acceptance and supervision;
   - advertising sector and persona, competitor intelligence, resource and template bank;
   - WF69–WF87, 30 management gap areas, post-pilot dependencies and negative acceptance cases.
6. **Machine-readable registry:** `packages/contracts/src/blueprint-v2.ts` (46 engines, 87 workflows, 13 studios, 10 brains, 13 personas (aliases; still 13 canonical executing agents)). Tests pin its counts and IDs. The app shows it at `GET /marketing/architecture/blueprint`.

The other documents in this folder are tranche evidence, such as Rx/Tx closure notes and phase reports. They record what was built and how it was verified. They do not change scope.

## Rules
- **Blueprint first.** Every new capability is added to the registry, and to the latest amendment, before it is built. Work that is not in the registry is out of scope.
- **Cite IDs.** Every tranche prompt and PR cites the engine and workflow IDs it delivers. When a tranche finishes, it updates their `state` and `blocker` in the registry.
- **Honest state.** `PARTIAL` means limited or simulated; it is never production-ready. Nothing is `VERIFIED_IMPLEMENTED` without independent acceptance.
- **Changing scope.** Scope changes need a new amendment approved by the product owner. Edit the registry and its tests in the same PR.
