import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/reports/templates/$id')({
  validateSearch: searchSchema({ tab: urlField.text() }),
});
