import { createLazyFileRoute } from '@tanstack/react-router';
import EventTypePage from '@/app/dashboard/admin/events/types/EventTypePage';

export const Route = createLazyFileRoute('/_authenticated/dashboard/admin/events/types_/$id')({
  component: EventTypePage,
});
