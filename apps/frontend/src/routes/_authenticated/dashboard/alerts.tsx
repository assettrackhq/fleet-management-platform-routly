import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/alerts')({
  validateSearch: searchSchema({
    state: urlField.oneOf(['open', 'resolved']),
    unseen: urlField.flag(),
    q: urlField.text(),
    severity: urlField.text(),
    type: urlField.text(),
    vehicle: urlField.text(),
    from: urlField.text(),
    to: urlField.text(),
  }),
});
