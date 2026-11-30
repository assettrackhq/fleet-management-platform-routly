import { createFileRoute } from '@tanstack/react-router';
import { TRIP_SORTS } from '@/app/dashboard/trips/tripSorts';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/trips/')({
  validateSearch: searchSchema({
    // Comma-joined, so a shared link reads as a list rather than as encoded
    // JSON — see `formatList` in lib/urlState.ts.
    vehicles: urlField.list(),
    types: urlField.list(),
    from: urlField.date(),
    to: urlField.date(),
    group: urlField.text(),
    driver: urlField.text(),
    minDistance: urlField.count(),
    sort: urlField.oneOf(TRIP_SORTS),
    dir: urlField.oneOf(['asc', 'desc']),
    // The record the side panel opens. Set by row click, not by navigation.
    record: urlField.text(),
    // The panel tab next to it. Unknown tabs fall back to Home in the panel.
    tab: urlField.text(),
  }),
});
