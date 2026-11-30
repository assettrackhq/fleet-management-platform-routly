import { createLazyFileRoute } from '@tanstack/react-router';
import TripDetailPage from '@/app/dashboard/trips/[id]/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/trips/$id')({
  component: TripDetailPage,
});
