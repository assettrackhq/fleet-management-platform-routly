import { createFileRoute } from '@tanstack/react-router';
import { JOURNAL_SORTS } from '@/app/dashboard/maintenance/journalSorts';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/maintenance/')({
  validateSearch: searchSchema({
    // The section opens on its journal; the overview and the rest are tabs beside it.
    view: urlField.oneOf(['journal', 'summary', 'intervals', 'costs', 'templates']),
    // The journal's order, shareable like the other tables'.
    sort: urlField.oneOf(JOURNAL_SORTS),
    dir: urlField.oneOf(['asc', 'desc']),
    // The journal row the side panel opens, and the panel tab next to it.
    record: urlField.text(),
    tab: urlField.text(),
  }),
});
