import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/fuel/vehicles/$id')({
  validateSearch: searchSchema({
    from: urlField.date(),
    to: urlField.date(),
    bucket: urlField.oneOf(['day', 'week']),
  }),
});
