# Sub-processors: to complete once owner decisions are made

| Sub-processor | Purpose | Data | Location | Status |
|---|---|---|---|---|
| [Hosting provider] | Compute, managed PostgreSQL, backups | All customer data | [region] | Pending decision `INFRA` |
| [Identity provider] | Customer single sign-on (the customer's own IdP) | Identity claims | Customer's tenant | Customer-controlled |
| [AI provider] | Drafting and agents (off by default) | Prompts and outputs only when enabled | [region] | Pending decision `EXTERNAL_EFFECTS` |
| [Email/social/ads providers] | Real channels (off by default) | Content and recipients for approved sends | [region] | Pending decision `EXTERNAL_EFFECTS` |

No sub-processor receives customer data until its row is approved and the customer is notified.
