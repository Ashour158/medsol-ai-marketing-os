# The launch loop

The launch loop is one campaign moving through six stages, from the brief you write on the first
morning to the results you read at the end. Every stage boundary is a single call, and every call
tells you what to do next, so you never have to guess which screen comes after this one.

| Stage | What is happening | Where the campaign sits |
| --- | --- | --- |
| Brief | You have an idea and an objective | `IDEA`, `ASSESSMENT` |
| Plan | The plan is written and waiting for a decision | `PROPOSED`, `APPROVAL_PENDING` |
| Draft | Content is being made | `APPROVED`, `PLANNING`, `IN_PRODUCTION` |
| Review | Someone is checking the content | `REVIEW` |
| Schedule | Approved work is placed on the calendar | `READY` |
| Report | The work is out and results are coming in | `LIVE`, `OPTIMIZING` |

## Before you start

You need a campaign that exists in your organization, and you need to be signed in. The pilot tenant
that ships with this release already has nine campaigns in it, one in each stage, so you can start
from any row in the table above. See [the pilot tenant](pilot-tenant.md).

Every call below is a session call. Through the web application the path starts with
`/api/marketing/launch-spine/`; the API itself serves the same routes under
`/marketing/launch-spine/`.

## 1. Ask where the campaign is

```
GET /marketing/launch-spine/{campaignId}/next
```

This is the only call you need to answer "what now". It returns:

- `stage` and `status` — where the campaign is, and the status label the workspace shows.
- `nextAction.text` and `nextAction.tab` — the next thing to do, in the product's own words, and the
  workspace area it happens in.
- `returnedForChanges` — true when a reviewer sent the work back and it is being reworked.
- `stuck` — true when an approval was requested, is still pending, and its validity window has passed.
  The loop has stopped moving on its own; someone has to decide or the request has to be renewed.
- `approval` — the id and decision of the campaign's most recent approval, so you can go straight to it.
- `simulated` and `simulatedNote` — see below.
- `degraded` — a sentence, not a silent zero, when the stored status is one this loop cannot describe.

Nothing in this call changes anything, so it is safe to call as often as you like.

## 2. Move the campaign one stage

```
POST /marketing/launch-spine/{campaignId}/advance
{ "commandId": "<your id>", "to": "ASSESSMENT" }
```

Use this when you want to choose the stage yourself. `to` must be a stage the campaign is allowed to
move to. The move is checked and recorded by the campaign service: the same rules that apply
everywhere else apply here, including who may move it and what has to be true first.

`commandId` is yours to choose and it is how a retry stays safe. Send the same id twice and the
campaign moves once.

## 3. Send approved work into production

```
POST /marketing/launch-spine/{campaignId}/production
{ "commandId": "<your id>" }
```

Takes an approved campaign to content in production, through planning. If the campaign has not been
approved yet, nothing happens and you get its state back unchanged: that is the loop telling you to
go and get the decision, not an error.

## 4. Send content for review

```
POST /marketing/launch-spine/{campaignId}/review
{ "commandId": "<your id>" }
```

Takes content in production to review. This call never walks a campaign through an approval. If the
campaign is still waiting for one, it comes back unchanged with its next action pointing at the
decision, because an approval is not something this loop can grant on your behalf.

## 5. Schedule

```
POST /marketing/launch-spine/{campaignId}/schedule
{ "commandId": "<your id>" }
```

Takes reviewed content to `READY`, which means placed on the calendar.

**Nothing is sent.** Scheduling in this release does not post to any channel, does not email anyone,
and does not contact an external service. The campaign is marked ready and that is all.

## 6. Go live and read results

```
POST /marketing/launch-spine/{campaignId}/report
{ "commandId": "<your id>" }
```

Takes scheduled work to `LIVE`, where results are read. Going live is a status change; no channel is
contacted and nothing is published.

## What "simulated" means

Every response from this loop carries:

```
"simulated": true,
"simulatedNote": "Scheduling here moves the campaign to READY and sends nothing: no channel, no recipient, no external call."
```

Read that literally. The loop is a working product surface and it is not connected to any real
channel in this release. A pilot user should never be left to work out whether a post went out; the
answer is in every response.

## When a move stops part way

A stage boundary can take a campaign through more than one status in a single call. If one of those
steps is refused — because a gate is not satisfied yet — the steps before it have already happened.
The refusal says so, in fields rather than only in a sentence:

```
{
  "message": "Moved 1 of 2 step(s) to IN_PRODUCTION; the campaign is now PLANNING and the next step to IN_PRODUCTION was refused: ...",
  "campaignId": "...",
  "target": "IN_PRODUCTION",
  "movedSteps": 1,
  "totalSteps": 2,
  "currentStatus": "PLANNING",
  "refusedStep": "IN_PRODUCTION",
  "reason": "..."
}
```

What this means for you: the campaign is at `currentStatus`, the hop that landed wrote its own audit
row and its own outbox event, and the refusal names the gate that stopped it. Nothing walks the
campaign backwards. Satisfy the gate, then call the same boundary again with a new `commandId`.

Call `next` after any refusal to see the current state and what to do about it.

## Who can do what

- Reading the loop state needs portfolio read permission: managers, operators and viewers.
- Every move needs campaign management permission: managers and planners, not viewers.
- Deciding an approval is separate, and it is not done here. The approval service decides, and the
  person who requested the work is never the person who approves it.

If you are not allowed to make a move you will be told so; the loop does not quietly do less.
