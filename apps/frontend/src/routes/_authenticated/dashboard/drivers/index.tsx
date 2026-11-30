import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/drivers/')({
  validateSearch: searchSchema({
    search: urlField.text(),
    page: urlField.page(),
  }),
});
