import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/admin/events/types_/$id')({
  validateSearch: searchSchema({ tab: urlField.text() }),
});
