import { createLazyFileRoute } from '@tanstack/react-router';
import TripsPage from '@/app/dashboard/trips/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/trips/')({
  component: TripsPage,
});
