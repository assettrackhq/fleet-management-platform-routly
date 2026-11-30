import { createFileRoute, redirect } from '@tanstack/react-router';

/**
 * The fuel events list is the section's landing now. Old links and bookmarks
 * keep their filters and arrive on it.
 */
export const Route = createFileRoute('/_authenticated/dashboard/fuel/events')({
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/dashboard/fuel', search: search as never });
  },
});
