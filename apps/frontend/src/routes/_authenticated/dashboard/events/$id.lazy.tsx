import { createLazyFileRoute } from '@tanstack/react-router';
import EventRecordPage from '@/app/dashboard/events/[id]/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/events/$id')({
  component: EventRecordPage,
});
