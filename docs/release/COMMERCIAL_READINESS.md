# Commercial onboarding and billing: what exists, what needs the owner (Team E)

Written 13 Dec 2026 against `main` 286918f2. This separates three things: built in-house, blocked on an owner decision, and blocked on an external account. Nothing here claims customer acceptance.

## Built in-house (registry evidence)
| Capability | Registry | What is on `main` |
|---|---|---|
| First administrator onboarding | WF86 | Provisioning gated by a signed organization-owner claim; K5 browser journey from signed onboarding to a separately reviewed internal post. Execution and independent acceptance remain. |
| Plans, seats, quota | WF91, WF12 | Seat entitlement gate on invite and enable (Y2), optional campaign quota and monthly AI agent-call allowance (WF91, R5c), read-only seat and budget usage view, `SubscriptionSeats` settings screen. |
| Manual invoices | WF91 | Audited manual invoice records. No payment is taken. |
| Offboarding | WF12 | Bounded export, independently scheduled deletion, portable checksummed archives in the encrypted store, governed tenant erasure as an operator command with no HTTP route. |

## Not what it looks like
`apps/api/src/offline-subscription.ts` is a **fixture**: it requires `fixtureOnly:true` and a `fixture-` request key. It models a subscription lifecycle (start, change, renew, suspend, resume, cancel) for rehearsal. It is not a customer subscription system, and nothing should present it as one.

## Needs an owner decision (no code can close these)
1. **Plans and pricing:** names, seats, quotas, price, currency, trial rules. The registry says plan and pricing decisions remain (WF91).
2. **Payment provider:** the BILLING decision is DEFERRED ("pilot without a payment provider; manual invoice records only"). Choosing a provider is also an external-effects decision (EXTERNAL_EFFECTS, DEFERRED).
3. **Tax and invoice format:** VAT and e-invoicing rules for EG, SA and AE customers, who issues the invoice, and the legal entity.
4. **Terms:** customer agreement, data processing terms, acceptable use, and the support and SLA promise.
5. **Billing disputes:** the WF12 goal names a dispute workflow; the process is not defined.

## Needs an external account
A payment provider and its webhooks (signature verification, idempotency, reconciliation); a tax or e-invoicing service if required; transactional email for invoices. All stay simulated until the owner approves an external channel.

## What I would build once decisions 1 and 2 are made
Plan catalogue as settings (not code), self-serve plan change through the existing approval engine, usage-versus-plan view, provider webhook intake behind the existing signed-webhook pattern, and reconciliation against the manual invoice record. Each needs a registry amendment first, because none is registered beyond WF91 and WF12.

## Conclusion
The in-house commercial surface is largely built. "Finish Team E" in the strict sense (take real payments) cannot be done by code in this window: it depends on items 1 to 4. Recommendation: **HOLD for general commercial billing; proceed with the pilot on manual invoices** exactly as the owner decision says.
