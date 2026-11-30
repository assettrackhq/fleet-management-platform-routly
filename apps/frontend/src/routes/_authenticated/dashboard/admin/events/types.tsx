import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/admin/events/types')({
  validateSearch: searchSchema({
    search: urlField.text(),
    domain: urlField.text(),
    page: urlField.page(),
  }),
});
