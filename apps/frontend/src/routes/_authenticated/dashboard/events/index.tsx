import { createFileRoute } from '@tanstack/react-router';
import { SEVERITY_VALUES } from '@/app/dashboard/events/journalSearch';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/events/')({
  validateSearch: searchSchema({
    // Comma-joined, so a shared link reads as a list.
    vehicles: urlField.list(),
    types: urlField.list(),
    sources: urlField.list(),
    group: urlField.text(),
    driver: urlField.text(),
    severity: urlField.oneOf(SEVERITY_VALUES),
    active: urlField.flag(),
    from: urlField.date(),
    to: urlField.date(),
    // The row the side panel is open on (`source:id`), and its tab.
    record: urlField.text(),
    tab: urlField.text(),
  }),
});
