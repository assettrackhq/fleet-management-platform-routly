import { createLazyFileRoute } from '@tanstack/react-router';
import EventTypesPage from '@/app/dashboard/admin/events/types/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/admin/events/types')({
  component: EventTypesPage,
});
