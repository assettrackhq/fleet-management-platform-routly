---
title: "Calculators"
description: "Edit the interval calculators and run a backfill."
sidebar_position: 7
---

# Calculators

The page shows the effective bundle: shipped defaults with the organisation's overrides already applied. That is what the engine runs. Saving writes the whole bundle at organisation scope through `PUT /v1/analysis-profiles` with `kind` `calculators`. The next message uses it.

## What you can edit

Pick a calculator from the list. Each has a name, an `Enabled` toggle, an `Active when` section (selectors), a `Timing` section (behavior: how long conditions must hold) and a `Remembers` section (counters). The `Composer` tab edits field by field. The `JSON` tab edits the bundle as text and applies it to the composer. `Save` is enabled once the bundle differs from what is stored.

## Validation

The API validates the whole document with the same schema the engine parses it with. A rejection is the rule being wrong rather than the form being wrong, so the error is shown verbatim in a toast. Invalid JSON in the `JSON` tab is refused locally with `That is not valid JSON`.

## Backfill

The engine is forward-only: a threshold edited today does not reach yesterday. `Recompute a range` replays one vehicle over one date range so an earlier period agrees with the new rules. It deletes the intervals in the range before recomputing, so nothing is counted twice, and leaves anything derived from an event alone. The result reports messages replayed, intervals written and intervals replaced.

The range is capped at 7 days, because raw telemetry is kept 7 days. A wider range is refused: it would replace existing intervals with nothing. Zero replayed messages is not an error. It means no telemetry is stored for that range, or the vehicle was silent.

## Risks

Editing thresholds changes future trips, reports and scores. Test on one vehicle and replay a short range before touching the fleet-wide rules.

## Source files

- `apps/admin/src/components/calculators/CalculatorsPage.tsx`
- `apps/admin/src/components/calculators/SelectorFields.tsx`
- `apps/admin/src/components/calculators/BehaviorFields.tsx`
- `apps/admin/src/components/calculators/CounterFields.tsx`
- `apps/admin/src/components/calculators/BackfillPanel.tsx`
- `apps/admin/src/hooks/useCalculators.ts`
- `apps/admin/src/hooks/useBackfill.ts`
- `apps/backend/src/routes/admin/intervals.ts`
- `apps/backend/src/routes/analysis-profiles/`

## Related

- [The interval engine](../concepts/interval-engine.md)
- [Expressions](../concepts/expressions.md)
