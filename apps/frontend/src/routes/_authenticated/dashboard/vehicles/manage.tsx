import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/vehicles/manage')({
  validateSearch: searchSchema({
    search: urlField.text(),
    group: urlField.text(),
    active: urlField.oneOf(['all', 'active', 'inactive']),
    // The unit the properties panel is open on, and its tab.
    record: urlField.text(),
    tab: urlField.text(),
  }),
});
