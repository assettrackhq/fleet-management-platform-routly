import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/activities/$id')({
  validateSearch: searchSchema({
    tab: urlField.text(),
    // The moment the Map tab's replay opens at (ISO), e.g. a violation's.
    t: urlField.text(),
  }),
});
