# The pilot tenant

The pilot tenant is a disposable organization you can sign into and walk the whole launch loop with.
It exists so that a pilot session starts with real work in it instead of an empty screen.

## What is in it

**The company.** Nile Delta Diagnostics, a fictional diagnostics network. Everything in the tenant is
synthetic: the names, the campaigns, the figures. It is not a copy of anyone's data.

**Four people.**

| Person | Role | What they are for |
| --- | --- | --- |
| Mariam Fouad | `ADMIN` | Administration: users, roles, tenant settings |
| Hala Nabil | `MARKETING_MANAGER` | Plans campaigns and moves them through the loop; cannot approve |
| Youssef Amin | `MARKETING_SPECIALIST` | Makes content; requests approval |
| Karim El-Sayed | `MARKETING_DIRECTOR` | Approves. Never the same person who requested the work |

The reviewer and the creator are deliberately different people. If you sign in as Youssef you cannot
approve your own work, and that is the product working, not a permission problem.

**One brand with approved rules.** Voice, colour, prohibited claims and a required disclaimer. The
rule set was proposed by the manager and approved by the reviewer, so it is an approved rule set and
not a draft.

**Nine campaigns, one per stage of the loop.**

| Campaign code | Stage it shows |
| --- | --- |
| `PILOT-BRIEF` | The brief, just captured |
| `PILOT-PLAN` | A plan waiting for a decision |
| `PILOT-DRAFT` | Content in production |
| `PILOT-REVIEW` | Content waiting for review |
| `PILOT-APPROVED` | Approved, ready to schedule |
| `PILOT-SCHEDULED` | On the calendar (simulated) |
| `PILOT-LIVE` | Live, results being read |
| `PILOT-RETURNED` | Sent back for changes by the reviewer |
| `PILOT-STUCK` | An approval that has stopped moving |

`PILOT-RETURNED` and `PILOT-STUCK` are the two states a demo usually leaves out. They are in the
tenant on purpose: a loop that only shows the happy path is not a loop anyone can trust.

**Two approved sources.** A provider source and a finance source, each with its own independent
approval record. Metric figures that name these sources have an authority behind them.

## Seeding it

The tenant is created by `scripts/seed/pilot-tenant.mjs`. It is idempotent: running it twice leaves
the same tenant, not two of them.

```
DATABASE_URL=postgresql://.../pilot_demo node scripts/seed/pilot-tenant.mjs
```

The script refuses to run against any database that is not on a loopback host or whose name does not
contain `test`, `pilot`, `sandbox`, `scratch` or `seed`. There is no override flag, on purpose: a demo
tenant in a real database is a data incident, not a configuration choice.

## What a pilot session shows you

Read the loop state of any of the nine campaigns and you will get its stage, the next thing to do, and
whether it is waiting on someone. Start with `PILOT-STUCK`: it is the clearest demonstration of what
the loop does when an approval stops moving.

Everything the loop reports is simulated. No post, email or message leaves the system at any point.
