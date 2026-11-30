import { createFileRoute, redirect } from '@tanstack/react-router';

/** Alert rules are the Alerts tab of an event type now; old links and bookmarks land there. */
export const Route = createFileRoute('/_authenticated/dashboard/admin/alert-rules')({
  beforeLoad: () => {
    throw redirect({ to: '/dashboard/admin/events/types', replace: true });
  },
});
