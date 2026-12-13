# Pilot demo script

A presenter's script for showing the launch loop to a pilot customer. Roughly twelve minutes. Read the
lines in quotes; the rest is stage direction.

Before you start: the pilot tenant is seeded, you are signed in, and you know which campaign id you are
going to walk. `PILOT-APPROVED` is the best starting row for the main walk, and `PILOT-STUCK` and
`PILOT-RETURNED` are the two you show afterwards.

---

## The line to say first

Before anything is on screen, say this:

> "Nothing in this demo is sent anywhere. There is no channel connected, no email goes out, and no post
> is published. When we schedule a campaign it is marked ready and that is all that happens. Every
> response the system gives us says so in the same words, and I will show you that sentence when we get
> there."

Say it plainly, once, at the start. It is the first question a pilot asks, and answering it before it
is asked is the difference between a demo and a pitch.

---

## 1. Where the campaign is (two minutes)

Call `next` on `PILOT-APPROVED` and read its state out loud, field by field.

> "This is one call. It tells us the campaign is approved and waiting to be scheduled, what the next
> action is in the product's own words, and where that happens."

Point at `simulated` and `simulatedNote` in the response.

> "That is the sentence I promised you. It is in every response from this loop, not in a footnote."

If asked why the loop returns a next action rather than a screen telling you: because the answer has to
be the same whichever surface is asking, and because a screen that guesses is a screen that is wrong
once and nobody notices.

## 2. Production (two minutes)

```
POST /marketing/launch-spine/{campaignId}/production
```

> "Approved work goes into production. If it were not approved yet, nothing would happen and we would
> get the campaign back unchanged with the next action still pointing at the approval. The loop does not
> move work that has not been decided."

Show the returned state: the stage has moved, the next action has changed.

## 3. Review (two minutes)

```
POST /marketing/launch-spine/{campaignId}/review
```

> "Now it goes for review. And here is a rule worth pointing at: this call will not walk a campaign
> through an approval, ever. If the campaign needs a decision it comes back untouched and tells us to go
> and get it. The loop cannot approve anything on your behalf."

If asked who approves: the approval service decides, and the person who requested the work is never the
person who approves it. Call `next` on `PILOT-RETURNED` here if you want it concrete.

## 4. Schedule (two minutes)

```
POST /marketing/launch-spine/{campaignId}/schedule
```

> "Reviewed work goes onto the calendar. And this is the moment the sentence matters: the campaign is
> marked ready, and nothing has been sent to any channel. No post, no email, no external call."

Pause here. Let the customer read the response.

## 5. Report (one minute)

```
POST /marketing/launch-spine/{campaignId}/report
```

> "Live, which is where results are read. Again: a status change, not a publication."

## 6. The two states demos usually skip (three minutes)

Call `next` on `PILOT-RETURNED` and read its state.

> "The reviewer sent this back. The campaign is being reworked, and the loop reports it as returned
> rather than as healthy."

Call `next` on `PILOT-STUCK` and read its state.

> "And this one has stopped. An approval was requested six days ago, it is still pending, and its
> validity window has passed. Nothing is broken in the data; the loop simply stopped moving, and the
> state says so instead of showing a green row that means nothing."

> "Those two are why I showed you this on a tenant with real work in it rather than an empty one."

---

## If something goes wrong on the day

- **A move is refused.** Read the refusal out loud. It names how many steps landed, where the campaign
  actually is, and which step was refused. That is the product being honest about a partial move, and it
  is a better moment than a clean run.
- **You are told you cannot make a move.** The identity you are calling with does not have campaign
  management permission. That is the role system working. There is no persona switcher in the workspace
  yet, so for a demo the session has to belong to the manager's seeded user (`pilot-manager`); if you
  cannot get one, skip the move and say why, rather than calling it with the wrong identity.
- **An approval cannot be decided.** The requester cannot approve their own work. The approval has to
  come from the reviewer's seeded user (`pilot-reviewer`), for the same reason: no persona switcher
  exists yet, so the identity is a property of the session, not a toggle on the screen.

## What not to claim

- Do not say anything was published, sent, posted or emailed. Nothing was.
- Do not say the screens for this are finished. They are not; the loop is driven through the API in this
  demo, and [LANE-B-DEPENDENCIES.md](LANE-B-DEPENDENCIES.md) lists exactly what is missing.
- Do not present the seeded figures as results of anything. They are synthetic.
