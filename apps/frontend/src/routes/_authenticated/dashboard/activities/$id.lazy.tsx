import { createLazyFileRoute } from '@tanstack/react-router';
import ActivityRecordPage from '@/app/dashboard/activities/[id]/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/activities/$id')({
  component: ActivityRecordPage,
});
