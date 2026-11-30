import { createFileRoute } from '@tanstack/react-router';
import { NotFoundState } from '@/components/NotFoundState';

// Any `/dashboard/...` address no other route claims. Matching it here, rather
// than leaving it to the router's root-level default, keeps the sidebar around
// the message.
export const Route = createFileRoute('/_authenticated/dashboard/$')({
  component: () => <NotFoundState />,
});
