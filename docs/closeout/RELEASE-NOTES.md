# Release notes — close-out K8 to Z8 (29 Nov 2026)

Branch `claude/stoic-hawking-uj6x8o` (PR #202). Every item stays PARTIAL until independent acceptance; see `docs/closeout/acceptance/SUMMARY.md`.

## New for users
- **Motion Studio.** Storyboard-to-video, built in-house:
  - eight original scene types;
  - captions and SRT/VTT subtitles;
  - language versions, with Arabic right-to-left;
  - licensed music at a steady volume;
  - proof watermark until approved;
  - final videos become new asset versions.
- **Workflow Studio.**
  - A visual canvas.
  - Wait, internal action and repeat steps.
  - Deadlines and acceptance criteria carried in the signed release and enforced at review time.
  - Retry and independent skip of a step, and moving a running workflow to a new release.
- **Rights.**
  - One check before anything leaves review, across every release path.
  - Rights apply to every version of an asset.
  - Scheduled expiry.
  - Where-used for an asset.
  - Field stock flagged for recall when its material is withdrawn.
- **Knowledge.** Governed resolution of conflicting sources.
- **Collaboration.** Shared agent conversations with members and viewers.
- **Planning and configuration (Codex Z4–Z7):**
  - recurring work;
  - personal brief time;
  - corrective follow-up;
  - conditional fields;
  - CSV context import;
  - brand-pinned drafts;
  - approved exchange rates;
  - recorded workforce runtime and costs.
- **Collateral.** Correct mixed Arabic and Latin text in PDF exports. This fixes missing glyphs for product names and numbers inside Arabic lines.

## Operations
- **Recovery drills run as tests:**
  - lease takeover;
  - outbox replay with exactly-once effect;
  - crashed render reclaim;
  - backup and restore.
- **Optional motion render worker.** Set `MARKETING_MOTION_WORKER_ENABLED=true` on the worker and `MARKETING_MOTION_INLINE_RENDER=false` on API replicas.
- **Scheduled rights and evergreen maintenance** runs on the notification sweep timer (`MARKETING_NOTIFICATION_SWEEP_MS`).
- **Serializable transactions** retry up to six times with exponential backoff.

## Known gaps
- 46 items still have in-house work; Codex round 2 and Claude are assigned to them.
- 82 items need owner decisions; see `docs/closeout/acceptance/OWNER-DECISIONS.md`.
- Motion rendering in the staging image needs decision 12 (Chromium).
