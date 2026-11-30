import { createLazyFileRoute } from '@tanstack/react-router';
import EventsPage from '@/app/dashboard/events/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/events/')({
  component: EventsPage,
});
