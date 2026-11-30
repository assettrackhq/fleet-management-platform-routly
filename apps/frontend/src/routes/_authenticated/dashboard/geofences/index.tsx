import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/geofences/')({
  validateSearch: searchSchema({
    search: urlField.text(),
    category: urlField.text(),
    group: urlField.text(),
    page: urlField.page(),
  }),
});
