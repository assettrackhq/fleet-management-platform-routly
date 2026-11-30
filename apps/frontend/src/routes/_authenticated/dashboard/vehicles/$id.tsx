import { createFileRoute } from '@tanstack/react-router';
import { JOURNAL_SORTS } from '@/app/dashboard/maintenance/journalSorts';
import { VEHICLE_TABS } from '@/components/vehicle/tabs';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/vehicles/$id')({
  validateSearch: searchSchema({
    tab: urlField.oneOf(VEHICLE_TABS),
    // The journal tab is the same table as the section's, order included.
    sort: urlField.oneOf(JOURNAL_SORTS),
    dir: urlField.oneOf(['asc', 'desc']),
    from: urlField.date(),
    to: urlField.date(),
    // The units list the reader came from, for previous/next across it.
    list: urlField.text(),
  }),
});
