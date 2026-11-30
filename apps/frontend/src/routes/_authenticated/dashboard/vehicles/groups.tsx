import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/vehicles/groups')({
  validateSearch: searchSchema({
    // The group whose properties are open, so they can be linked to.
    edit: urlField.text(),
  }),
});
