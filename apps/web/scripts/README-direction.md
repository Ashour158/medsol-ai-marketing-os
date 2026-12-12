# Direction rule: no physical sides in new UI code

The shell renders `dir="rtl"` for Arabic operators: `apps/web/src/app/app/workspace-shell.tsx:89`
sets `document.documentElement.dir` from the operator's language, and the public lead page sets
`dir` per language at `apps/web/src/app/l/[code]/page.tsx:28`. A style that positions by physical
side does not flip with it: `marginLeft` pads the wrong edge, `text-align: right` right-aligns
left-to-right copy, `left: -10000px` hides a field off the wrong edge. Write the logical property
and the same style works in both directions, with no `[dir=rtl]` override.

This is a rule about new code. The violations that already exist are counted, by file, in
[direction-baseline.json](./direction-baseline.json), so the check is green today and red the moment
anyone adds one more.

## What to write instead

| Physical | Logical | Notes |
| --- | --- | --- |
| `marginLeft` / `margin-left` | `marginInlineStart` / `margin-inline-start` | start of the line, not the left |
| `marginRight` / `margin-right` | `marginInlineEnd` / `margin-inline-end` | |
| `paddingLeft` / `padding-left` | `paddingInlineStart` / `padding-inline-start` | |
| `paddingRight` / `padding-right` | `paddingInlineEnd` / `padding-inline-end` | |
| `borderLeft` / `border-left` | `borderInlineStart` / `border-inline-start` | `-width`, `-color`, `-style` follow the same shape |
| `borderRight` / `border-right` | `borderInlineEnd` / `border-inline-end` | |
| `borderTopLeftRadius` / `border-top-left-radius` | `borderStartStartRadius` / `border-start-start-radius` | the first word is the block side, the second the inline side |
| `borderTopRightRadius` / `border-top-right-radius` | `borderStartEndRadius` / `border-start-end-radius` | |
| `borderBottomLeftRadius` / `border-bottom-left-radius` | `borderEndStartRadius` / `border-end-start-radius` | |
| `borderBottomRightRadius` / `border-bottom-right-radius` | `borderEndEndRadius` / `border-end-end-radius` | |
| `left` / `left` | `insetInlineStart` / `inset-inline-start` | positioning only, inside a style object |
| `right` / `right` | `insetInlineEnd` / `inset-inline-end` | |
| `textAlign: "left"` / `text-align: left` | `textAlign: "start"` / `text-align: start` | |
| `textAlign: "right"` / `text-align: right` | `textAlign: "end"` / `text-align: end` | |
| `float: "left"` / `float: left` | `float: "inline-start"` / `float: inline-start` | |
| `clear: "left"` / `clear: left` | `clear: "inline-start"` / `clear: inline-start` | |

`textAlign: "center"` and `direction: "rtl"` are not physical sides and are not flagged.

A new screen that needs a rule the table does not cover adds it to `CSS_PROPERTY_RULES` or
`CAMEL_PROPERTY_RULES` in [direction-scan.mjs](./direction-scan.mjs), with its logical replacement,
in the same change. That is the one place the rule is written; the test and the CLI both read it.

## Out of scope, and what to do there

- `background-position` / `background-position-x`: CSS has no logical form. Use an explicit
  `html[dir=rtl]` override, as `design-system.css` already does for `.ui-search`.
- `transform: translateX()` / `scaleX()` / `rotate()`: no logical form either. Same override.
- `margin` / `padding` / `border-radius` shorthands with side-specific values: the logical shorthand
  takes its values block-first, so a mechanical rewrite is a silent bug. Write the longhands.
- Quoted kebab keys in a React style object (`{"margin-left": 4}`): React ignores them, so the fix
  is the camelCase logical key.

## Running the check

```
# whole tree against the baseline, prints the baseline count every time
node apps/web/scripts/direction-check.mjs

# only the lines your branch added, plus every file it created
node apps/web/scripts/direction-check.mjs --changed
node apps/web/scripts/direction-check.mjs --changed origin/main

# rewrite the baseline after fixing violations
node apps/web/scripts/direction-check.mjs --write-baseline
```

`pnpm --filter @medsol/web test` runs the same rule as
[src/lib/direction.test.ts](../src/lib/direction.test.ts), against the same module and the same
baseline, so a green test and a green CLI cannot disagree.

Exit code 0 is clean, 1 is a new physical declaration, and every failure prints
`file:line:column  physical  ->  logical`.

## The baseline

51 declarations across 17 files today. It is a ratchet, not a permission slip:

| File | Count | Declarations |
| --- | --- | --- |
| `src/app/design-system.css` | 15 | border-left x1, border-right x1, margin-left x7, margin-right x3, padding-left x2, padding-right x1 |
| `src/app/operations-console.tsx` | 5 | marginLeft x4, textAlign:"left" x1 |
| `src/app/globals.css` | 4 | border-left x1, text-align:left x3 |
| `src/app/offline-campaign-journey-studio.tsx` | 4 | marginLeft x4 |
| `src/app/offline-revenue-scenario-studio.tsx` | 4 | textAlign:"right" x4 |
| `src/app/lab/page.tsx` | 3 | marginLeft x2, textAlign:"left" x1 |
| `src/app/persistent-layered-design-studio.tsx` | 3 | marginLeft x3 |
| `src/app/app/tab-management.tsx` | 2 | marginLeft x2 |
| `src/app/offline-dag-graph-editor.tsx` | 2 | marginLeft x2 |
| `src/features/compliance/RegulatedReview.tsx` | 2 | marginLeft x1, marginRight x1 |
| `src/app/editorial-calendar-studio.tsx` | 1 | marginLeft x1 |
| `src/app/performance-console.tsx` | 1 | textAlign:"right" x1 |
| `src/app/provider-contract-trial-studio.tsx` | 1 | paddingLeft x1 |
| `src/app/social-discussion-triage-lab.tsx` | 1 | marginLeft x1 |
| `src/features/compliance/MlrRounds.tsx` | 1 | paddingLeft x1 |
| `src/features/growth/LeadForm.tsx` | 1 | left x1 |
| `src/features/work/BriefIntake.tsx` | 1 | marginLeft x1 |

The rule is a ceiling per file and declaration: editing `design-system.css` is fine, adding an
eighth `margin-left` to it is not. Fixing one leaves slack, and the CLI prints the slack so the
baseline gets tightened instead of quietly rotting. `--write-baseline` records today's tree, so run
it only when you fixed something or when the count you are adding is deliberate and reviewed.

Some of the baselined `margin-left` declarations in `design-system.css` sit next to their logical
twin as a fallback pair (`margin-inline-start: auto; margin-left: auto`). They are counted like any
other: the physical one is last, so in RTL it wins, which is the bug this rule exists to stop.

## When the violation is in a file you do not own

Do not widen the baseline to make your change pass. Report the file and line to whoever owns it,
and write your own style logically. `--changed` charges you only for lines you added, so a
neighbouring baseline violation never blocks an unrelated edit.
