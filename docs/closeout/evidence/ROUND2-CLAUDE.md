# Close-out round 2 (Claude): evidence

**Scope:** the 11 in-house items Claude kept in round 2. All were built in-house; the only packages used are pdf-lib, pdfjs-dist, mammoth and sharp, which were approved earlier. Every change is tenant-scoped (FORCE RLS), audited in the same transaction, and keeps maker ≠ checker. None has an external effect.

| Item | What was built | Main tests |
|---|---|---|
| E40 | **Formal MLR review rounds:**<ul><li>medical, legal and regulatory comments are pinned to a place in the material and to its content digest;</li><li>must-fix comments block approval and resubmission, and can be resolved only by a new version;</li><li>regulator submission tracking (records only), with audited transitions and an overdue signal.</li></ul> | `mlr-rounds.test.ts`, `postgres-c2-e40-mlr` |
| E24 | **Error-handler and compensation nodes in signed releases:**<ul><li>attached to the step they guard (by target, never wired);</li><li>run on a failed or refused command, a rejected gate or a terminated run;</li><li>compensations run in saga order, exactly once.</li></ul> | `blueprint-v2-recovery-nodes.test.ts`, `postgres-c2-e24-recovery` |
| WF80 | **Evaluator uncertainty:**<ul><li>an unsure reviewer records what is uncertain;</li><li>a different reviewer must decide, and must write how the doubt was resolved;</li><li>the run inspector gains acceptance checkboxes.</li></ul> | `wf80-uncertainty.test.ts`, `postgres-c2-wf80-uncertainty` |
| WF83 | **Brain-run supervision parity:** pause, resume, terminate (fenced), retry only without execution evidence, reconcile one completed execution, and governed skip. | `wf83-brain-controls.test.ts`, `postgres-c2-wf83-brain-controls` |
| WF28 | **Signed team handover types, enforced at run time:**<ul><li>typed envelopes with a payload digest;</li><li>a mismatch (including one carried over by a migration) blocks the run;</li><li>chat-to-team assembly from conversations.</li></ul> | `workflow-studio-layout.test.ts`, `postgres-c2-wf28-team-handover` |
| S09 | **Drag-to-position canvas:**<ul><li>pointer drag and keyboard nudging;</li><li>the layout is saved as presentation only and never signed (the digest is unchanged).</li></ul> | `workflow-canvas-layout.test.ts`, `postgres-c2-wf28-team-handover` (S09 case) |
| E07, E08 | **Moving approved calendar slots:**<ul><li>a move is a new exact approval at the new time;</li><li>once it is approved, the old slot is superseded and its prepared publication cancelled;</li><li>conflicts become move requests, and nothing is approved automatically.</li></ul> | `calendar-reschedule.test.ts`, `postgres-c2-e07-calendar-reschedule` |
| E06 | **Governed campaign strategy plan:** hierarchy, a derived media plan, KPIs, scenarios, a decision register and readiness checks. | `postgres-c2-e06-campaign-strategy`, `campaign-strategy.test.ts` (web) |
| E32 | **Multimodal brief intake:**<ul><li>file types checked by signature;</li><li>files staged encrypted;</li><li>document text and image facts extracted;</li><li>labelled-field proposals with their sources.</li></ul> | `brief-intake.test.ts`, `postgres-c2-e32-brief-intake` |
| E41 | **Unicode Bidirectional Algorithm (UAX #9) for collateral layout:**<ul><li>embeddings, isolates, numbers, brackets and mirroring;</li><li>Latin dosages are kept left to right (HL5).</li></ul> | `unicode-bidi.test.ts`, `z1-media-finish.test.ts`, visual check |

**New routes:** 17, each registered in the permission map, the BFF allowlist and both route inventories. The API inventory has 554 endpoints and the BFF inventory 550.

**New tenant tables:** 4, each with FORCE RLS: MaterialAnnotation, RegulatorSubmission, CalendarReschedule and WorkRequestAttachment. WorkflowStudioDraft gains a `layout` column.

## Validation (30 Nov 2026, local)

- **Migrations:** a fresh database applies every migration with no schema drift.
- **RLS census:** 131 of 131 tenant tables have FORCE RLS.
- **Packages:** build and typecheck clean across all workspaces.
- **API:** 254 test files, 1,426 tests passing. This includes every PostgreSQL integration test; the R3-X staging suite ran with its local opt-in flag.
- **Other workspaces:** web 178, contracts 156, policy 46 and domain 9 tests passing.
- **K5 real-stack browser journeys:** 6 of 6 passed. This run caught a module import cycle, which is fixed: the encrypted file store moved to `encrypted-file-store.ts`.

## Honest notes

- **E41:** under the standard algorithm, digits after Arabic letters are Arabic numbers, so "25%" in an Arabic line is drawn as "%25" (Arabic convention). Latin dosages such as "(10 mg)" stay left to right by a documented higher-level rule.
- **E32:** OCR and audio/video understanding remain an owner decision on new engines. E32 now lists that dependency.
- **E08:** "automatic rescheduling" creates governed move requests; nothing moves until an independent reviewer approves.
