# Marketing OS blueprint — the reference

There is **one** blueprint document: **[MASTER_BLUEPRINT.md](MASTER_BLUEPRINT.md)** (version 2.5, approved 29 Nov 2026). It holds every approved version in order:

| Part | Content | Registry IDs added |
|---|---|---|
| I–V | Product contract, system and agents, workflows/data/security, commercial functions, specialist annexes | E01–E33, WF01–WF36 |
| VI, VI-B | Verified technical references; v2.1 amendment | E34–E36, WF37–WF41 |
| VII | v2.2: industry-neutral OS, marketing moments, gap register, OSS register | E37–E39, WF42–WF43 |
| VIII | v2.3: full marketing operations coverage | E40–E46, WF44–WF53 |
| IX | v2.4: marketing department operations | WF54–WF68 |
| X | v2.5: application management, AI workforce, marketing intelligence | WF69–WF85, AG-ADS |
| XI | v2.5 implementation and acceptance specification | — |

Where Parts differ, the later Part governs.

**Machine-readable registry:** `packages/contracts/src/blueprint-v2.ts` (46 engines, 85 workflows, 13 studios, 10 brains, 13 personas). Tests pin its counts and IDs. The app shows it at `GET /marketing/architecture/blueprint`.

The other documents in this folder are tranche evidence, such as Rx/Tx closure notes and phase reports. They record what was built and how it was verified. They do not change scope.

## Rules
- **One document.** Update `MASTER_BLUEPRINT.md` in place and bump its version line. Never add new versioned blueprint files; git history keeps the old versions.
- **Blueprint first.** Every new capability is added to the registry and to the blueprint before it is built. Work that is not in the registry is out of scope.
- **Cite IDs.** Every tranche prompt and PR cites the engine and workflow IDs it delivers. When a tranche finishes, it updates their `state` and `blocker` in the registry.
- **Honest state.** `PARTIAL` means limited or simulated; it is never production-ready. Nothing is `VERIFIED_IMPLEMENTED` without independent acceptance.
- **Changing scope.** Scope changes need product-owner approval. Edit the blueprint, the registry and its tests in the same PR.
- **Numbering.** Only the WF54–WF85 numbering in this document is valid. Superseded drafts that numbered WF69 onward differently (Codex branches `codex/blueprint-v2.4-marketing-operations` and `codex/blueprint-v2.5-application-workforce`) must not be cited.
