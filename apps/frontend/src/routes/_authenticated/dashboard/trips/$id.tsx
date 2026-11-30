import { createFileRoute } from '@tanstack/react-router';
import { searchSchema, urlField } from '@/lib/urlState';

export const Route = createFileRoute('/_authenticated/dashboard/trips/$id')({
  validateSearch: searchSchema({
    // The tab the panel was on when the reader expanded it.
    tab: urlField.text(),
    // The logbook list the reader came from, for previous/next across it.
    list: urlField.text(),
    // The moment the Map tab's replay opens at (ISO), e.g. a violation's.
    t: urlField.text(),
    // An explicit phone replay view; numeric because search values are JSON-parsed.
    replay: urlField.count(),
  }),
});
