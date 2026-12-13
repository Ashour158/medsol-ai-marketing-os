# Lane B dependencies in the launch loop help

Every place where a step in the help content or the demo script depends on a surface, label or screen
that Lane B owns and has not shipped yet. Written against main at `e3deb315`, the commit that merged the
launch-spine seam test.

The short version: **no screen calls the launch-spine routes yet.** The only two references to
`launch-spine` anywhere under `apps/web/src` are the BFF allowlist entry that lets the route through and
its test (`apps/web/src/app/api/marketing/[...path]/route.ts` and `route.test.ts`). No page or component
mentions it. So the loop is real at the API, reachable through the BFF, and unrepresented in the
workspace, and the help says so rather than describing screens that do not exist.

## Dependencies, one per row

| # | Where in the help | What it needs from Lane B | Current state |
| --- | --- | --- | --- |
| 1 | `launch-loop.md`, all six steps | A loop view that reads `GET .../next` and renders stage, next action and the approval link | No such screen. The help gives the call and the field names instead of describing a screen. |
| 2 | `launch-loop.md` steps 2 to 6 | Buttons or actions that call the five move routes with a client-chosen `commandId` | No such controls. `commandId` generation is not implemented anywhere in the web app for these routes. |
| 3 | `launch-loop.md`, "What simulated means" | A place in the workspace where `simulated` and `simulatedNote` are shown to the user, not just returned | The fields are in every response; no surface renders them. This is the one I would prioritise: a pilot should not have to read JSON to learn nothing was sent. |
| 4 | `launch-loop.md`, "When a move stops part way" | Rendering of the structured refusal: `movedSteps`, `currentStatus`, `refusedStep`, `reason` | Nothing renders it. A screen that shows only `message` would lose the machine-readable part that was built for it. |
| 5 | `launch-loop.md`, "Who can do what" | Role-aware affordances: hide or disable moves for a viewer rather than letting the call fail | Depends on the permission layer Lane B renders against; `MANAGE_CAMPAIGN` is enforced server-side today. |
| 6 | `pilot-tenant.md`, "What a pilot session shows you" | A campaign list or portfolio view that includes `PILOT-STUCK` and `PILOT-RETURNED` without hiding them as edge cases | Existing campaign surfaces list campaigns; none of them shows loop stage or the stuck/returned flags. |
| 7 | `DEMO_SCRIPT.md`, whole script | Any of it being clickable | The script drives the API directly. That is deliberate and stated in the script; it is not a stand-in for a screen. |
| 8 | `DEMO_SCRIPT.md`, sign-in steps | Signed-in session for four personas in the pilot tenant | Seeded users exist (`pilot-admin`, `pilot-manager`, `pilot-creator`, `pilot-reviewer`) with OIDC subjects under `pilot:`, but no login flow is wired to them in the web app. |

## What is not a Lane B dependency

- The routes, their permissions, the BFF allowlist entries and both route counts are done and on main.
- The loop state, the structured refusal and the simulated fields are produced by the API and covered by
  the seam test against real PostgreSQL.
- The seeded tenant is real data in a real database; nothing about it waits on a screen.

## What I did instead of placeholder copy

Where a screen does not exist, the help gives the call, the fields it returns, and what they mean, in
both languages. There is no sentence in either language that describes a button that is not there, and no
"coming soon" text dressed up as instruction. The demo script says out loud that the loop is driven
through the API, so a presenter is never put in the position of hunting for a control that was never
built.
