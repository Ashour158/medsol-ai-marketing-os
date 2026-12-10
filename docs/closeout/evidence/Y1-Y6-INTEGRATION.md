# Close-out Y1–Y6 integration (Claude, 29 Nov 2026)

Codex pushed `codex/co-y1…y6`, all branched from Claude's K9 commit. Claude merged them onto the integration branch, after K10, in this order: Y3, Y4, Y1, Y2, Y5, Y6. The result was validated on PostgreSQL 16. No tranche added a dependency.

## Merge fixes
- **Additive conflicts.** These shared files conflicted in every merge: route counts, permission registry, BFF allowlist, both inventory tests, schema, `agent-wiring.ts` and the registry test. They were resolved additively.
- **In-place schema changes.** These were carried over explicitly:
  - Y3: `MarketingLaunchReadiness.territoryEvidenceDigest`;
  - Y2: five SLA columns on `MarketingSupportTicket`;
  - Y5: four root-cause and effectiveness columns on `QualityCase`.
- **One settings writer.** Y2 and K10 had each extracted an in-transaction settings writer. They now share Y2's `applySettingsIn`; `SettingsService.updateInTransaction` (K10) is a thin wrapper, so there is still one settings write path.
- **`main.ts`.** The duplicated `@Module` declarations were merged (controllers and providers combined), and Y2's bounded body parser was kept.
- **BFF allowlist:**
  - restored dropped `);}` closers;
  - removed superseded gate lines, both the strict X1 gate and an older dashboards gate without `custom-kpis`;
  - X5 and K6 gates now include Y2's and Y5's exceptions.
- **Tests:**
  - the Y4 registry test block lost its closing lines when Y5's test was appended; restored;
  - the K7 coverage test now states the rule for a fully built registry: anything unwired must be `NOT_IMPLEMENTED`;
  - a type-narrowing fix in the v2.3 registry test.
- **Screens mounted:**

| Tab | Added screens |
|---|---|
| Configuration | kit lifecycle, import wizard |
| Content | copy variants |
| Localization | localization release |
| Templates | template library |
| Creative | repurposing board |
| Knowledge | document vault, knowledge conflicts |
| Email | loyalty ledger |
| Settings | business calendar, subscription seats |
| Support | support depth |

  The other Y panels are embedded by Codex in the screens they extend.

## Results (merged head)
| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile`, `prisma generate`, package build | pass |
| `pnpm -r typecheck` | 0 errors |
| Fresh DB: 85 migrations, then `migrate diff --exit-code` | all applied, no drift |
| RLS census | 121/121 FORCE RLS, 0 uncovered |
| API suite with PostgreSQL integration and CI env | 217 files, 1,275 tests pass |
| Web suite | 159 pass |
| Contracts suite | 144 pass |
| K5 browser journeys on the real stack, NON-BYPASSRLS role, incl. the all-tabs smoke | 6/6 pass |
| Route inventory | 511 API / 507 BFF |
| Registry | 144/144 PARTIAL, 0 NOT_IMPLEMENTED, 0 VERIFIED_IMPLEMENTED |

## Remaining (per the release truth rule)
L1 is reached for unbuilt items: nothing is NOT_IMPLEMENTED. What remains is in each registry `Remaining:` text:
- **L2:**
  - real PDF/PPTX and media rendering, which waits for dependency approval (Y6 delivered eligibility and cancellation only);
  - live AI, which waits for a key.
- **L3:** provider accounts, legal consent, staged and customer acceptance.
