import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/settings')({
  // The section to open on, so another screen can link straight to one:
  // Event setup points at trip detection (#115).
  validateSearch: searchSchema({ tab: urlField.text() }),
});
